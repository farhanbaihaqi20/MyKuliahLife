import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { Eye, EyeOff, Lock, Mail, User, ArrowRight, ShieldCheck, CheckCircle2, AlertCircle, ArrowLeft, KeyRound, Wallet, GraduationCap, HeartPulse, HardDrive, FlaskConical } from 'lucide-react';
import GoogleIcon from '../components/auth/GoogleIcon';
import { DesktopAuthShowcase } from '../components/auth/DesktopAuthShowcase';
import { useIsDesktop } from '../hooks/useIsDesktop';
import {
  validateStrongPassword,
  evaluatePasswordStrength,
  formatAuthError,
  isValidEmail,
  sanitizeText,
  isExistingSupabaseAccountResponse,
  isAlreadyRegisteredErrorMessage,
  isRateLimitAuthError,
  isNetworkOrUnavailableError
} from '../utils/security';

export const AuthView = () => {
  const { login, loginWithGoogle, register, resetPassword, enterLocalGuestAccount, enterDemoMode, hasSavedGuestAccount, verifySignupOtp, resendSignupOtp } = useApp();
  const isDesktop = useIsDesktop();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot' | 'verify_otp'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [termsError, setTermsError] = useState(false);
  const [authHintAction, setAuthHintAction] = useState(null); // null | 'existing_account' | 'forgot_sent'

  const passwordStrength = mode === 'register' ? evaluatePasswordStrength(password) : null;

  const switchAuthMode = (nextMode, { clearPassword = false } = {}) => {
    setMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
    setTermsError(false);
    setAuthHintAction(null);
    if (clearPassword) setPassword('');
    if (nextMode !== 'verify_otp') setOtpDigits(['', '', '', '', '', '']);
  };

  const handleEmailChange = (value) => {
    setEmail(value);
    if (authHintAction === 'existing_account') {
      setAuthHintAction(null);
      setErrorMsg('');
    }
  };

  // OTP Verification States
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputsRef = useRef([]);

  // Rate Limiting & Brute-Force Lockout States (persisted in sessionStorage)
  const [loginAttempts, setLoginAttempts] = useState(() => {
    const saved = parseInt(sessionStorage.getItem('mkl_auth_login_attempts') || '0', 10);
    return Number.isNaN(saved) ? 0 : saved;
  });
  const [loginLockoutUntil, setLoginLockoutUntil] = useState(() => {
    const saved = parseInt(sessionStorage.getItem('mkl_auth_login_lockout') || '0', 10);
    return Number.isNaN(saved) ? 0 : saved;
  });
  const [loginCountdown, setLoginCountdown] = useState(0);

  const [forgotCooldownUntil, setForgotCooldownUntil] = useState(() => {
    const saved = parseInt(sessionStorage.getItem('mkl_auth_forgot_cooldown') || '0', 10);
    return Number.isNaN(saved) ? 0 : saved;
  });
  const [forgotCountdown, setForgotCountdown] = useState(0);

  const [registerCooldownUntil, setRegisterCooldownUntil] = useState(() => {
    const saved = parseInt(sessionStorage.getItem('mkl_auth_register_cooldown') || '0', 10);
    return Number.isNaN(saved) ? 0 : saved;
  });
  const [registerCountdown, setRegisterCountdown] = useState(0);

  // Countdown timer effect
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      if (loginLockoutUntil > now) {
        setLoginCountdown(Math.ceil((loginLockoutUntil - now) / 1000));
      } else {
        setLoginCountdown(0);
      }

      if (forgotCooldownUntil > now) {
        setForgotCountdown(Math.ceil((forgotCooldownUntil - now) / 1000));
      } else {
        setForgotCountdown(0);
      }

      if (registerCooldownUntil > now) {
        setRegisterCountdown(Math.ceil((registerCooldownUntil - now) / 1000));
      } else {
        setRegisterCountdown(0);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [loginLockoutUntil, forgotCooldownUntil, registerCooldownUntil]);

  // Cooldown effect for resending OTP
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  const handleOtpChange = (index, value) => {
    const cleanVal = value.replace(/[^0-9]/g, '').slice(-1);
    const newDigits = [...otpDigits];
    newDigits[index] = cleanVal;
    setOtpDigits(newDigits);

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

    const newDigits = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      newDigits[i] = pasted[i] || '';
    }
    setOtpDigits(newDigits);

    const nextIndex = Math.min(pasted.length, 5);
    otpInputsRef.current[nextIndex]?.focus();
  };

  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    const token = otpDigits.join('').trim();
    if (token.length < 6) {
      setErrorMsg('Harap masukkan 6 digit kode verifikasi lengkap.');
      return;
    }

    setOtpLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const targetEmail = pendingEmail || email;
      const res = await verifySignupOtp(targetEmail, token);
      if (!res.success) {
        setErrorMsg(res.error || 'Kode verifikasi salah atau sudah kadaluarsa. Periksa kembali kotak masuk email Anda.');
      } else {
        setSuccessMsg('Verifikasi berhasil! Mengalihkan ke dashboard...');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat memverifikasi kode.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const targetEmail = pendingEmail || email;
      const res = await resendSignupOtp(targetEmail);
      if (!res.success) {
        setErrorMsg(res.error || 'Gagal mengirim ulang kode konfirmasi. Silakan coba sesaat lagi.');
      } else {
        setSuccessMsg(`Kode verifikasi baru telah dikirim ke ${targetEmail}.`);
        setResendCooldown(60);
      }
    } catch (err) {
      setErrorMsg('Gagal mengirim ulang kode konfirmasi.');
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setAuthHintAction(null);
    if (mode === 'register' && !agreedToTerms) {
      setTermsError(true);
      setErrorMsg('Harap setujui Ketentuan Layanan dan Kebijakan Privasi sebelum mendaftar.');
      return;
    }
    setTermsError(false);
    setIsGoogleLoading(true);

    try {
      const res = await loginWithGoogle();
      if (!res.success) {
        setErrorMsg(res.error || 'Gagal memulai autentikasi Google. Silakan coba beberapa saat lagi.');
        setIsGoogleLoading(false);
      }
      // On success, window redirects automatically to Google
    } catch (err) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat menghubungkan ke akun Google.');
      setIsGoogleLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (forgotCountdown > 0) return;

    setErrorMsg('');
    setSuccessMsg('');
    setAuthHintAction(null);

    const cleanEmail = email ? email.trim().toLowerCase() : '';
    if (!cleanEmail) {
      setErrorMsg('Harap masukkan alamat email mahasiswa Anda.');
      return;
    }
    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Format alamat email tidak valid.');
      return;
    }

    setLoading(true);
    try {
      // Panggil reset password langsung tanpa ekspos RPC publik (tetap cegah email enumeration)
      const res = await resetPassword(cleanEmail);

      if (!res.success) {
        if (isRateLimitAuthError(res.error)) {
          const cooldownTime = Date.now() + 60000;
          setForgotCooldownUntil(cooldownTime);
          sessionStorage.setItem('mkl_auth_forgot_cooldown', cooldownTime.toString());
          setErrorMsg('Batas pengiriman email keamanan tercapai. Harap tunggu beberapa saat sebelum mencoba lagi.');
          return;
        }
        if (isNetworkOrUnavailableError(res.error)) {
          setErrorMsg(formatAuthError(res.error));
          return;
        }
      }

      // Cooldown 60 detik hanya saat permintaan benar-benar diproses server
      const cooldownTime = Date.now() + 60000;
      setForgotCooldownUntil(cooldownTime);
      sessionStorage.setItem('mkl_auth_forgot_cooldown', cooldownTime.toString());

      setSuccessMsg(
        `Permintaan pemulihan diproses. Jika ${cleanEmail} terdaftar dengan kata sandi, tautan reset telah dikirim.`
      );
      setAuthHintAction('forgot_sent');
    } catch (err) {
      if (isNetworkOrUnavailableError(err)) {
        setErrorMsg(formatAuthError(err));
      } else {
        setErrorMsg('Terjadi kendala saat memproses permintaan pemulihan kata sandi.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setAuthHintAction(null);

    if (mode === 'login' && loginCountdown > 0) {
      setErrorMsg(`Akses masuk sementara dikunci demi keamanan. Silakan tunggu ${loginCountdown} detik.`);
      return;
    }

    if (mode === 'register' && registerCountdown > 0) {
      setErrorMsg(`Harap tunggu ${registerCountdown} detik sebelum mendaftarkan akun baru.`);
      return;
    }

    const cleanEmail = email ? email.trim() : '';
    if (!cleanEmail || !password) {
      setErrorMsg('Harap isi alamat email dan kata sandi.');
      return;
    }

    if (!isValidEmail(cleanEmail)) {
      setErrorMsg('Format alamat email tidak valid.');
      return;
    }

    if (password.length > 128) {
      setErrorMsg('Kata sandi maksimal 128 karakter.');
      return;
    }

    if (mode === 'register') {
      const pwdCheck = validateStrongPassword(password);
      if (!pwdCheck.valid) {
        setErrorMsg(pwdCheck.message);
        return;
      }
      if (!agreedToTerms) {
        setTermsError(true);
        setErrorMsg('Harap centang persetujuan Ketentuan Layanan dan Kebijakan Privasi sebelum membuat akun.');
        return;
      }
    } else if (password.length < 6) {
      setErrorMsg('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await login(cleanEmail, password);
        if (!res.success) {
          if (res.error?.toLowerCase().includes('not confirmed') || res.error?.toLowerCase().includes('confirm')) {
            setPendingEmail(email.trim());
            setMode('verify_otp');
            setOtpDigits(['', '', '', '', '', '']);
            setErrorMsg('Email Anda belum dikonfirmasi. Masukkan kode 6 digit dari email atau klik tautan konfirmasi Anda.');
            return;
          }

          const nextAttempts = loginAttempts + 1;
          setLoginAttempts(nextAttempts);
          sessionStorage.setItem('mkl_auth_login_attempts', nextAttempts.toString());

          if (nextAttempts >= 5) {
            const lockoutUntil = Date.now() + 60000;
            setLoginLockoutUntil(lockoutUntil);
            sessionStorage.setItem('mkl_auth_login_lockout', lockoutUntil.toString());
            setErrorMsg('Terlalu banyak percobaan masuk yang gagal. Formulir masuk dikunci selama 60 detik demi keamanan akun.');
          } else {
            const remaining = 5 - nextAttempts;
            setErrorMsg(
              (res.error || 'Gagal masuk. Periksa kembali email dan kata sandi Anda.') +
              ` (Tersisa ${remaining} kesempatan sebelum dikunci 60 detik)`
            );
          }
        } else {
          // Berhasil login: reset percobaan
          setLoginAttempts(0);
          setLoginLockoutUntil(0);
          sessionStorage.removeItem('mkl_auth_login_attempts');
          sessionStorage.removeItem('mkl_auth_login_lockout');
        }
      } else {
        const normalizedEmail = cleanEmail.toLowerCase();
        const res = await register(normalizedEmail, password, { full_name: sanitizeText(fullName.trim() || 'Mahasiswa', 150) });
        if (!res.success) {
          if (isAlreadyRegisteredErrorMessage(res.error)) {
            setErrorMsg('Email ini sudah terdaftar. Jika lupa sandi atau dulu mendaftar dengan Google, gunakan pilihan di bawah.');
            setAuthHintAction('existing_account');
          } else {
            setErrorMsg(formatAuthError(res.error || 'Gagal mendaftar. Silakan coba lagi.'));
          }
        } else if (isExistingSupabaseAccountResponse(res.data)) {
          // Supabase obfuscated response (Confirm Email ON): identities === [] means email already exists.
          // Do NOT navigate to verify_otp and do NOT trigger the 30s signup cooldown since no OTP was sent.
          setErrorMsg('Email ini sudah terdaftar. Jika lupa sandi atau dulu mendaftar dengan Google, gunakan pilihan di bawah.');
          setAuthHintAction('existing_account');
        } else {
          // Cooldown 30 detik setelah pendaftaran baru yang benar-benar memproses email OTP
          const cooldownTime = Date.now() + 30000;
          setRegisterCooldownUntil(cooldownTime);
          sessionStorage.setItem('mkl_auth_register_cooldown', cooldownTime.toString());

          if (res.data?.user && !res.data?.session) {
            setPendingEmail(normalizedEmail);
            setMode('verify_otp');
            setOtpDigits(['', '', '', '', '', '']);
            setSuccessMsg(`Pendaftaran berhasil! Kode verifikasi 6 digit telah dikirim ke ${normalizedEmail}. Masukkan kode di bawah ini atau klik tautan di email kamu.`);
          }
        }
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err.message || 'Terjadi kendala saat menghubungi server autentikasi.'));
    } finally {
      setLoading(false);
    }
  };

  if (isDesktop) {
    const desktopTitle =
      mode === 'verify_otp'
        ? 'Verifikasi email'
        : mode === 'forgot'
        ? 'Pulihkan kata sandi'
        : mode === 'register'
        ? 'Buat akun baru'
        : 'Masuk ke workspace';

    const desktopSubtitle =
      mode === 'verify_otp'
        ? `Masukkan 6 digit kode yang dikirim ke ${pendingEmail || email}.`
        : mode === 'forgot'
        ? 'Kami akan mengirimkan tautan pemulihan ke email terdaftar.'
        : mode === 'register'
        ? 'Mulai kelola keuangan, kuliah, dan keseharian dalam satu tempat.'
        : 'Lanjutkan pengelolaan keuangan dan perkuliahan Anda.';

    return (
      <div className="dauth-shell">
        <main className="dauth-form-pane">
          {/* Minimal Desktop Brand Row */}
          <div className="dauth-brand-row">
            <img src="/logo.png" alt="MyKuliahLife" className="dauth-brand-logo" />
            <span className="dauth-brand-wordmark">MyKuliahLife</span>
            <span className="dauth-brand-tag">Student OS</span>
          </div>

          {/* Center Form Block */}
          <div className="dauth-form-center">
            {mode === 'forgot' && (
              <button
                type="button"
                className="dauth-inline-link"
                onClick={() => switchAuthMode('login')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginBottom: 12, color: '#64748B' }}
              >
                <ArrowLeft size={13} />
                <span>Kembali ke masuk</span>
              </button>
            )}

            <h1 className="dauth-heading">{desktopTitle}</h1>
            <p className="dauth-subheading">{desktopSubtitle}</p>

            {errorMsg && (
              <div className="dauth-alert is-error is-column" role="alert">
                <div className="auth-alert-top">
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{formatAuthError(errorMsg)}</span>
                </div>
                {authHintAction === 'existing_account' && (
                  <div className="auth-hint-actions">
                    <button
                      type="button"
                      className="auth-hint-btn is-primary"
                      onClick={() => switchAuthMode('login')}
                    >
                      Masuk
                    </button>
                    <button
                      type="button"
                      className="auth-hint-btn"
                      onClick={() => switchAuthMode('forgot', { clearPassword: true })}
                    >
                      Lupa Sandi?
                    </button>
                  </div>
                )}
              </div>
            )}

            {successMsg && (
              <div className="dauth-alert is-success" role="status">
                <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <span>{successMsg}</span>
                </div>
              </div>
            )}

            {authHintAction === 'forgot_sent' && mode === 'forgot' && (
              <div className="auth-recovery-help">
                <p className="auth-recovery-help-title">Belum menerima email dalam 1–2 menit?</p>
                <ul className="auth-recovery-help-list">
                  <li>Periksa folder <strong>Spam</strong> atau <strong>Promosi</strong> serta ejaan email.</li>
                  <li>Jika dulu daftar lewat Google, gunakan tombol masuk Google.</li>
                  <li>Jika email belum terdaftar, silakan buat akun baru.</li>
                </ul>
                <div className="auth-hint-actions">
                  <button
                    type="button"
                    className="auth-hint-btn"
                    onClick={handleGoogleSignIn}
                    disabled={isGoogleLoading || loading}
                  >
                    <GoogleIcon size={13} />
                    <span>Masuk Google</span>
                  </button>
                  <button
                    type="button"
                    className="auth-hint-btn is-primary"
                    onClick={() => switchAuthMode('register', { clearPassword: true })}
                  >
                    Daftar Baru
                  </button>
                </div>
              </div>
            )}

            {mode === 'verify_otp' ? (
              <div>
                <form onSubmit={handleVerifyOtp} className="dauth-form" noValidate>
                  <div className="auth-otp-boxes-container" style={{ margin: '4px 0 8px' }}>
                    {otpDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        ref={(el) => (otpInputsRef.current[idx] = el)}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={1}
                        className={`auth-otp-box ${digit ? 'filled' : ''}`}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        onPaste={handleOtpPaste}
                        disabled={otpLoading}
                        aria-label={`Digit kode OTP ${idx + 1}`}
                        autoFocus={idx === 0}
                      />
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="dauth-submit-btn"
                    disabled={otpLoading || otpDigits.join('').length < 6}
                  >
                    {otpLoading ? (
                      <span className="auth-btn-spinner-wrap">
                        <span className="auth-btn-spinner" />
                        <span>Memverifikasi kode...</span>
                      </span>
                    ) : (
                      <>
                        <span>Verifikasi &amp; Masuk</span>
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>
                </form>

                <p style={{ fontSize: 11.5, color: '#64748B', lineHeight: 1.5, margin: '12px 0 0' }}>
                  Anda juga dapat langsung mengeklik tautan konfirmasi pada email. Halaman ini mendeteksi otomatis saat akun aktif.
                </p>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
                  <button
                    type="button"
                    className="dauth-inline-link"
                    onClick={handleResendOtp}
                    disabled={resendCooldown > 0 || otpLoading}
                    style={{ color: resendCooldown > 0 ? '#94A3B8' : undefined }}
                  >
                    {resendCooldown > 0 ? `Kirim ulang (${resendCooldown}s)` : 'Kirim ulang kode'}
                  </button>
                  <button
                    type="button"
                    className="dauth-inline-link"
                    onClick={() => switchAuthMode('login')}
                    style={{ color: '#64748B' }}
                  >
                    Ganti email
                  </button>
                </div>
              </div>
            ) : mode === 'forgot' ? (
              <form onSubmit={handleForgotPassword} className="dauth-form" noValidate>
                <div className="dauth-field">
                  <label className="dauth-label" htmlFor="dauth-forgot-email">Email terdaftar</label>
                  <div className="dauth-input-wrap">
                    <Mail size={15} className="dauth-input-icon" />
                    <input
                      id="dauth-forgot-email"
                      type="email"
                      className="dauth-input"
                      placeholder="nama@kampus.ac.id"
                      value={email}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      required
                      disabled={loading || forgotCountdown > 0}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="dauth-submit-btn"
                  disabled={loading || forgotCountdown > 0}
                >
                  {loading ? (
                    <span className="auth-btn-spinner-wrap">
                      <span className="auth-btn-spinner" />
                      <span>Mengirim tautan...</span>
                    </span>
                  ) : forgotCountdown > 0 ? (
                    <span>Kirim ulang ({forgotCountdown}s)</span>
                  ) : (
                    <>
                      <span>Kirim tautan pemulihan</span>
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <>
                <div className="dauth-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    className={`dauth-tab ${mode === 'login' ? 'active' : ''}`}
                    onClick={() => switchAuthMode('login')}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'register'}
                    className={`dauth-tab ${mode === 'register' ? 'active' : ''}`}
                    onClick={() => switchAuthMode('register')}
                  >
                    Daftar Akun
                  </button>
                </div>

                <button
                  type="button"
                  className="dauth-google-btn"
                  onClick={handleGoogleSignIn}
                  disabled={isGoogleLoading || loading || (mode === 'login' && loginCountdown > 0)}
                >
                  {isGoogleLoading ? (
                    <span className="google-spinner-wrap">
                      <span className="auth-btn-spinner" />
                      <span>Membuka Google...</span>
                    </span>
                  ) : (
                    <>
                      <GoogleIcon size={17} />
                      <span>{mode === 'login' ? 'Lanjutkan dengan Google' : 'Daftar dengan Google'}</span>
                    </>
                  )}
                </button>

                <div className="dauth-divider">atau dengan email</div>

                <form onSubmit={handleSubmit} className="dauth-form" noValidate>
                  {mode === 'register' && (
                    <div className="dauth-field">
                      <label className="dauth-label" htmlFor="dauth-name">Nama lengkap</label>
                      <div className="dauth-input-wrap">
                        <User size={15} className="dauth-input-icon" />
                        <input
                          id="dauth-name"
                          type="text"
                          className="dauth-input"
                          placeholder="Contoh: Farhan Rizki"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          disabled={loading || isGoogleLoading || (mode === 'register' && registerCountdown > 0)}
                        />
                      </div>
                    </div>
                  )}

                  <div className="dauth-field">
                    <label className="dauth-label" htmlFor="dauth-email">Email mahasiswa</label>
                    <div className="dauth-input-wrap">
                      <Mail size={15} className="dauth-input-icon" />
                      <input
                        id="dauth-email"
                        type="email"
                        className="dauth-input"
                        placeholder="nama@kampus.ac.id"
                        value={email}
                        onChange={(e) => handleEmailChange(e.target.value)}
                        required
                        autoComplete="email"
                        disabled={loading || isGoogleLoading || (mode === 'login' && loginCountdown > 0) || (mode === 'register' && registerCountdown > 0)}
                      />
                    </div>
                  </div>

                  <div className="dauth-field">
                    <div className="dauth-label-row">
                      <label className="dauth-label" htmlFor="dauth-password">Kata sandi</label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          className="dauth-inline-link"
                          onClick={() => switchAuthMode('forgot', { clearPassword: true })}
                        >
                          Lupa kata sandi?
                        </button>
                      )}
                    </div>
                    <div className="dauth-input-wrap">
                      <Lock size={15} className="dauth-input-icon" />
                      <input
                        id="dauth-password"
                        type={showPassword ? 'text' : 'password'}
                        className="dauth-input"
                        placeholder={mode === 'register' ? 'Min. 8 karakter (huruf & angka)' : 'Masukkan kata sandi'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                        disabled={loading || isGoogleLoading || (mode === 'login' && loginCountdown > 0) || (mode === 'register' && registerCountdown > 0)}
                      />
                      <button
                        type="button"
                        className="dauth-pwd-toggle"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    {mode === 'register' && password && passwordStrength && (
                      <div className="reset-strength-wrap" style={{ marginTop: 6 }} aria-live="polite">
                        <div className="reset-strength-bars">
                          {[1, 2, 3].map((lvl) => (
                            <div
                              key={lvl}
                              className="reset-strength-segment"
                              style={{ backgroundColor: passwordStrength.score >= lvl ? passwordStrength.color : '#E2E8F0' }}
                            />
                          ))}
                        </div>
                        <div className="reset-strength-meta" style={{ marginTop: 4 }}>
                          <span style={{ color: passwordStrength.color, fontWeight: 700 }}>{passwordStrength.label}</span>
                          <span className="reset-strength-hint">{passwordStrength.hint}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {mode === 'register' && (
                    <label
                      htmlFor="dauth-agree-terms"
                      className={`dauth-consent-row ${termsError ? 'has-error' : ''}`}
                    >
                      <input
                        id="dauth-agree-terms"
                        type="checkbox"
                        className="dauth-consent-checkbox"
                        checked={agreedToTerms}
                        onChange={(e) => {
                          setAgreedToTerms(e.target.checked);
                          if (e.target.checked) {
                            setTermsError(false);
                            setErrorMsg('');
                          }
                        }}
                      />
                      <span className="dauth-consent-text">
                        Saya telah membaca dan menyetujui{' '}
                        <a
                          href="/terms.html"
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Ketentuan Layanan
                        </a>{' '}
                        serta{' '}
                        <a
                          href="/privacy.html"
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Kebijakan Privasi
                        </a>{' '}
                        MyKuliahLife.
                      </span>
                    </label>
                  )}

                  <button
                    type="submit"
                    className="dauth-submit-btn"
                    disabled={loading || isGoogleLoading || (mode === 'login' && loginCountdown > 0) || (mode === 'register' && registerCountdown > 0)}
                  >
                    {loading ? (
                      <span className="auth-btn-spinner-wrap">
                        <span className="auth-btn-spinner" />
                        <span>Memverifikasi akun...</span>
                      </span>
                    ) : mode === 'login' && loginCountdown > 0 ? (
                      <span>Terkunci ({loginCountdown}s)</span>
                    ) : mode === 'register' && registerCountdown > 0 ? (
                      <span>Tunggu ({registerCountdown}s)</span>
                    ) : (
                      <>
                        <span>{mode === 'login' ? 'Masuk ke Dashboard' : 'Buat Akun & Mulai'}</span>
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>
                </form>

                <div className="dauth-alt-access">
                  <button
                    type="button"
                    className="dauth-local-btn"
                    onClick={enterLocalGuestAccount}
                    disabled={loading || isGoogleLoading}
                  >
                    <span className="dauth-local-left">
                      <HardDrive size={14} />
                      <span>{hasSavedGuestAccount ? 'Lanjutkan Akun Lokal' : 'Pakai tanpa akun (Lokal)'}</span>
                    </span>
                    <ArrowRight size={13} />
                  </button>

                  <div className="dauth-demo-row">
                    <button
                      type="button"
                      className="dauth-demo-link"
                      onClick={enterDemoMode}
                      disabled={loading || isGoogleLoading}
                    >
                      <FlaskConical size={12} />
                      <span>Coba Mode Demo (data contoh)</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Grounded Footer */}
          <footer className="dauth-rail-footer">
            <span>&copy; 2026 MyKuliahLife</span>
            <div className="dauth-rail-links">
              <a href="/terms.html" target="_blank" rel="noopener noreferrer">Ketentuan</a>
              <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Privasi</a>
            </div>
          </footer>
        </main>

        <DesktopAuthShowcase variant="auth" />
      </div>
    );
  }

  return (
    <div className="auth-modern-wrapper">
      {/* Dynamic Ambient Background Elements */}
      <div className="auth-ambient-glow auth-glow-1" />
      <div className="auth-ambient-glow auth-glow-2" />
      <div className="auth-ambient-glow auth-glow-3" />

      {/* Desktop-Only Left Showcase Panel (Hidden on Mobile < 1024px) */}
      <aside className="auth-desktop-showcase" aria-hidden="true">
        <div className="auth-showcase-inner">
          <div className="auth-showcase-brand">
            <img src="/logo.png" alt="MyKuliahLife" className="auth-showcase-logo" />
            <div>
              <div className="auth-showcase-title">MyKuliahLife</div>
              <div className="auth-showcase-badge">Student Financial &amp; Academic OS</div>
            </div>
          </div>

          <h2 className="auth-showcase-headline">
            Satu ruang kerja rapi untuk keuangan, kuliah, dan keseharianmu.
          </h2>
          <p className="auth-showcase-copy">
            Kelola dompet, budget siklus bulanan, jadwal kuliah, presensi 16 pertemuan, IPK, hingga BBM &amp; SehatKu dalam satu aplikasi yang tersinkron di HP dan Desktop.
          </p>

          <div className="auth-showcase-pillars">
            <div className="auth-pillar-card">
              <div className="auth-pillar-icon is-finance">
                <Wallet size={19} strokeWidth={2.2} />
              </div>
              <div>
                <strong>Keuangan &amp; Laporan Cerdas</strong>
                <span>Multi-dompet, budget harian, laporan grafik, tagihan &amp; target nabung.</span>
              </div>
            </div>
            <div className="auth-pillar-card">
              <div className="auth-pillar-icon is-academic">
                <GraduationCap size={19} strokeWidth={2.2} />
              </div>
              <div>
                <strong>Akademik &amp; Rekap IPK</strong>
                <span>Jadwal mingguan, deadline tugas, presensi 75%, catatan, dan tren IPS.</span>
              </div>
            </div>
            <div className="auth-pillar-card">
              <div className="auth-pillar-icon is-health">
                <HeartPulse size={19} strokeWidth={2.2} />
              </div>
              <div>
                <strong>Utilitas Harian &amp; SehatKu</strong>
                <span>Utang &amp; piutang, tangki BBM Pertamina live, obat, air, tidur &amp; mood.</span>
              </div>
            </div>
          </div>

          <div className="auth-showcase-footer">
            <ShieldCheck size={15} />
            <span>Tersinkron aman ke Cloud &amp; mendukung Mode Tamu instan</span>
          </div>
        </div>
      </aside>

      <div className="auth-modern-container">
        {/* Brand Header */}
        <header className="auth-modern-header">
          <div className="auth-modern-brand-badge">
            <img src="/logo.png" alt="MyKuliahLife Logo" className="brand-logo-img" />
            <div className="brand-dot-pulse" />
          </div>
          <h1 className="auth-modern-title">MyKuliahLife</h1>
          <p className="auth-modern-subtitle">
            Manajemen Keuangan & Kehidupan Kuliah Terpadu
          </p>
        </header>

        {/* Main Glassmorphic Auth Card */}
        <div className="auth-modern-card">
          {/* Alerts */}
          {errorMsg && (
            <div className="auth-modern-alert error is-column" role="alert">
              <div className="auth-alert-top">
                <AlertCircle size={16} className="alert-icon" />
                <span className="alert-text">{formatAuthError(errorMsg)}</span>
              </div>
              {authHintAction === 'existing_account' && (
                <div className="auth-hint-actions">
                  <button
                    type="button"
                    className="auth-hint-btn is-primary"
                    onClick={() => switchAuthMode('login')}
                  >
                    Masuk
                  </button>
                  <button
                    type="button"
                    className="auth-hint-btn"
                    onClick={() => switchAuthMode('forgot', { clearPassword: true })}
                  >
                    Lupa Sandi?
                  </button>
                </div>
              )}
            </div>
          )}

          {successMsg && (
            <div className="auth-modern-alert success" role="status">
              <CheckCircle2 size={16} className="alert-icon" />
              <div className="alert-body">
                <span>{successMsg}</span>
              </div>
            </div>
          )}

          {authHintAction === 'forgot_sent' && mode === 'forgot' && (
            <div className="auth-recovery-help">
              <p className="auth-recovery-help-title">Belum menerima email dalam 1–2 menit?</p>
              <ul className="auth-recovery-help-list">
                <li>Periksa folder <strong>Spam</strong> atau <strong>Promosi</strong> serta ejaan email.</li>
                <li>Jika dulu daftar lewat Google, gunakan tombol masuk Google.</li>
                <li>Jika email belum terdaftar, silakan buat akun baru.</li>
              </ul>
              <div className="auth-hint-actions">
                <button
                  type="button"
                  className="auth-hint-btn"
                  onClick={handleGoogleSignIn}
                  disabled={isGoogleLoading || loading}
                >
                  <GoogleIcon size={13} />
                  <span>Masuk dengan Google</span>
                </button>
                <button
                  type="button"
                  className="auth-hint-btn is-primary"
                  onClick={() => switchAuthMode('register', { clearPassword: true })}
                >
                  Daftar Akun Baru
                </button>
              </div>
            </div>
          )}

          {/* Mode 0: Verify OTP View */}
          {mode === 'verify_otp' ? (
            <div className="auth-otp-panel" style={{ animation: 'authFadeUp 0.3s ease' }}>
              <div style={{ textAlign: 'center', marginBottom: '18px' }}>
                <div
                  style={{
                    width: '52px',
                    height: '52px',
                    borderRadius: '16px',
                    backgroundColor: '#EFF6FF',
                    color: '#2563EB',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '12px',
                    boxShadow: '0 8px 18px -4px rgba(37, 99, 235, 0.2)'
                  }}
                >
                  <KeyRound size={26} />
                </div>
                <h2 style={{ fontSize: '19px', fontWeight: 800, color: '#0F172A', margin: '0 0 6px', letterSpacing: '-0.3px' }}>
                  Verifikasi Email Mahasiswa
                </h2>
                <p style={{ fontSize: '12.5px', color: '#64748B', margin: '0 auto', maxWidth: '320px', lineHeight: 1.5 }}>
                  Masukkan 6 digit kode yang dikirim ke <strong style={{ color: '#1E293B' }}>{pendingEmail || email}</strong>
                </p>
              </div>

              <form onSubmit={handleVerifyOtp} className="auth-modern-form" noValidate>
                {/* 6 Digit Inputs */}
                <div className="auth-otp-boxes-container">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => (otpInputsRef.current[idx] = el)}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={1}
                      className={`auth-otp-box ${digit ? 'filled' : ''}`}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      disabled={otpLoading}
                      aria-label={`Digit kode OTP ${idx + 1}`}
                      autoFocus={idx === 0}
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  className="auth-primary-submit-btn"
                  disabled={otpLoading || otpDigits.join('').length < 6}
                >
                  {otpLoading ? (
                    <span className="auth-btn-spinner-wrap">
                      <span className="auth-btn-spinner" />
                      <span>Memverifikasi Kode...</span>
                    </span>
                  ) : (
                    <>
                      <span>Verifikasi & Masuk</span>
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>

              {/* Informative Dual Option Box (Click Link OR Enter Code) */}
              <div className="auth-otp-dual-notice">
                <span className="dual-notice-badge">💡 Opsi Bebas</span>
                <p className="dual-notice-text">
                  Selain mengetik kode, kamu juga bisa <strong>langsung klik tombol konfirmasi</strong> di emailmu. Halaman ini akan mendeteksi otomatis saat akunmu aktif!
                </p>
              </div>

              {/* Action Links */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '16px', textAlign: 'center' }}>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0 || otpLoading}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: resendCooldown > 0 ? '#94A3B8' : '#2563EB',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                    padding: '4px'
                  }}
                >
                  {resendCooldown > 0 ? `Kirim Ulang Kode (${resendCooldown}s)` : 'Belum menerima kode? Kirim Ulang'}
                </button>

                <button
                  type="button"
                  onClick={() => switchAuthMode('login')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#64748B',
                    fontSize: '11.5px',
                    cursor: 'pointer',
                    padding: '4px'
                  }}
                >
                  Ganti Email atau Kembali ke Masuk
                </button>
              </div>
            </div>
          ) : mode === 'forgot' ? (
            <div className="auth-forgot-panel">
              <div style={{ marginBottom: '16px' }}>
                <button
                  type="button"
                  className="auth-back-link-inline"
                  onClick={() => switchAuthMode('login')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: 'none',
                    border: 'none',
                    color: '#64748B',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: 0,
                    marginBottom: '10px'
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>Kembali ke Masuk</span>
                </button>
                <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0F172A', margin: '0 0 6px' }}>
                  Lupa Kata Sandi?
                </h2>
                <p style={{ fontSize: '12.5px', color: '#64748B', margin: 0, lineHeight: 1.45 }}>
                  Masukkan email mahasiswa yang terdaftar. Kami akan mengirimkan tautan untuk membuat kata sandi baru.
                </p>
              </div>

              <form onSubmit={handleForgotPassword} className="auth-modern-form" noValidate>
                <div className="auth-field-group">
                  <label className="auth-field-label">Email Terdaftar</label>
                  <div className="auth-input-wrapper">
                    <Mail size={18} className="auth-input-icon" />
                    <input
                      type="email"
                      className="auth-modern-input"
                      placeholder="nama@kampus.ac.id"
                      value={email}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      required
                      disabled={loading || forgotCountdown > 0}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="auth-primary-submit-btn"
                  disabled={loading || forgotCountdown > 0}
                >
                  {loading ? (
                    <span className="auth-btn-spinner-wrap">
                      <span className="auth-btn-spinner" />
                      <span>Mengirim Tautan...</span>
                    </span>
                  ) : forgotCountdown > 0 ? (
                    <span>Kirim Ulang ({forgotCountdown}s)</span>
                  ) : (
                    <>
                      <span>Kirim Tautan Pemulihan</span>
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Google Single Sign-On Button */}
              <button
                type="button"
                className="auth-google-btn"
                onClick={handleGoogleSignIn}
                disabled={isGoogleLoading || loading || (mode === 'login' && loginCountdown > 0)}
              >
                {isGoogleLoading ? (
                  <span className="google-spinner-wrap">
                    <span className="auth-btn-spinner" />
                    <span>Membuka Google OAuth...</span>
                  </span>
                ) : (
                  <>
                    <GoogleIcon size={20} />
                    <span className="google-btn-text">
                      {mode === 'login' ? 'Lanjutkan dengan Google' : 'Daftar dengan Google'}
                    </span>
                  </>
                )}
              </button>

              {/* Modern Elegant Divider */}
              <div className="auth-modern-divider">
                <span className="divider-line" />
                <span className="divider-text">atau dengan email</span>
                <span className="divider-line" />
              </div>

              {/* Segmented Mode Switcher */}
              <div className="auth-modern-tabs">
                <button
                  type="button"
                  className={`auth-modern-tab ${mode === 'login' ? 'active' : ''}`}
                  onClick={() => switchAuthMode('login')}
                >
                  Masuk
                </button>
                <button
                  type="button"
                  className={`auth-modern-tab ${mode === 'register' ? 'active' : ''}`}
                  onClick={() => switchAuthMode('register')}
                >
                  Daftar Akun
                </button>
              </div>

              {/* Email / Password Form */}
              <form onSubmit={handleSubmit} className="auth-modern-form" noValidate>
                {mode === 'register' && (
                  <div className="auth-field-group">
                    <label className="auth-field-label">Nama Lengkap</label>
                    <div className="auth-input-wrapper">
                      <User size={18} className="auth-input-icon" />
                      <input
                        type="text"
                        className="auth-modern-input"
                        placeholder="Contoh: Farhan Rizki"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        disabled={loading || isGoogleLoading || (mode === 'register' && registerCountdown > 0)}
                      />
                    </div>
                  </div>
                )}

                <div className="auth-field-group">
                  <label className="auth-field-label">Email Mahasiswa</label>
                  <div className="auth-input-wrapper">
                    <Mail size={18} className="auth-input-icon" />
                    <input
                      type="email"
                      className="auth-modern-input"
                      placeholder="nama@kampus.ac.id"
                      value={email}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      required
                      disabled={loading || isGoogleLoading || (mode === 'login' && loginCountdown > 0) || (mode === 'register' && registerCountdown > 0)}
                    />
                  </div>
                </div>

                <div className="auth-field-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="auth-field-label">Kata Sandi</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        className="auth-forgot-link-btn"
                        onClick={() => switchAuthMode('forgot', { clearPassword: true })}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#2563EB',
                          fontSize: '11.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: 0
                        }}
                      >
                        Lupa kata sandi?
                      </button>
                    )}
                  </div>
                  <div className="auth-input-wrapper">
                    <Lock size={18} className="auth-input-icon" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="auth-modern-input"
                      placeholder={mode === 'register' ? 'Min. 8 karakter (huruf & angka)' : 'Masukkan kata sandi'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={loading || isGoogleLoading || (mode === 'login' && loginCountdown > 0) || (mode === 'register' && registerCountdown > 0)}
                    />
                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label="Tampilkan atau sembunyikan kata sandi"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {mode === 'register' && password && passwordStrength && (
                    <div className="reset-strength-wrap" style={{ marginTop: 6 }} aria-live="polite">
                      <div className="reset-strength-bars">
                        {[1, 2, 3].map((lvl) => (
                          <div
                            key={lvl}
                            className="reset-strength-segment"
                            style={{ backgroundColor: passwordStrength.score >= lvl ? passwordStrength.color : '#E2E8F0' }}
                          />
                        ))}
                      </div>
                      <div className="reset-strength-meta" style={{ marginTop: 4 }}>
                        <span style={{ color: passwordStrength.color, fontWeight: 700 }}>{passwordStrength.label}</span>
                        <span className="reset-strength-hint">{passwordStrength.hint}</span>
                      </div>
                    </div>
                  )}
                </div>

                {mode === 'register' && (
                  <label
                    htmlFor="auth-agree-terms"
                    className={`auth-consent-row ${termsError ? 'has-error' : ''}`}
                  >
                    <input
                      id="auth-agree-terms"
                      type="checkbox"
                      className="auth-consent-checkbox"
                      checked={agreedToTerms}
                      onChange={(e) => {
                        setAgreedToTerms(e.target.checked);
                        if (e.target.checked) {
                          setTermsError(false);
                          setErrorMsg('');
                        }
                      }}
                    />
                    <span className="auth-consent-text">
                      Saya telah membaca dan menyetujui{' '}
                      <a
                        href="/terms.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Ketentuan Layanan
                      </a>{' '}
                      serta{' '}
                      <a
                        href="/privacy.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Kebijakan Privasi
                      </a>{' '}
                      MyKuliahLife.
                    </span>
                  </label>
                )}

                <button
                  type="submit"
                  className="auth-primary-submit-btn"
                  disabled={loading || isGoogleLoading || (mode === 'login' && loginCountdown > 0) || (mode === 'register' && registerCountdown > 0)}
                >
                  {loading ? (
                    <span className="auth-btn-spinner-wrap">
                      <span className="auth-btn-spinner" />
                      <span>Memverifikasi Akun...</span>
                    </span>
                  ) : mode === 'login' && loginCountdown > 0 ? (
                    <span>Terkunci ({loginCountdown}s)</span>
                  ) : mode === 'register' && registerCountdown > 0 ? (
                    <span>Tunggu ({registerCountdown}s)</span>
                  ) : (
                    <>
                      <span>{mode === 'login' ? 'Masuk ke Dashboard' : 'Mulai Sekarang'}</span>
                      <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </form>
            </>
          )}
        </div>

        {/* Local Guest Account & Demo Options (Clean & Contained) */}
        <div className="auth-guest-section">
          <div className="guest-section-divider">
            <span>atau lanjutkan tanpa cloud</span>
          </div>
          <button
            type="button"
            className="auth-modern-guest-btn"
            onClick={enterLocalGuestAccount}
            disabled={loading || isGoogleLoading}
          >
            <div className="guest-btn-content">
              <div className="guest-btn-badge">
                <HardDrive size={16} />
              </div>
              <div className="guest-btn-text">
                <span className="guest-btn-title">
                  {hasSavedGuestAccount ? 'Lanjutkan Akun Lokal' : 'Pakai sebagai Akun Lokal'}
                </span>
                <span className="guest-btn-subtitle">
                  {hasSavedGuestAccount
                    ? 'Data tersimpan di perangkat ini'
                    : 'Bisa ditautkan ke Email/Google nanti'}
                </span>
              </div>
            </div>
            <ArrowRight size={15} className="guest-btn-arrow" />
          </button>

          <button
            type="button"
            className="auth-demo-inline-btn"
            onClick={enterDemoMode}
            disabled={loading || isGoogleLoading}
          >
            <FlaskConical size={13} />
            <span>Coba Mode Demo</span>
          </button>
        </div>

        {/* Clean Minimal Trust & Legal Footer */}
        <footer className="auth-modern-footer">
          <div className="auth-trust-inline">
            <ShieldCheck size={13} className="trust-icon" />
            <span>Data terenkripsi &amp; sinkron aman ke cloud</span>
          </div>
          <div className="auth-legal-links">
            <a href="/terms.html" target="_blank" rel="noopener noreferrer">Ketentuan Layanan</a>
            <span aria-hidden="true">·</span>
            <a href="/privacy.html" target="_blank" rel="noopener noreferrer">Kebijakan Privasi</a>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default AuthView;
