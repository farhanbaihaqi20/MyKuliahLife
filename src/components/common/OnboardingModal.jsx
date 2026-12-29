import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { formatRupiahNumber, parseRupiahNumber } from '../../utils/formatters';
import { getFinancialCycle } from '../../utils/dateCycle';
import {
  Sparkles,
  User,
  GraduationCap,
  BookOpen,
  Calendar,
  Check,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  X,
  Star,
  Clock,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import mascotSafe from '../../assets/mascot/mascot-safe.png';
import { getAccountTypeIcon } from '../../utils/accountBrand';
import { OnboardingLiveStage, OnboardingMobileMiniPreview } from './OnboardingLiveStage';
import { validateAccountName } from '../../utils/financeLedger';

const POPULAR_ACCOUNTS = [
  { name: 'BCA', type: 'bank', icon: '🏦', color: '#0052CC' },
  { name: 'Bank Mandiri', type: 'bank', icon: '🏦', color: '#0284C7' },
  { name: 'BRI', type: 'bank', icon: '🏦', color: '#00529C' },
  { name: 'BNI', type: 'bank', icon: '🏦', color: '#F15A24' },
  { name: 'SeaBank', type: 'bank', icon: '🏦', color: '#EA580C' },
  { name: 'Bank Jago', type: 'bank', icon: '🏦', color: '#FF7A00' },
  { name: 'BSI Syariah', type: 'bank', icon: '🏦', color: '#00A39D' },
  { name: 'KromBank', type: 'bank', icon: '🏦', color: '#7C3AED' },
  { name: 'GoPay', type: 'ewallet', icon: '📱', color: '#00AA13' },
  { name: 'DANA', type: 'ewallet', icon: '📱', color: '#118EEA' },
  { name: 'OVO', type: 'ewallet', icon: '📱', color: '#4C3494' },
  { name: 'ShopeePay', type: 'ewallet', icon: '🛍️', color: '#EE4D2D' }
];

const FOCUS_OPTIONS = [
  { id: 'all', icon: '✨', title: 'Semua Seimbang', desc: 'Keuangan, kuliah & kesehatan jalan bareng' },
  { id: 'finance', icon: '💳', title: 'Atur Keuangan', desc: 'Kontrol uang bulanan biar tidak boncos' },
  { id: 'academic', icon: '🎓', title: 'Kejar IPK & Tugas', desc: 'Rapi jadwal, presensi & target nilai' },
  { id: 'sehatku', icon: '🩺', title: 'Jaga Kesehatan', desc: 'Hidrasi, tidur, mood & ritme sehat' }
];

const GPA_PRESETS = [3.50, 3.75, 3.85, 3.95, 4.00];

const STEP_META = [
  { num: 1, label: 'Identitas' },
  { num: 2, label: 'Anggaran' },
  { num: 3, label: 'Dompet' },
  { num: 4, label: 'Selesai' }
];

export const OnboardingModal = () => {
  const { isOnboardingOpen, completeOnboarding, data, user, isLocalAccount } = useApp();

  const [step, setStep] = useState(0); // 0: Welcome, 1: Identity, 2: Budget, 3: Wallets, 4: Ready
  const [maxVisitedStep, setMaxVisitedStep] = useState(0);

  const getInitialFullName = () => {
    const metaName = user?.user_metadata?.full_name || user?.user_metadata?.name || '';
    if (metaName && !['Mahasiswa', 'Mahasiswa Demo', 'Han (Farhan)'].includes(metaName)) {
      return metaName;
    }
    const profName = data?.profile?.fullName || '';
    if (profName && !['Mahasiswa', 'Mahasiswa Baru', 'Mahasiswa Demo', 'Han (Farhan)'].includes(profName)) {
      return profName;
    }
    return '';
  };

  const [fullName, setFullName] = useState(() => getInitialFullName());
  const [university, setUniversity] = useState('');
  const [major, setMajor] = useState('');
  const [semester, setSemester] = useState(1);
  const [showExtendedSem, setShowExtendedSem] = useState(false);
  const [targetGpa, setTargetGpa] = useState(3.85);
  const [primaryFocus, setPrimaryFocus] = useState('all');

  const [startDayOfMonth, setStartDayOfMonth] = useState(1);
  const [initialBudget, setInitialBudget] = useState('1.500.000');

  const [accounts, setAccounts] = useState([
    { id: 'acc-init-1', name: 'Dompet Utama / Tunai', type: 'cash', balance: 0, isPrimary: true, icon: '💵', color: '#10B981' }
  ]);

  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customAccName, setCustomAccName] = useState('');
  const [customAccBal, setCustomAccBal] = useState('');
  const [customAccType, setCustomAccType] = useState('bank');

  const [inlineError, setInlineError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const scrollBodyRef = useRef(null);

  useEffect(() => {
    if (isOnboardingOpen) {
      setStep(0);
      setMaxVisitedStep(0);
      setFullName(getInitialFullName());
      setUniversity('');
      setMajor('');
      setSemester(1);
      setShowExtendedSem(false);
      setTargetGpa(3.85);
      setPrimaryFocus('all');
      setStartDayOfMonth(1);
      setInitialBudget('1.500.000');
      setAccounts([
        { id: 'acc-init-1', name: 'Dompet Utama / Tunai', type: 'cash', balance: 0, isPrimary: true, icon: '💵', color: '#10B981' }
      ]);
      setIsAddingCustom(false);
      setCustomAccName('');
      setCustomAccBal('');
      setCustomAccType('bank');
      setInlineError('');
    }
  }, [isOnboardingOpen, user]);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
    setInlineError('');
  }, [step]);

  const cyclePreview = useMemo(
    () => getFinancialCycle(Number(startDayOfMonth) || 1, new Date()),
    [startDayOfMonth]
  );

  const budgetNum = parseRupiahNumber(initialBudget) || 1500000;
  const estimatedDaily = Math.round(budgetNum / Math.max(1, cyclePreview.totalDays || 30));
  const totalBalance = useMemo(
    () => accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0),
    [accounts]
  );

  const goToStep = (target) => {
    setInlineError('');
    setStep(target);
    setMaxVisitedStep((prev) => Math.max(prev, target));
  };

  const handleNext = () => {
    if (step === 1 && !fullName.trim()) {
      setInlineError('Isi nama panggilan atau nama lengkapmu dulu agar sambutan di beranda terasa personal.');
      return;
    }
    if (step < 4) {
      goToStep(step + 1);
    }
  };

  // Keyboard Enter progression (safe: skipped when adding custom wallet or on buttons)
  useEffect(() => {
    if (!isOnboardingOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key !== 'Enter' || isAddingCustom || isSubmitting) return;
      const tag = document.activeElement?.tagName?.toLowerCase();
      if (tag === 'button' || tag === 'textarea') return;
      e.preventDefault();
      if (step < 4) {
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOnboardingOpen, step, isAddingCustom, isSubmitting, fullName]);

  if (!isOnboardingOpen) return null;

  const handleTogglePopularAccount = (item) => {
    const existing = accounts.find((a) => a.name.toLowerCase() === item.name.toLowerCase());
    if (existing) {
      if (accounts.length <= 1) {
        setInlineError('Minimal harus ada 1 dompet aktif.');
        return;
      }
      const remaining = accounts.filter((a) => a.id !== existing.id);
      if (existing.isPrimary && remaining.length > 0) {
        remaining[0] = { ...remaining[0], isPrimary: true };
      }
      setAccounts(remaining);
      setInlineError('');
      return;
    }
    setAccounts([
      ...accounts,
      {
        id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: item.name,
        type: item.type,
        balance: 0,
        isPrimary: accounts.length === 0,
        icon: item.icon,
        color: item.color
      }
    ]);
    setInlineError('');
  };

  const handleAddCustomAccount = (e) => {
    if (e?.preventDefault) e.preventDefault();
    const check = validateAccountName(accounts, customAccName);
    if (!check.valid) {
      setInlineError(check.error);
      return;
    }

    const typeIcons = { bank: '🏦', ewallet: '📱', cash: '💵', other: '💳' };
    const typeColors = { bank: '#1665D8', ewallet: '#00AED6', cash: '#10B981', other: '#8B5CF6' };

    setAccounts([
      ...accounts,
      {
        id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: check.normalizedName,
        type: customAccType,
        balance: parseRupiahNumber(customAccBal) || 0,
        isPrimary: accounts.length === 0,
        icon: typeIcons[customAccType] || '💳',
        color: typeColors[customAccType] || '#1665D8'
      }
    ]);
    setCustomAccName('');
    setCustomAccBal('');
    setIsAddingCustom(false);
    setInlineError('');
  };

  const handleRemoveAccount = (id) => {
    if (accounts.length <= 1) {
      setInlineError('Kamu perlu minimal 1 dompet aktif untuk mulai mencatat transaksi.');
      return;
    }
    const target = accounts.find((a) => a.id === id);
    const remaining = accounts.filter((a) => a.id !== id);
    if (target?.isPrimary && remaining.length > 0) {
      remaining[0] = { ...remaining[0], isPrimary: true };
    }
    setAccounts(remaining);
    setInlineError('');
  };

  const handleSetPrimaryAccount = (id) => {
    setAccounts(accounts.map((a) => ({ ...a, isPrimary: a.id === id })));
  };

  const handleUpdateBalance = (id, rawValue) => {
    setAccounts(
      accounts.map((a) =>
        a.id === id ? { ...a, balance: parseRupiahNumber(rawValue) || 0 } : a
      )
    );
  };

  const submitOnboardingPayload = async ({ useDefaults = false } = {}) => {
    setIsSubmitting(true);
    setInlineError('');
    const chosenSem = useDefaults ? 1 : (Number(semester) || 1);
    try {
      await completeOnboarding({
        profile: {
          fullName: fullName.trim() || 'Mahasiswa',
          university: useDefaults ? '' : university.trim(),
          major: useDefaults ? '' : major.trim(),
          semester: chosenSem,
          targetGpa: useDefaults ? 3.80 : (Number(targetGpa) || 3.80),
          primaryFocus
        },
        startDayOfMonth: useDefaults ? 1 : (Number(startDayOfMonth) || 1),
        initialAccounts: useDefaults
          ? [{ id: 'acc-init-1', name: 'Dompet Utama / Tunai', type: 'cash', balance: 0, isPrimary: true, icon: '💵', color: '#10B981' }]
          : accounts,
        initialBudget: useDefaults ? 1500000 : budgetNum
      });
      try {
        confetti({ particleCount: 75, spread: 78, origin: { y: 0.62 } });
      } catch {
        // ignore confetti failure
      }
    } catch (err) {
      console.error('Onboarding completion error:', err);
      setInlineError(
        isLocalAccount
          ? 'Tersimpan di perangkat ini, belum tersinkron ke cloud. Klik lagi untuk masuk.'
          : 'Sinkronisasi cloud sedang sibuk, namun profilmu aman dicadangkan secara lokal. Klik lagi untuk masuk.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const firstNamePreview = fullName.trim() ? fullName.trim().split(' ')[0] : '';

  return (
    <div className="ob-studio" role="dialog" aria-modal="true" aria-label="Selamat Datang di MyKuliahLife">
      {/* LEFT PANE: WELCOME & INTERACTIVE SETUP */}
      <div className="ob-form-pane">
        {/* Top Header */}
        <header className="ob-topbar">
          <div className="ob-brand-lockup">
            <img src="/logo.png" alt="MyKuliahLife" className="ob-brand-logo" />
            <div>
              <div className="ob-brand-name">MyKuliahLife</div>
              <div className="ob-brand-tag">Personal Student OS</div>
            </div>
          </div>

          {step > 0 && (
            <nav className="ob-stepper" aria-label="Tahap Pengaturan">
              {STEP_META.map((item) => {
                const isActive = step === item.num;
                const isDone = step > item.num;
                const canJump = item.num <= maxVisitedStep && item.num !== step;
                return (
                  <button
                    key={item.num}
                    type="button"
                    aria-current={isActive ? 'step' : undefined}
                    className={`ob-step-pill ${isActive ? 'is-active' : isDone ? 'is-done' : ''} ${canJump ? 'is-clickable' : ''}`}
                    onClick={() => canJump && goToStep(item.num)}
                    disabled={!canJump && !isActive}
                  >
                    {isDone ? <Check size={12} strokeWidth={3} /> : <span>{item.num}</span>}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          <button
            type="button"
            className="ob-skip-btn"
            onClick={() => submitOnboardingPayload({ useDefaults: true })}
            disabled={isSubmitting}
            title="Langsung masuk dengan pengaturan awal default (bisa diubah kapan saja)"
          >
            Lewati
          </button>
        </header>

        {/* Mobile Thin Progress Line */}
        {step > 0 && (
          <div style={{ height: 3, background: '#E2E8F0', width: '100%' }}>
            <div
              style={{
                height: '100%',
                width: `${(step / 4) * 100}%`,
                background: 'linear-gradient(90deg, #2563EB 0%, #0D9488 100%)',
                transition: 'width 0.25s ease'
              }}
            />
          </div>
        )}

        {/* Scrollable Step Canvas */}
        <div ref={scrollBodyRef} className="ob-scroll-body">
          <div key={step} className="ob-inner-col">
            {/* Compact Mobile Live Preview */}
            <OnboardingMobileMiniPreview
              step={step}
              fullName={fullName}
              university={university}
              semester={semester}
              targetGpa={targetGpa}
              startDayOfMonth={startDayOfMonth}
              budgetNum={budgetNum}
              accounts={accounts}
            />

            {/* STEP 0: WARM WELCOME SHOWCASE */}
            {step === 0 && (
              <div>
                <div className="ob-welcome-hero-row">
                  <img src={mascotSafe} alt="Maskot MyKuliahLife" className="ob-welcome-mascot" />
                  <div>
                    <span className="ob-eyebrow">
                      <Sparkles size={12} /> Selamat Datang!
                    </span>
                    <h1 className="ob-heading" style={{ marginBottom: 4 }}>
                      {firstNamePreview ? `Hai ${firstNamePreview}, siap mulai?` : 'Selamat Datang di MyKuliahLife!'}
                    </h1>
                  </div>
                </div>

                <p className="ob-subheading">
                  {isLocalAccount ? (
                    <>Satu ruang kerja cerdas untuk mengatur <strong>keuangan bulanan</strong>, <strong>jadwal &amp; IPK kuliah</strong>, hingga <strong>kesehatan harianmu di SehatKu</strong> — tersimpan di perangkat ini, belum tersinkron ke cloud.</>
                  ) : (
                    <>Satu ruang kerja cerdas untuk mengatur <strong>keuangan bulanan</strong>, <strong>jadwal &amp; IPK kuliah</strong>, hingga <strong>kesehatan harianmu di SehatKu</strong> — tersinkron rapi di HP &amp; Desktop.</>
                  )}
                </p>

                <div className="ob-meta-strip">
                  <Clock size={14} color="#1665D8" />
                  <span>Setup cepat ±45 detik · Semua data bisa diubah kapan saja</span>
                </div>

                <div className="ob-field">
                  <div className="ob-label-row">
                    <span className="ob-label">Apa fokus utamamu saat ini? (Opsional · 1 tap)</span>
                  </div>
                  <div className="ob-focus-grid">
                    {FOCUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`ob-focus-card ${primaryFocus === opt.id ? 'active' : ''}`}
                        onClick={() => setPrimaryFocus(opt.id)}
                        aria-pressed={primaryFocus === opt.id}
                      >
                        <div className="ob-focus-icon">{opt.icon}</div>
                        <div>
                          <div className="ob-focus-title">{opt.title}</div>
                          <div className="ob-focus-desc">{opt.desc}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 1: IDENTITAS & TARGET STUDI */}
            {step === 1 && (
              <div>
                <span className="ob-eyebrow">Langkah 1 dari 4 · Identitas</span>
                <h2 className="ob-heading">Kenalan dulu yuk!</h2>
                <p className="ob-subheading">
                  Lengkapi profil singkat untuk membuat <strong>KTM Digital</strong> dan menyiapkan ruang semester aktifmu.
                </p>

                <div className="ob-form-stack">
                  <div className="ob-field">
                    <label htmlFor="ob-fullname" className="ob-label">Nama Lengkap / Panggilan</label>
                    <div className="ob-input-shell">
                      <span className="ob-input-icon"><User size={16} /></span>
                      <input
                        id="ob-fullname"
                        type="text"
                        className={`ob-input ${inlineError && !fullName.trim() ? 'is-error' : ''}`}
                        placeholder="Contoh: Muhammad Farhan"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (inlineError) setInlineError('');
                        }}
                        autoFocus
                      />
                      {fullName && (
                        <button
                          type="button"
                          className="ob-clear-btn"
                          onClick={() => setFullName('')}
                          aria-label="Hapus teks nama"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="ob-field">
                    <label htmlFor="ob-univ" className="ob-label">Kampus / Universitas <span style={{ color: '#94A3B8', fontWeight: 600 }}>(Opsional)</span></label>
                    <div className="ob-input-shell">
                      <span className="ob-input-icon"><GraduationCap size={16} /></span>
                      <input
                        id="ob-univ"
                        type="text"
                        className="ob-input"
                        placeholder="Contoh: Universitas Indonesia"
                        value={university}
                        onChange={(e) => setUniversity(e.target.value)}
                      />
                      {university && (
                        <button type="button" className="ob-clear-btn" onClick={() => setUniversity('')} aria-label="Hapus kampus">
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="ob-field">
                    <label htmlFor="ob-major" className="ob-label">Program Studi / Jurusan <span style={{ color: '#94A3B8', fontWeight: 600 }}>(Opsional)</span></label>
                    <div className="ob-input-shell">
                      <span className="ob-input-icon"><BookOpen size={16} /></span>
                      <input
                        id="ob-major"
                        type="text"
                        className="ob-input"
                        placeholder="Contoh: Teknik Informatika"
                        value={major}
                        onChange={(e) => setMajor(e.target.value)}
                      />
                      {major && (
                        <button type="button" className="ob-clear-btn" onClick={() => setMajor('')} aria-label="Hapus jurusan">
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="ob-field">
                    <div className="ob-label-row">
                      <span className="ob-label">Semester Aktif Saat Ini</span>
                      <span className="ob-label-hint">Semester {semester}</span>
                    </div>
                    <div className="ob-sem-grid">
                      {(showExtendedSem ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] : [1, 2, 3, 4, 5, 6, 7, 8]).map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={`ob-choice-pill ${semester === s ? 'active' : ''}`}
                          onClick={() => setSemester(s)}
                        >
                          <span>Sem {s}</span>
                          {semester === s && <Check size={13} />}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowExtendedSem((prev) => {
                          const next = !prev;
                          if (next && scrollBodyRef.current) {
                            requestAnimationFrame(() => {
                              scrollBodyRef.current?.scrollBy({ top: 140, behavior: 'smooth' });
                            });
                          }
                          return next;
                        });
                      }}
                      style={{
                        alignSelf: 'flex-start',
                        border: 'none',
                        background: 'transparent',
                        color: '#2563EB',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: '2px 0'
                      }}
                    >
                      {showExtendedSem ? 'Tampilkan Sem 1–8 saja' : '+ Semester 9–14 (Tingkat Akhir)'}
                    </button>
                  </div>

                  <div className="ob-field">
                    <div className="ob-label-row">
                      <span className="ob-label">Target IPK Impian (1-Tap · Opsional)</span>
                      <span className="ob-label-hint ob-num">{Number(targetGpa).toFixed(2)}</span>
                    </div>
                    <div className="ob-chip-row">
                      {GPA_PRESETS.map((g) => (
                        <button
                          key={g}
                          type="button"
                          className={`ob-chip ob-num ${Number(targetGpa) === g ? 'active' : ''}`}
                          onClick={() => setTargetGpa(g)}
                        >
                          ⭐ {g.toFixed(2)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: SIKLUS & ANGGARAN */}
            {step === 2 && (
              <div>
                <span className="ob-eyebrow">Langkah 2 dari 4 · Anggaran</span>
                <h2 className="ob-heading">Atur Ritme Uang Bulanan</h2>
                <p className="ob-subheading">
                  Tentukan kapan kiriman/gaji masuk agar kuota saku harianmu dihitung otomatis setiap siklus.
                </p>

                <div className="ob-form-stack">
                  <div className="ob-field">
                    <div className="ob-label-row">
                      <span className="ob-label">Tanggal Mulai Siklus / Kiriman</span>
                      <span className="ob-label-hint" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Calendar size={13} /> Tgl {startDayOfMonth} ({cyclePreview.label})
                      </span>
                    </div>

                    <input
                      type="range"
                      min="1"
                      max="28"
                      value={startDayOfMonth}
                      onChange={(e) => setStartDayOfMonth(Number(e.target.value))}
                      style={{ width: '100%', accentColor: '#1665D8', cursor: 'pointer', margin: '4px 0' }}
                    />

                    <div className="ob-chip-row">
                      {[
                        { day: 1, label: 'Tgl 1 (Awal Bulan)' },
                        { day: 5, label: 'Tgl 5' },
                        { day: 25, label: 'Tgl 25 (Kiriman)' },
                        { day: 28, label: 'Tgl 28' }
                      ].map((p) => (
                        <button
                          key={p.day}
                          type="button"
                          className={`ob-chip ${startDayOfMonth === p.day ? 'active' : ''}`}
                          onClick={() => setStartDayOfMonth(p.day)}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="ob-field">
                    <label htmlFor="ob-budget" className="ob-label">Target Budget Pengeluaran / Siklus</label>
                    <div className="ob-chip-row" style={{ marginBottom: 4 }}>
                      {['1.000.000', '1.500.000', '2.000.000', '2.500.000', '3.000.000'].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          className={`ob-chip ob-num ${initialBudget === amt ? 'active' : ''}`}
                          onClick={() => setInitialBudget(amt)}
                        >
                          Rp {amt}
                        </button>
                      ))}
                    </div>

                    <div className="ob-rupiah-box">
                      <span className="ob-rupiah-prefix">Rp</span>
                      <input
                        id="ob-budget"
                        type="text"
                        inputMode="numeric"
                        value={initialBudget}
                        onChange={(e) => setInitialBudget(formatRupiahNumber(e.target.value))}
                        placeholder="1.500.000"
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '13px 15px',
                      borderRadius: 14,
                      background: '#EFF6FF',
                      border: '1px solid #BFDBFE',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10
                    }}
                  >
                    <Sparkles size={18} color="#1665D8" style={{ flexShrink: 0, marginTop: 2 }} />
                    <div style={{ fontSize: 12.5, color: '#1E3A8A', lineHeight: 1.45 }}>
                      <strong>Saku Harian Aman: Rp {estimatedDaily.toLocaleString('id-ID')} / hari</strong>. Kamu bisa menyesuaikan 6 kategori budget lebih detail kapan saja di menu Keuangan.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: DOMPET & SALDO AWAL */}
            {step === 3 && (
              <div>
                <span className="ob-eyebrow">Langkah 3 dari 4 · Dompet</span>
                <h2 className="ob-heading">Siapkan Dompet & Saldo Awal</h2>
                <p className="ob-subheading">
                  Pilih rekening atau e-wallet yang sering kamu pakai. Saldo boleh dibiarkan Rp 0 dulu jika ingin diisi belakangan.
                </p>

                <div className="ob-form-stack">
                  <div className="ob-wallet-list">
                    {accounts.map((acc) => (
                      <div key={acc.id} className={`ob-wallet-row ${acc.isPrimary ? 'is-primary' : ''}`}>
                        <div className="ob-wallet-left">
                          <div className="ob-wallet-icon-box">
                            <img src={getAccountTypeIcon(acc.type)} alt="" style={{ width: 22, height: 22, objectFit: 'contain' }} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0F172A', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {acc.name}
                            </div>
                            <span style={{ fontSize: 11, color: '#64748B', fontWeight: 600 }}>
                              {acc.isPrimary ? 'Dompet Utama' : acc.type}
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <div className="ob-wallet-nominal">
                            <span>Rp</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={formatRupiahNumber(acc.balance)}
                              onChange={(e) => handleUpdateBalance(acc.id, e.target.value)}
                              placeholder="0"
                              aria-label={`Saldo awal ${acc.name}`}
                            />
                          </div>
                          <button
                            type="button"
                            className={`ob-icon-btn star ${acc.isPrimary ? 'active' : ''}`}
                            onClick={() => handleSetPrimaryAccount(acc.id)}
                            title={acc.isPrimary ? 'Dompet Utama' : 'Jadikan Dompet Utama'}
                            aria-label={`Jadikan ${acc.name} dompet utama`}
                          >
                            <Star size={14} fill={acc.isPrimary ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            className="ob-icon-btn"
                            onClick={() => handleRemoveAccount(acc.id)}
                            disabled={accounts.length <= 1}
                            title={accounts.length <= 1 ? 'Minimal 1 dompet aktif' : 'Hapus dompet'}
                            aria-label={`Hapus ${acc.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick Popular Bank/E-Wallet Toggle Chips */}
                  <div className="ob-field">
                    <span className="ob-label">Tambah Cepat Bank & E-Wallet Populer (Tap untuk pilih/batal):</span>
                    <div className="ob-chip-row">
                      {POPULAR_ACCOUNTS.map((item) => {
                        const isAdded = accounts.some((a) => a.name.toLowerCase() === item.name.toLowerCase());
                        return (
                          <button
                            key={item.name}
                            type="button"
                            className={`ob-chip ${isAdded ? 'active' : ''}`}
                            onClick={() => handleTogglePopularAccount(item)}
                          >
                            <span>{item.icon}</span>
                            <span>{item.name}</span>
                            {isAdded && <Check size={12} strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Wallet Builder */}
                  {!isAddingCustom ? (
                    <button
                      type="button"
                      onClick={() => setIsAddingCustom(true)}
                      style={{
                        width: '100%',
                        minHeight: 42,
                        borderRadius: 12,
                        border: '1.5px dashed #CBD5E1',
                        background: '#F8FAFC',
                        color: '#1665D8',
                        fontSize: 12.5,
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        cursor: 'pointer'
                      }}
                    >
                      <Plus size={15} /> Tambah Dompet Kustom Lainnya
                    </button>
                  ) : (
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 15,
                        border: '1.5px solid #BFDBFE',
                        background: '#EFF6FF',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 12.5, fontWeight: 800, color: '#1E40AF' }}>Dompet Kustom Baru</span>
                        <button
                          type="button"
                          onClick={() => setIsAddingCustom(false)}
                          style={{ border: 'none', background: 'none', color: '#64748B', cursor: 'pointer' }}
                          aria-label="Tutup form dompet kustom"
                        >
                          <X size={15} />
                        </button>
                      </div>

                      <input
                        type="text"
                        className="ob-input no-left-icon"
                        style={{ background: '#FFFFFF', minHeight: 42 }}
                        placeholder="Misal: Bank Jatim, Tabungan Kos, Blu..."
                        value={customAccName}
                        onChange={(e) => setCustomAccName(e.target.value)}
                        autoFocus
                      />

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                        {[
                          { type: 'bank', label: 'Bank', icon: '🏦' },
                          { type: 'ewallet', label: 'E-Wallet', icon: '📱' },
                          { type: 'cash', label: 'Tunai', icon: '💵' },
                          { type: 'other', label: 'Lainnya', icon: '💳' }
                        ].map((t) => (
                          <button
                            key={t.type}
                            type="button"
                            onClick={() => setCustomAccType(t.type)}
                            className={`ob-choice-pill ${customAccType === t.type ? 'active' : ''}`}
                            style={{ minHeight: 34, fontSize: 11.5 }}
                          >
                            {t.icon} {t.label}
                          </button>
                        ))}
                      </div>

                      <div className="ob-rupiah-box" style={{ background: '#FFFFFF', minHeight: 42 }}>
                        <span className="ob-rupiah-prefix" style={{ fontSize: 12 }}>Saldo Rp</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          style={{ fontSize: 15 }}
                          placeholder="0"
                          value={formatRupiahNumber(customAccBal)}
                          onChange={(e) => setCustomAccBal(e.target.value)}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" className="ob-btn-back" style={{ minHeight: 38, flex: 1, justifyContent: 'center' }} onClick={() => setIsAddingCustom(false)}>
                          Batal
                        </button>
                        <button
                          type="button"
                          className="ob-btn-primary"
                          style={{ minHeight: 38, flex: 1.5, fontSize: 13 }}
                          onClick={handleAddCustomAccount}
                          disabled={!customAccName.trim()}
                        >
                          Simpan Dompet
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 4: READY LAUNCHPAD */}
            {step === 4 && (
              <div>
                <span className="ob-eyebrow" style={{ background: '#ECFDF5', color: '#047857' }}>
                  <CheckCircle2 size={12} /> Langkah 4 dari 4 · Semua Siap!
                </span>
                <h2 className="ob-heading">Ruang Kerjamu Siap Meluncur!</h2>
                <p className="ob-subheading">
                  Cek sekilas ringkasan profilmu di bawah ini — kamu bisa ubah bagian mana saja sebelum masuk.
                </p>

                <div className="ob-review-list">
                  <div className="ob-review-item">
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Identitas & Studi</div>
                      <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>
                        {fullName.trim() || 'Mahasiswa'} · Semester {semester}
                      </div>
                      <div style={{ fontSize: 12, color: '#475569' }}>
                        {[university.trim(), major.trim()].filter(Boolean).join(' · ') || 'Profil kampus dapat dilengkapi nanti'} · Target IPK {Number(targetGpa).toFixed(2)}
                      </div>
                    </div>
                    <button type="button" className="ob-edit-link" onClick={() => goToStep(1)}>Ubah</button>
                  </div>

                  <div className="ob-review-item">
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Siklus & Anggaran</div>
                      <div className="ob-num" style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>
                        Rp {budgetNum.toLocaleString('id-ID')} / siklus · Saku Rp {estimatedDaily.toLocaleString('id-ID')}/hari
                      </div>
                      <div style={{ fontSize: 12, color: '#475569' }}>
                        Mulai setiap Tanggal {startDayOfMonth} ({cyclePreview.label})
                      </div>
                    </div>
                    <button type="button" className="ob-edit-link" onClick={() => goToStep(2)}>Ubah</button>
                  </div>

                  <div className="ob-review-item">
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>Dompet & Saldo Awal</div>
                      <div className="ob-num" style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>
                        {accounts.length} dompet · Total Rp {totalBalance.toLocaleString('id-ID')}
                      </div>
                      <div style={{ fontSize: 12, color: '#475569' }}>
                        {accounts.map((a) => a.name).join(', ')}
                      </div>
                    </div>
                    <button type="button" className="ob-edit-link" onClick={() => goToStep(3)}>Ubah</button>
                  </div>
                </div>
              </div>
            )}

            {/* Inline Error Banner (Replaces window.alert) */}
            {inlineError && (
              <div className="ob-inline-error" role="alert" style={{ marginTop: 14 }}>
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{inlineError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Action Footer */}
        <footer className="ob-footer">
          {step > 0 ? (
            <button type="button" className="ob-btn-back" onClick={() => goToStep(step - 1)} disabled={isSubmitting}>
              <ArrowLeft size={15} />
              <span>Kembali</span>
            </button>
          ) : (
            <span className="ob-kbd-tip">
              Tekan <kbd>Enter</kbd> untuk mulai
            </span>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {step > 0 && step < 4 && (
              <span className="ob-kbd-tip">
                <kbd>Enter</kbd> lanjut
              </span>
            )}

            {step === 0 && (
              <button type="button" className="ob-btn-primary" onClick={() => goToStep(1)}>
                <span>Mulai Siapkan Profilku</span>
                <ArrowRight size={16} />
              </button>
            )}

            {step > 0 && step < 4 && (
              <button type="button" className="ob-btn-primary" onClick={handleNext}>
                <span>Lanjut</span>
                <ArrowRight size={16} />
              </button>
            )}

            {step === 4 && (
              <button
                type="button"
                className="ob-btn-primary ob-btn-finish"
                onClick={() => submitOnboardingPayload({ useDefaults: false })}
                disabled={isSubmitting}
              >
                <Sparkles size={16} />
                <span>{isSubmitting ? 'Menyiapkan Ruang Kerja...' : 'Masuk ke MyKuliahLife'}</span>
              </button>
            )}
          </div>
        </footer>
      </div>

      {/* RIGHT PANE: LIVE INTERACTIVE VISUAL STAGE (Desktop >= 1024px) */}
      <OnboardingLiveStage
        step={step}
        fullName={fullName}
        university={university}
        major={major}
        semester={semester}
        targetGpa={targetGpa}
        primaryFocus={primaryFocus}
        startDayOfMonth={startDayOfMonth}
        budgetNum={budgetNum}
        accounts={accounts}
      />
    </div>
  );
};

export default OnboardingModal;
