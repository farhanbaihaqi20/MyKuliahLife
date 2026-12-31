import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { maskMoney } from '../utils/formatters';
import {
  Camera,
  Trash2,
  Edit2,
  X,
  GraduationCap,
  Wallet,
  Calendar,
  Cloud,
  HardDrive,
  LogOut,
  LogIn,
  BookOpen,
  Clock,
  Target,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Link2,
  Unlink,
  RefreshCw,
  Eye,
  EyeOff,
  Receipt,
  Layers,
  Info
} from 'lucide-react';
import GoogleIcon from '../components/auth/GoogleIcon';
import { useIsDesktop } from '../hooks/useIsDesktop';
import confetti from 'canvas-confetti';
import { sanitizeImageUrl } from '../utils/security';
import { getActiveAccounts } from '../utils/financeLedger';
import { cloudService } from '../services/supabaseService';
import { supabase } from '../services/supabase';
import { getStorageKey, getLegacyStorageKey } from '../services/db';
import { clearOutbox } from '../services/syncOutbox';

export const ProfileSyncView = () => {
  const {
    data,
    updateProfile,
    syncStatus,
    triggerSync,
    startDayOfMonth,
    setIsCycleModalOpen,
    activeSemester,
    user,
    logout,
    cumulativeGpa,
    totalBalance,
    cycleExpenses,
    totalBudget,
    isBalanceVisible,
    setIsBalanceVisible,
    localAvatar,
    saveLocalAvatar,
    uploadUserAvatar,
    removeUserAvatar,
    isGuestMode,
    isLocalAccount,
    isDemoMode,
    setIsLinkAccountModalOpen,
    resetGuestLocalData,
    linkGoogle,
    unlinkGoogle,
    getLinkedIdentities,
    navigateTo,
    pendingSyncCount
  } = useApp();

  const fileInputRef = useRef(null);
  const isDesktop = useIsDesktop();
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [statusNotice, setStatusNotice] = useState(null);
  const [isDeleteCloudOpen, setIsDeleteCloudOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeletingCloud, setIsDeletingCloud] = useState(false);
  const [isManualSyncing, setIsManualSyncing] = useState(false);

  // Linked Identities State
  const [linkedIdentities, setLinkedIdentities] = useState([]);
  const [isLoadingIdentities, setIsLoadingIdentities] = useState(false);
  const [isLinkingGoogle, setIsLinkingGoogle] = useState(false);
  const [isUnlinkingGoogle, setIsUnlinkingGoogle] = useState(false);

  // In-app confirmation modal (replaces native window.confirm)
  const [confirmDialog, setConfirmDialog] = useState(null);

  const fetchIdentities = async () => {
    if (!user || isGuestMode) return;
    setIsLoadingIdentities(true);
    try {
      const list = await getLinkedIdentities();
      if (Array.isArray(list) && list.length > 0) {
        setLinkedIdentities(list);
      } else if (user?.identities && user.identities.length > 0) {
        setLinkedIdentities(user.identities);
      } else {
        setLinkedIdentities([]);
      }
    } catch (err) {
      console.warn('Gagal memuat daftar identitas akun:', err);
    } finally {
      setIsLoadingIdentities(false);
    }
  };

  useEffect(() => {
    fetchIdentities();
  }, [user, isGuestMode]);

  const handleConnectGoogle = async () => {
    setStatusNotice(null);
    setIsLinkingGoogle(true);
    try {
      const res = await linkGoogle();
      if (!res.success) {
        setStatusNotice({ type: 'error', text: res.error || 'Gagal memulai koneksi Google.' });
        setIsLinkingGoogle(false);
      }
    } catch (err) {
      setStatusNotice({ type: 'error', text: err.message || 'Terjadi kesalahan saat menghubungkan akun.' });
      setIsLinkingGoogle(false);
    }
  };

  const executeDisconnectGoogle = async (googleIdentity) => {
    setConfirmDialog(null);
    setStatusNotice(null);
    setIsUnlinkingGoogle(true);
    try {
      const res = await unlinkGoogle(googleIdentity);
      if (res.success) {
        setStatusNotice({ type: 'success', text: 'Koneksi akun Google berhasil diputuskan.' });
        await fetchIdentities();
      } else {
        setStatusNotice({ type: 'error', text: res.error || 'Gagal memutuskan akun Google.' });
      }
    } catch (err) {
      setStatusNotice({ type: 'error', text: err.message || 'Gagal memutuskan akun Google.' });
    } finally {
      setIsUnlinkingGoogle(false);
    }
  };

  const handleManualSync = async () => {
    if (isGuestMode || isManualSyncing) return;
    setIsManualSyncing(true);
    setStatusNotice(null);
    try {
      const res = await triggerSync();
      setStatusNotice({
        type: res.success ? 'success' : 'error',
        text: res.message || (res.success ? 'Data berhasil disinkronkan ke Cloud.' : 'Gagal menyinkronkan data.')
      });
    } catch (err) {
      setStatusNotice({ type: 'error', text: err.message || 'Gagal menyinkronkan data.' });
    } finally {
      setIsManualSyncing(false);
    }
  };

  const googleIdentity = linkedIdentities.find((i) => i.provider === 'google');
  const hasEmailIdentity = linkedIdentities.some((i) => i.provider === 'email') || (!googleIdentity && !!user?.email);

  // Edit Profile Form state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [fullName, setFullName] = useState(data.profile?.fullName || '');
  const [university, setUniversity] = useState(data.profile?.university || '');
  const [major, setMajor] = useState(data.profile?.major || '');
  const [targetGpa, setTargetGpa] = useState(data.profile?.targetGpa || 3.80);
  const [selectedSemester, setSelectedSemester] = useState(activeSemester || data.profile?.semester || 1);

  useEffect(() => {
    if (!isEditingProfile) {
      setFullName(data.profile?.fullName || '');
      setUniversity(data.profile?.university || '');
      setMajor(data.profile?.major || '');
      setTargetGpa(data.profile?.targetGpa || 3.80);
      setSelectedSemester(activeSemester || data.profile?.semester || 1);
    }
  }, [
    data.profile?.fullName,
    data.profile?.university,
    data.profile?.major,
    data.profile?.targetGpa,
    data.profile?.semester,
    activeSemester,
    isEditingProfile
  ]);

  // Close modals on Escape key (Accessibility & User Control heuristic)
  useEffect(() => {
    if (!isEditingProfile && !confirmDialog) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (confirmDialog) setConfirmDialog(null);
        else if (isEditingProfile) setIsEditingProfile(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isEditingProfile, confirmDialog]);

  const handleOpenEdit = () => {
    setFullName(data.profile?.fullName || '');
    setUniversity(data.profile?.university || '');
    setMajor(data.profile?.major || '');
    setTargetGpa(data.profile?.targetGpa || 3.80);
    setSelectedSemester(activeSemester || data.profile?.semester || 1);
    setIsEditingProfile(true);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const semNum = Number(selectedSemester) || 1;
    const newFullName = fullName.trim() || data.profile?.fullName || 'Mahasiswa';
    const newUniversity = university.trim() || data.profile?.university || '';
    const newMajor = major.trim() || data.profile?.major || '';
    const newTargetGpa = Number(targetGpa) || data.profile?.targetGpa || 3.80;

    updateProfile({
      fullName: newFullName,
      university: newUniversity,
      major: newMajor,
      targetGpa: newTargetGpa,
      semester: semNum,
      activeSemester: semNum
    });

    setIsEditingProfile(false);
    setStatusNotice({ type: 'success', text: 'Profil mahasiswa dan semester aktif berhasil diperbarui.' });
    confetti({ particleCount: 30, spread: 58, origin: { y: 0.6 } });
  };

  // Photo Upload & Cloud Storage Sync
  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!file.type || !allowedTypes.includes(file.type.toLowerCase())) {
      setStatusNotice({
        type: 'error',
        text: 'Format file tidak diizinkan. Gunakan foto berformat JPG, PNG, atau WebP.'
      });
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setStatusNotice({
        type: 'error',
        text: 'Ukuran file foto maksimal 5 MB.'
      });
      e.target.value = '';
      return;
    }

    setIsUploadingPhoto(true);

    const reader = new FileReader();
    reader.onerror = () => {
      setIsUploadingPhoto(false);
      setStatusNotice({ type: 'error', text: 'Gagal membaca file gambar.' });
    };

    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => {
        setIsUploadingPhoto(false);
        setStatusNotice({ type: 'error', text: 'File gambar rusak atau tidak valid.' });
      };

      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 256;
        canvas.width = maxDim;
        canvas.height = maxDim;
        const ctx = canvas.getContext('2d');

        const minEdge = Math.min(img.width, img.height);
        const startX = (img.width - minEdge) / 2;
        const startY = (img.height - minEdge) / 2;

        ctx.drawImage(img, startX, startY, minEdge, minEdge, 0, 0, maxDim, maxDim);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);

        canvas.toBlob(async (blob) => {
          try {
            const res = await uploadUserAvatar(blob, compressedDataUrl);
            if (res.cloudError) {
              setStatusNotice({
                type: 'warning',
                text: 'Foto tersimpan lokal. Terjadi kendala saat menyinkronkan ke cloud.'
              });
            } else {
              setStatusNotice({
                type: 'success',
                text: 'Foto profil diperbarui dan tersinkronisasi ke seluruh perangkat.'
              });
            }
            confetti({ particleCount: 28, spread: 56, origin: { y: 0.5 } });
          } catch (err) {
            console.warn('Gagal upload foto profil:', err);
            setStatusNotice({
              type: 'error',
              text: 'Gagal mengunggah foto profil: ' + err.message
            });
          } finally {
            setIsUploadingPhoto(false);
          }
        }, 'image/jpeg', 0.85);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const executeRemovePhoto = async () => {
    setConfirmDialog(null);
    await removeUserAvatar();
    setStatusNotice({
      type: 'info',
      text: 'Foto profil berhasil dihapus dari perangkat dan cloud.'
    });
  };

  // ----------------------------------------------------
  // EXECUTIVE METRIC CALCULATIONS
  // ----------------------------------------------------
  const activeSemesterCourses = (data.courses || []).filter(
    (c) => (c.semester || 1) === activeSemester
  );
  const activeSemesterSks = activeSemesterCourses.reduce(
    (sum, c) => sum + (Number(c.sks) || 0),
    0
  );
  const pendingAssignments = (data.assignments || []).filter(
    (a) => (a.semester || 1) === activeSemester && a.status !== 'completed'
  );

  const targetGpaNum = Number(data.profile?.targetGpa) > 0 ? Number(data.profile.targetGpa) : 3.80;
  const gpaProgressPercent = Math.min(100, Math.max(0, Math.round((cumulativeGpa / targetGpaNum) * 100)));

  const gpaPredicate =
    cumulativeGpa >= 3.51
      ? { label: 'Cum Laude', tone: 'is-emerald' }
      : cumulativeGpa >= 3.0
      ? { label: 'Sangat Memuaskan', tone: '' }
      : cumulativeGpa >= 2.75
      ? { label: 'Memuaskan', tone: 'is-amber' }
      : { label: 'Perlu Ditingkatkan', tone: 'is-rose' };

  const unpaidBills = (data.bills || []).filter((b) => !b.isPaid);
  const unpaidBillsTotal = unpaidBills.reduce((s, b) => s + (b.amount || 0), 0);
  const activeBudgetTotal = Number(totalBudget || data.budget?.totalBudget || 0);
  const budgetUsagePercent =
    activeBudgetTotal > 0 ? Math.min(100, Math.round((cycleExpenses / activeBudgetTotal) * 100)) : 0;
  const budgetTone =
    budgetUsagePercent >= 90 ? 'is-rose' : budgetUsagePercent >= 75 ? 'is-amber' : 'is-emerald';
  const budgetStatusLabel =
    budgetUsagePercent >= 90 ? 'Mendekati Batas' : budgetUsagePercent >= 75 ? 'Perlu Kontrol' : 'Terkendali';

  const totalSavingsCollected = (data.savingsTargets || []).reduce(
    (s, t) => s + (t.currentAmount || 0),
    0
  );

  const safeAvatarUrl = sanitizeImageUrl(localAvatar);
  const rawUniv = (data.profile?.university || '').trim();
  const rawMajor = (data.profile?.major || '').trim();
  const isPlaceholderUniv = !rawUniv || rawUniv.toLowerCase() === 'universitas' || rawUniv.toLowerCase() === 'universitas belum diatur';
  const isPlaceholderMajor = !rawMajor || rawMajor.toLowerCase() === 'program studi';
  const hasCampusProfile = !isPlaceholderUniv || !isPlaceholderMajor;
  const activeWalletCount = getActiveAccounts(data.accounts || []).length;

  const isEmailPasswordUser = Boolean(
    user?.identities?.some((id) => id.provider === 'email') ||
    user?.app_metadata?.provider === 'email'
  );

  const handleConfirmDeleteCloudAccount = async (e) => {
    e.preventDefault();
    setDeleteError('');
    if (deleteConfirmText.trim().toUpperCase() !== 'HAPUS') {
      setDeleteError('Ketik HAPUS untuk mengonfirmasi penghapusan permanen.');
      return;
    }
    setIsDeletingCloud(true);
    try {
      if (isEmailPasswordUser) {
        if (!deletePassword) {
          setDeleteError('Masukkan kata sandi Anda untuk verifikasi ulang.');
          setIsDeletingCloud(false);
          return;
        }
        const { error: reauthErr } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: deletePassword
        });
        if (reauthErr) {
          setDeleteError('Kata sandi salah. Verifikasi ulang gagal.');
          setIsDeletingCloud(false);
          return;
        }
      } else {
        const lastSignInMs = user?.last_sign_in_at ? Date.parse(user.last_sign_in_at) : 0;
        if (!lastSignInMs || Date.now() - lastSignInMs > 10 * 60 * 1000) {
          setDeleteError('Untuk keamanan, keluar lalu login ulang terlebih dahulu (maksimal 10 menit lalu) sebelum menghapus akun cloud.');
          setIsDeletingCloud(false);
          return;
        }
      }

      const res = await cloudService.deleteOwnAccount({ confirmText: 'HAPUS' });
      if (!res?.success) {
        setDeleteError(res?.error || 'Gagal menghapus akun cloud.');
        setIsDeletingCloud(false);
        return;
      }

      const uid = user?.id;
      try {
        localStorage.removeItem(getStorageKey(uid));
        localStorage.removeItem(getLegacyStorageKey(uid));
      } catch {
        // ignore
      }
      clearOutbox(uid);
      setIsDeleteCloudOpen(false);
      await logout();
    } catch (err) {
      setDeleteError(err?.message || 'Terjadi kesalahan saat menghapus akun cloud.');
    } finally {
      setIsDeletingCloud(false);
    }
  };

  return (
    <div className="pf-root">
      {/* Hidden File Input for Avatar Upload */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/jpeg,image/png,image/webp"
        onChange={handlePhotoSelect}
        style={{ display: 'none' }}
      />

      {/* 1. SCULPTED OBSIDIAN-INK STUDENT ID HERO */}
      <section className="pf-hero-card" aria-label="Kartu Mahasiswa Digital">
        <div className="pf-hero-top">
          <div className="pf-hero-kicker-group">
            <span className="pf-hero-kicker">
              <span className="pf-kicker-full">Kartu Mahasiswa Digital</span>
              <span className="pf-kicker-short">KTM Digital</span>
            </span>
            <span className={`pf-hero-status-chip ${syncStatus.mode !== 'online' || isGuestMode ? 'is-offline' : ''}`}>
              <span className="pf-status-dot" aria-hidden="true" />
              <span className="pf-status-full">
                {isDemoMode
                  ? 'Mode Demo'
                  : isLocalAccount
                  ? 'Tersimpan di Perangkat'
                  : syncStatus.mode === 'online'
                  ? 'Tersinkron'
                  : 'Offline'}
              </span>
              <span className="pf-status-short">
                {isDemoMode ? 'Demo' : isLocalAccount ? 'Lokal' : syncStatus.mode === 'online' ? 'Cloud' : 'Offline'}
              </span>
            </span>
          </div>

          <div className="pf-hero-actions">
            <button
              type="button"
              className="pf-hero-icon-btn"
              onClick={() => setIsBalanceVisible(!isBalanceVisible)}
              title={isBalanceVisible ? 'Sembunyikan nominal saldo' : 'Tampilkan nominal saldo'}
              aria-label={isBalanceVisible ? 'Sembunyikan nominal saldo' : 'Tampilkan nominal saldo'}
            >
              {isBalanceVisible ? <Eye size={15} /> : <EyeOff size={15} />}
            </button>
            <button
              type="button"
              className="pf-hero-edit-btn"
              onClick={handleOpenEdit}
              title="Edit rincian profil dan semester"
            >
              <Edit2 size={13} />
              <span className="pf-edit-full">Edit Profil</span>
              <span className="pf-edit-short">Edit</span>
            </button>
          </div>
        </div>

        <div className="pf-hero-body">
          {/* Student Identity */}
          <div className="pf-identity-block">
            <div className="pf-avatar-shell">
              <div className="pf-avatar-frame">
                {isUploadingPhoto ? (
                  <RefreshCw size={22} className="spin" style={{ color: '#93C5FD' }} />
                ) : safeAvatarUrl ? (
                  <img
                    src={safeAvatarUrl}
                    alt="Foto Profil Mahasiswa"
                    className="pf-avatar-img"
                    onError={() => saveLocalAvatar('')}
                  />
                ) : (
                  <img src="/logo.png" alt="MyKuliahLife" className="pf-avatar-img" />
                )}
              </div>
              <button
                type="button"
                className="pf-avatar-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingPhoto}
                title="Ganti foto profil"
                aria-label="Ganti foto profil"
              >
                <Camera size={13} />
              </button>
            </div>

            <div className="pf-identity-meta">
              <h2 className="pf-student-name">{data.profile?.fullName || 'Mahasiswa'}</h2>
              {hasCampusProfile ? (
                <p className="pf-student-academic">
                  {[!isPlaceholderUniv ? rawUniv : null, !isPlaceholderMajor ? rawMajor : null].filter(Boolean).join(' · ')}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenEdit}
                  className="pf-student-academic"
                  style={{
                    background: 'rgba(255,255,255,0.14)',
                    border: '1px dashed rgba(255,255,255,0.35)',
                    borderRadius: '8px',
                    padding: '3px 9px',
                    color: '#FFFFFF',
                    cursor: 'pointer',
                    fontSize: '12px',
                    fontWeight: 600,
                    marginTop: '4px'
                  }}
                >
                  Lengkapi profil kampus &amp; jurusan →
                </button>
              )}
              <p className="pf-student-email">
                {isDemoMode
                  ? 'Sesi eksplorasi dengan data contoh'
                  : isLocalAccount
                  ? 'Penyimpanan lokal perangkat ini'
                  : user?.email || 'Belum masuk akun'}
              </p>
            </div>
          </div>

          {/* 3 Compact Telemetry Highlights */}
          <div className="pf-hero-telemetry">
            <div className="pf-telemetry-item">
              <span className="pf-telemetry-label">Semester</span>
              <span className="pf-telemetry-value">Sem. {activeSemester}</span>
              <span className="pf-telemetry-sub">{activeSemesterSks} SKS</span>
            </div>
            <div className="pf-telemetry-item">
              <span className="pf-telemetry-label">IPK</span>
              <span className="pf-telemetry-value">{cumulativeGpa.toFixed(2)}</span>
              <span className="pf-telemetry-sub is-emerald">{gpaPredicate.label}</span>
            </div>
            <div className="pf-telemetry-item pf-telemetry-saldo">
              <span className="pf-telemetry-label">Total Saldo</span>
              <span className="pf-telemetry-value">{maskMoney(totalBalance, isBalanceVisible)}</span>
              <span className="pf-telemetry-sub">{activeWalletCount} dompet aktif</span>
            </div>
          </div>
        </div>
      </section>

      {/* Inline Feedback Banner */}
      {statusNotice && (
        <div className={`pf-banner is-${statusNotice.type}`} role="status">
          <div className="pf-banner-left">
            {statusNotice.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{statusNotice.text}</span>
          </div>
          <button
            type="button"
            className="pf-banner-close"
            onClick={() => setStatusNotice(null)}
            aria-label="Tutup notifikasi"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* 2. WORKSPACE SECTIONS (Enterprise Matrix on Desktop / Stacked Cards on Mobile) */}
      {isDesktop ? (
        <div className="pf-desktop-sections">
          {/* Equal-Height 2-Column Executive Overview Row */}
          <div className="pf-summary-row">
            {/* A. Ringkasan Akademik */}
            <section className="pf-card pf-summary-card" aria-labelledby="pf-academic-title">
              <div className="pf-card-head">
                <div className="pf-card-title-wrap">
                  <div className="pf-card-icon">
                    <GraduationCap size={17} />
                  </div>
                  <div>
                    <h3 id="pf-academic-title" className="pf-card-title">Ringkasan Akademik</h3>
                    <p className="pf-card-subtitle">Semester {activeSemester} &amp; capaian kumulatif</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="pf-ghost-btn"
                  onClick={() => navigateTo('grades')}
                >
                  <span>Detail IPK</span>
                  <ArrowUpRight size={13} />
                </button>
              </div>

              <div className="pf-flat-metric-block">
                <div className="pf-feature-row">
                  <div>
                    <div className="pf-feature-label">Indeks Prestasi Kumulatif</div>
                    <div className="pf-feature-value-line">
                      <span className="pf-feature-value is-blue">{cumulativeGpa.toFixed(2)}</span>
                      <span className="pf-feature-scale">/ 4.00</span>
                    </div>
                  </div>
                  <span className={`pf-predicate-pill ${gpaPredicate.tone}`}>{gpaPredicate.label}</span>
                </div>

                <div className="pf-progress-block">
                  <div className="pf-progress-track">
                    <div className="pf-progress-fill" style={{ width: `${gpaProgressPercent}%` }} />
                  </div>
                  <div className="pf-progress-meta">
                    <span>Progres menuju target kelulusan</span>
                    <span>
                      Target <strong>{targetGpaNum.toFixed(2)}</strong> ({gpaProgressPercent}%)
                    </span>
                  </div>
                </div>
              </div>

              <div className="pf-inline-kpis cols-3">
                <div className="pf-inline-kpi">
                  <span className="pf-inline-kpi-lbl"><BookOpen size={12} /> Beban Studi</span>
                  <strong className="pf-inline-kpi-val">{activeSemesterSks} SKS</strong>
                  <span className="pf-inline-kpi-sub">Semester {activeSemester}</span>
                </div>
                <div className="pf-inline-kpi">
                  <span className="pf-inline-kpi-lbl"><Layers size={12} /> Mata Kuliah</span>
                  <strong className="pf-inline-kpi-val">{activeSemesterCourses.length} Matkul</strong>
                  <span className="pf-inline-kpi-sub">Terjadwal aktif</span>
                </div>
                <div className="pf-inline-kpi">
                  <span className="pf-inline-kpi-lbl"><Clock size={12} /> Tugas Aktif</span>
                  <strong className={`pf-inline-kpi-val ${pendingAssignments.length > 0 ? 'is-rose' : 'is-emerald'}`}>
                    {pendingAssignments.length} Tugas
                  </strong>
                  <span className="pf-inline-kpi-sub">
                    {pendingAssignments.length > 0 ? 'Perlu selesai' : 'Semua tuntas'}
                  </span>
                </div>
              </div>
            </section>

            {/* B. Ringkasan Keuangan */}
            <section className="pf-card pf-summary-card" aria-labelledby="pf-finance-title">
              <div className="pf-card-head">
                <div className="pf-card-title-wrap">
                  <div className="pf-card-icon is-emerald">
                    <Wallet size={17} />
                  </div>
                  <div>
                    <h3 id="pf-finance-title" className="pf-card-title">Ringkasan Keuangan</h3>
                    <p className="pf-card-subtitle">Status total aset, belanja siklus &amp; tagihan</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="pf-ghost-btn"
                  onClick={() => navigateTo('finance', 'accounts')}
                >
                  <span>Buka Keuangan</span>
                  <ArrowUpRight size={13} />
                </button>
              </div>

              <div className="pf-flat-metric-block">
                <div className="pf-fin-dual">
                  <div>
                    <div className="pf-feature-label">Total Akumulasi Aset</div>
                    <div className="pf-feature-value-line">
                      <span className="pf-feature-value is-emerald is-compact">
                        {maskMoney(totalBalance, isBalanceVisible)}
                      </span>
                    </div>
                    <div className="pf-kpi-sub" style={{ marginTop: 3 }}>
                      Dari {activeWalletCount} dompet aktif
                    </div>
                  </div>
                  <div className="pf-fin-divider">
                    <div className="pf-feature-row" style={{ alignItems: 'center' }}>
                      <span className="pf-feature-label">Belanja Siklus</span>
                      <span className={`pf-predicate-pill ${budgetTone}`}>{budgetStatusLabel}</span>
                    </div>
                    <div className="pf-feature-value-line">
                      <span className="pf-feature-value is-danger is-compact">
                        {maskMoney(cycleExpenses, isBalanceVisible)}
                      </span>
                    </div>
                    <div className="pf-kpi-sub" style={{ marginTop: 3 }}>
                      Batas {maskMoney(activeBudgetTotal, isBalanceVisible)}
                    </div>
                  </div>
                </div>

                <div className="pf-progress-block">
                  <div className="pf-progress-track">
                    <div className={`pf-progress-fill ${budgetTone}`} style={{ width: `${budgetUsagePercent}%` }} />
                  </div>
                  <div className="pf-progress-meta">
                    <span>Pemakaian anggaran siklus berjalan</span>
                    <span>
                      <strong>{budgetUsagePercent}%</strong> terpakai
                    </span>
                  </div>
                </div>
              </div>

              <div className="pf-inline-kpis cols-2">
                <div className="pf-inline-kpi">
                  <span className="pf-inline-kpi-lbl"><Receipt size={12} /> Tagihan Aktif</span>
                  <strong className={`pf-inline-kpi-val ${unpaidBills.length > 0 ? 'is-amber' : 'is-emerald'}`}>
                    {unpaidBills.length} Tagihan
                  </strong>
                  <span className="pf-inline-kpi-sub">
                    {unpaidBills.length > 0
                      ? `${maskMoney(unpaidBillsTotal, isBalanceVisible)} belum dibayar`
                      : 'Tidak ada tagihan tertunggak'}
                  </span>
                </div>
                <div className="pf-inline-kpi">
                  <span className="pf-inline-kpi-lbl"><Target size={12} /> Target Tabungan</span>
                  <strong className="pf-inline-kpi-val">{(data.savingsTargets || []).length} Target</strong>
                  <span className="pf-inline-kpi-sub">
                    Terkumpul {maskMoney(totalSavingsCollected, isBalanceVisible)}
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Full-Width Unified Enterprise Settings Matrix */}
          <section className="pf-card pf-settings-matrix" aria-labelledby="pf-settings-matrix-title">
            <div className="pf-matrix-head">
              <div>
                <h3 id="pf-settings-matrix-title" className="pf-card-title">Pengaturan Akun &amp; Sinkronisasi</h3>
                <p className="pf-card-subtitle">Kelola siklus finansial, metode autentikasi, dan sesi aktif perangkat ini.</p>
              </div>
            </div>

            {/* Row 1: Siklus & Anggaran */}
            <div className="pf-matrix-row">
              <div className="pf-matrix-label">
                <div className="pf-matrix-icon"><Calendar size={15} /></div>
                <div>
                  <div className="pf-setting-label">Siklus &amp; Anggaran</div>
                  <div className="pf-setting-desc">Tanggal reset anggaran dan plafon belanja bulanan</div>
                </div>
              </div>
              <div className="pf-matrix-meta">
                <span className="pf-cycle-pill">Tanggal {startDayOfMonth}</span>
                <span className="pf-budget-figure">{maskMoney(activeBudgetTotal, isBalanceVisible)}</span>
              </div>
              <div className="pf-matrix-actions">
                <button
                  type="button"
                  className="pf-ghost-btn"
                  onClick={() => setIsCycleModalOpen(true)}
                >
                  Ubah Siklus
                </button>
              </div>
            </div>

            {isLocalAccount ? (
              <>
                {/* Row 2: Penyimpanan & Tautkan Akun Cloud */}
                <div className="pf-matrix-row">
                  <div className="pf-matrix-label">
                    <div className="pf-matrix-icon is-slate"><HardDrive size={15} /></div>
                    <div>
                      <div className="pf-setting-label">Penyimpanan &amp; Sinkronisasi Cloud</div>
                      <div className="pf-setting-desc">
                        Data hanya tersimpan di browser ini. Tautkan email atau Google untuk pencadangan lintas perangkat.
                      </div>
                    </div>
                  </div>
                  <div className="pf-matrix-meta">
                    <span className="pf-storage-pill">Mode Lokal</span>
                  </div>
                  <div className="pf-matrix-actions">
                    <button
                      type="button"
                      className="pf-link-cta-btn"
                      onClick={() => setIsLinkAccountModalOpen(true)}
                    >
                      <Link2 size={14} />
                      <span>Tautkan Akun</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Row 2: Akun Terhubung */}
                <div className="pf-matrix-row is-stacked-controls">
                  <div className="pf-matrix-label">
                    <div className="pf-matrix-icon is-slate"><Link2 size={15} /></div>
                    <div>
                      <div className="pf-setting-label">Akun Terhubung</div>
                      <div className="pf-setting-desc">
                        {isDemoMode
                          ? 'Mode demo aktif dengan data contoh sementara.'
                          : 'Menghubungkan Google memungkinkan masuk via Google maupun email & kata sandi.'}
                      </div>
                    </div>
                  </div>

                  <div className="pf-matrix-providers">
                    {isDemoMode ? (
                      <span className="pf-storage-pill">Mode Demo · Tanpa Penyimpanan</span>
                    ) : (
                      <>
                        <div className="pf-inline-provider">
                          <ShieldCheck size={14} style={{ color: '#1665D8', flexShrink: 0 }} />
                          <span className="pf-inline-provider-name">{user?.email || 'Email & Sandi'}</span>
                          <span className="pf-state-pill">Aktif</span>
                        </div>

                        <div className="pf-inline-provider">
                          <GoogleIcon size={14} />
                          <span className="pf-inline-provider-name">
                            {googleIdentity
                              ? googleIdentity.identity_data?.email || user?.email || 'Google Terhubung'
                              : 'Google belum terhubung'}
                          </span>
                          {googleIdentity ? (
                            <div className="pf-provider-right">
                              <span className="pf-state-pill">Terhubung</span>
                              {hasEmailIdentity && (
                                <button
                                  type="button"
                                  className="pf-unlink-btn"
                                  disabled={isUnlinkingGoogle}
                                  title="Putuskan sambungan Google"
                                  aria-label="Putuskan sambungan Google"
                                  onClick={() =>
                                    setConfirmDialog({
                                      title: 'Putuskan Akun Google?',
                                      description:
                                        'Koneksi Google Sign-In akan dilepas dari akun ini. Anda tetap dapat masuk menggunakan email dan kata sandi seperti biasa.',
                                      confirmLabel: 'Putuskan',
                                      onConfirm: () => executeDisconnectGoogle(googleIdentity)
                                    })
                                  }
                                >
                                  <Unlink size={14} />
                                </button>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="pf-connect-google-btn"
                              onClick={handleConnectGoogle}
                              disabled={isLinkingGoogle}
                            >
                              <GoogleIcon size={13} />
                              <span>{isLinkingGoogle ? 'Menghubungkan...' : 'Hubungkan'}</span>
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pf-matrix-actions">
                    {!isGuestMode && (
                      <button
                        type="button"
                        className="pf-ghost-btn"
                        onClick={fetchIdentities}
                        disabled={isLoadingIdentities}
                        title="Muat ulang status akun"
                      >
                        <RefreshCw size={12} className={isLoadingIdentities ? 'spin' : ''} />
                        <span>Segarkan</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Row 3: Sinkronisasi Data (Dipisahkan dari Keluar Akun) */}
                {!isGuestMode && (
                  <div className="pf-matrix-row">
                    <div className="pf-matrix-label">
                      <div className="pf-matrix-icon"><Cloud size={15} /></div>
                      <div>
                        <div className="pf-setting-label">Sinkronisasi Cloud</div>
                        <div className="pf-setting-desc">
                          {pendingSyncCount > 0
                            ? `${pendingSyncCount} perubahan lokal menunggu sync cloud`
                            : syncStatus.lastSynced
                            ? `Terakhir sinkron pukul ${syncStatus.lastSynced}`
                            : syncStatus.message || 'Sinkronisasi otomatis aktif'}
                        </div>
                      </div>
                    </div>

                    <div className="pf-matrix-meta">
                      <span className={`sync-status-pill ${syncStatus.mode}`}>
                        {syncStatus.mode === 'pending' ? `${pendingSyncCount} Pending` : syncStatus.mode === 'online' ? 'Aktif' : 'Offline'}
                      </span>
                    </div>

                    <div className="pf-matrix-actions">
                      <button
                        type="button"
                        className="pf-neutral-action-btn"
                        onClick={handleManualSync}
                        disabled={isManualSyncing}
                      >
                        <RefreshCw size={13} className={isManualSyncing ? 'spin' : ''} />
                        <span>{isManualSyncing ? 'Menyinkronkan...' : 'Sinkronkan'}</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Isolated Full-Width Danger Zone (di ATAS Keluar Akun agar tidak salah klik) */}
          {isLocalAccount ? (
            <section className="pf-danger-zone" aria-label="Zona Berbahaya">
              <div>
                <h4 className="pf-danger-title">Hapus Semua Data Lokal</h4>
                <p className="pf-danger-desc">
                  Menghapus seluruh catatan di perangkat ini secara permanen. Tautkan akun terlebih dahulu jika data masih diperlukan.
                </p>
              </div>
              <button
                type="button"
                className="pf-danger-ghost-btn"
                onClick={() =>
                  setConfirmDialog({
                    title: 'Hapus Semua Data Lokal?',
                    description:
                      'Seluruh catatan di perangkat ini akan dihapus permanen. Tautkan akun terlebih dahulu jika data masih diperlukan.',
                    confirmLabel: 'Hapus Data',
                    onConfirm: () => {
                      setConfirmDialog(null);
                      resetGuestLocalData();
                    }
                  })
                }
              >
                <Trash2 size={13} />
                <span>Hapus Data Lokal</span>
              </button>
            </section>
          ) : !isGuestMode && user?.id ? (
            <section className="pf-danger-zone" aria-label="Zona Berbahaya">
              <div>
                <h4 className="pf-danger-title">Hapus Akun Cloud Permanen</h4>
                <p className="pf-danger-desc">
                  Menghapus akun, seluruh data cloud, foto profil, dan data lokal perangkat ini secara permanen. Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
              <button
                type="button"
                className="pf-danger-ghost-btn"
                onClick={() => {
                  setDeleteError('');
                  setDeletePassword('');
                  setDeleteConfirmText('');
                  setIsDeleteCloudOpen(true);
                }}
              >
                <Trash2 size={13} />
                <span>Hapus Akun</span>
              </button>
            </section>
          ) : null}

          {/* Sesi / Keluar Akun — Paling Bawah (Aman & Terpisah dari Zona Berbahaya) */}
          <section className="pf-session-exit-card" aria-label="Sesi Akun">
            <div className="pf-session-exit-copy">
              <div className="pf-session-exit-icon">
                {isLocalAccount ? <LogIn size={16} /> : <LogOut size={16} />}
              </div>
              <div>
                <h4 className="pf-session-exit-title">
                  {isLocalAccount
                    ? 'Ganti atau Masuk Akun'
                    : isDemoMode
                    ? 'Sesi Mode Demo'
                    : 'Keluar dari Sesi Akun'}
                </h4>
                <p className="pf-session-exit-desc">
                  {isLocalAccount
                    ? 'Data lokal tetap tersimpan aman di perangkat ini saat kembali ke halaman masuk.'
                    : isDemoMode
                    ? 'Mengakhiri simulasi data contoh dan kembali ke halaman masuk.'
                    : 'Mengakhiri sesi aktif di perangkat ini. Data cloud Anda tetap tersimpan aman.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="pf-neutral-action-btn"
              onClick={() =>
                setConfirmDialog({
                  title: isLocalAccount
                    ? 'Kembali ke Halaman Masuk?'
                    : isDemoMode
                    ? 'Keluar dari Mode Demo?'
                    : 'Keluar dari Akun?',
                  description: isLocalAccount
                    ? 'Data lokal tetap tersimpan di perangkat ini dan dapat dilanjutkan kapan saja.'
                    : isDemoMode
                    ? 'Anda akan keluar dari simulasi data contoh.'
                    : 'Sesi aktif di perangkat ini akan diakhiri. Data cloud Anda tetap tersimpan aman.',
                  confirmLabel: isLocalAccount ? 'Lanjutkan' : isDemoMode ? 'Keluar Demo' : 'Keluar',
                  onConfirm: () => {
                    setConfirmDialog(null);
                    logout();
                  }
                })
              }
            >
              {isLocalAccount ? <LogIn size={13} /> : <LogOut size={13} />}
              <span>
                {isLocalAccount ? 'Halaman Masuk' : isDemoMode ? 'Keluar Mode Demo' : 'Keluar Akun'}
              </span>
            </button>
          </section>

          {/* Full-Width Centered Legal Footer */}
          <footer className="pf-legal-strip is-full-width">
            <div className="pf-legal-links">
              <a href="/privacy.html" target="_blank" rel="noopener noreferrer">
                Kebijakan Privasi
              </a>
              <span style={{ color: '#CBD5E1' }}>&bull;</span>
              <a href="/terms.html" target="_blank" rel="noopener noreferrer">
                Ketentuan Layanan
              </a>
            </div>
            <div className="pf-legal-version">
              MyKuliahLife v1.0.0 &bull; Student Financial &amp; Academic OS
            </div>
          </footer>
        </div>
      ) : (
      <div className="pf-grid">
        {/* LEFT COLUMN: RINGKASAN AKADEMIK & RINGKASAN KEUANGAN */}
        <div className="pf-main-col">
          {/* A. RINGKASAN AKADEMIK */}
          <section className="pf-card" aria-labelledby="pf-academic-title">
            <div className="pf-card-head">
              <div className="pf-card-title-wrap">
                <div className="pf-card-icon">
                  <GraduationCap size={18} />
                </div>
                <div>
                  <h3 id="pf-academic-title" className="pf-card-title">Ringkasan Akademik</h3>
                  <p className="pf-card-subtitle">Semester {activeSemester} &amp; capaian kumulatif</p>
                </div>
              </div>
              <button
                type="button"
                className="pf-ghost-btn"
                onClick={() => navigateTo('grades')}
              >
                <span>Detail IPK</span>
                <ArrowUpRight size={13} />
              </button>
            </div>

            {/* Featured GPA Progress Panel */}
            <div className="pf-feature-panel">
              <div className="pf-feature-row">
                <div>
                  <div className="pf-feature-label">Indeks Prestasi Kumulatif</div>
                  <div className="pf-feature-value-line">
                    <span className="pf-feature-value is-blue">{cumulativeGpa.toFixed(2)}</span>
                    <span className="pf-feature-scale">/ 4.00</span>
                  </div>
                </div>
                <span className={`pf-predicate-pill ${gpaPredicate.tone}`}>{gpaPredicate.label}</span>
              </div>

              <div className="pf-progress-block">
                <div className="pf-progress-track">
                  <div className="pf-progress-fill" style={{ width: `${gpaProgressPercent}%` }} />
                </div>
                <div className="pf-progress-meta">
                  <span>Progres menuju target kelulusan</span>
                  <span>
                    Target <strong>{targetGpaNum.toFixed(2)}</strong> ({gpaProgressPercent}%)
                  </span>
                </div>
              </div>
            </div>

            {/* 3 Supporting Academic KPIs */}
            <div className="pf-kpi-grid-3">
              <div className="pf-kpi-tile">
                <div className="pf-kpi-head">
                  <BookOpen size={13} />
                  <span>Beban Studi</span>
                </div>
                <div className="pf-kpi-val">{activeSemesterSks} SKS</div>
                <div className="pf-kpi-sub">Semester {activeSemester} aktif</div>
              </div>

              <div className="pf-kpi-tile">
                <div className="pf-kpi-head">
                  <Layers size={13} />
                  <span>Mata Kuliah</span>
                </div>
                <div className="pf-kpi-val">{activeSemesterCourses.length} Matkul</div>
                <div className="pf-kpi-sub">Terjadwal semester ini</div>
              </div>

              <div className="pf-kpi-tile">
                <div className="pf-kpi-head">
                  <Clock size={13} />
                  <span>Tugas Berjalan</span>
                </div>
                <div className={`pf-kpi-val ${pendingAssignments.length > 0 ? 'is-rose' : 'is-emerald'}`}>
                  {pendingAssignments.length} Tugas
                </div>
                <div className="pf-kpi-sub">
                  {pendingAssignments.length > 0 ? 'Perlu diselesaikan' : 'Semua tugas tuntas'}
                </div>
              </div>
            </div>
          </section>

          {/* B. RINGKASAN KEUANGAN */}
          <section className="pf-card" aria-labelledby="pf-finance-title">
            <div className="pf-card-head">
              <div className="pf-card-title-wrap">
                <div className="pf-card-icon is-emerald">
                  <Wallet size={18} />
                </div>
                <div>
                  <h3 id="pf-finance-title" className="pf-card-title">Ringkasan Keuangan</h3>
                  <p className="pf-card-subtitle">Status total aset, belanja siklus &amp; tagihan</p>
                </div>
              </div>
              <button
                type="button"
                className="pf-ghost-btn"
                onClick={() => navigateTo('finance', 'accounts')}
              >
                <span>Buka Keuangan</span>
                <ArrowUpRight size={13} />
              </button>
            </div>

            {/* Dual Financial Highlight + Budget Usage Bar */}
            <div className="pf-feature-panel">
              <div className="pf-fin-dual">
                <div>
                  <div className="pf-feature-label">Total Akumulasi Aset</div>
                  <div className="pf-feature-value-line">
                    <span className="pf-feature-value is-emerald is-compact">
                      {maskMoney(totalBalance, isBalanceVisible)}
                    </span>
                  </div>
                  <div className="pf-kpi-sub" style={{ marginTop: '4px' }}>
                    Dari {activeWalletCount} dompet aktif
                  </div>
                </div>

                <div className="pf-fin-divider">
                  <div className="pf-feature-row" style={{ alignItems: 'center' }}>
                    <span className="pf-feature-label">Belanja Siklus Ini</span>
                    <span className={`pf-predicate-pill ${budgetTone}`}>{budgetStatusLabel}</span>
                  </div>
                  <div className="pf-feature-value-line">
                    <span className="pf-feature-value is-danger is-compact">
                      {maskMoney(cycleExpenses, isBalanceVisible)}
                    </span>
                  </div>
                  <div className="pf-kpi-sub" style={{ marginTop: '4px' }}>
                    Batas {maskMoney(activeBudgetTotal, isBalanceVisible)}
                  </div>
                </div>
              </div>

              <div className="pf-progress-block">
                <div className="pf-progress-track">
                  <div className={`pf-progress-fill ${budgetTone}`} style={{ width: `${budgetUsagePercent}%` }} />
                </div>
                <div className="pf-progress-meta">
                  <span>Pemakaian anggaran siklus berjalan</span>
                  <span>
                    <strong>{budgetUsagePercent}%</strong> terpakai
                  </span>
                </div>
              </div>
            </div>

            {/* 2 Supporting Financial KPIs */}
            <div className="pf-kpi-grid-2">
              <div className="pf-kpi-tile">
                <div className="pf-kpi-head">
                  <Receipt size={13} />
                  <span>Tagihan Aktif</span>
                </div>
                <div className={`pf-kpi-val ${unpaidBills.length > 0 ? 'is-amber' : 'is-emerald'}`}>
                  {unpaidBills.length} Tagihan
                </div>
                <div className="pf-kpi-sub">
                  {unpaidBills.length > 0
                    ? `${maskMoney(unpaidBillsTotal, isBalanceVisible)} belum dibayar`
                    : 'Tidak ada tagihan tertunggak'}
                </div>
              </div>

              <div className="pf-kpi-tile">
                <div className="pf-kpi-head">
                  <Target size={13} />
                  <span>Target Tabungan</span>
                </div>
                <div className="pf-kpi-val">{(data.savingsTargets || []).length} Target</div>
                <div className="pf-kpi-sub">
                  Terkumpul {maskMoney(totalSavingsCollected, isBalanceVisible)}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: SIKLUS, AKUN TERHUBUNG, CLOUD SYNC & SESI */}
        <div className="pf-side-col">
          {/* C. SIKLUS & ANGGARAN */}
          <section className="pf-card" aria-labelledby="pf-cycle-title">
            <div className="pf-card-head">
              <div className="pf-card-title-wrap">
                <div className="pf-card-icon">
                  <Calendar size={17} />
                </div>
                <div>
                  <h3 id="pf-cycle-title" className="pf-card-title">Siklus &amp; Anggaran</h3>
                  <p className="pf-card-subtitle">Pengaturan periode finansial bulanan</p>
                </div>
              </div>
              <button
                type="button"
                className="pf-ghost-btn"
                onClick={() => setIsCycleModalOpen(true)}
              >
                Ubah Siklus
              </button>
            </div>

            <div className="pf-setting-list">
              <div className="pf-setting-row">
                <div>
                  <div className="pf-setting-label">Awal Siklus Bulanan</div>
                  <div className="pf-setting-desc">Tanggal reset anggaran setiap bulan</div>
                </div>
                <span className="pf-cycle-pill">Tanggal {startDayOfMonth}</span>
              </div>

              <div className="pf-setting-row">
                <div>
                  <div className="pf-setting-label">Alokasi Budget</div>
                  <div className="pf-setting-desc">Batas belanja yang direncanakan</div>
                </div>
                <span className="pf-budget-figure">{maskMoney(activeBudgetTotal, isBalanceVisible)}</span>
              </div>
            </div>
          </section>

          {/* D & E. AKUN, PENYIMPANAN & SESI (Unified, Uncluttered Settings Hierarchy) */}
          {isLocalAccount ? (
            <>
              <section className="pf-card pf-account-unified" aria-labelledby="pf-account-title">
                <div className="pf-card-head">
                  <div className="pf-card-title-wrap">
                    <div className="pf-card-icon is-slate">
                      <HardDrive size={17} />
                    </div>
                    <div>
                      <h3 id="pf-account-title" className="pf-card-title">Akun &amp; Penyimpanan</h3>
                      <p className="pf-card-subtitle">Data hanya tersimpan di perangkat ini</p>
                    </div>
                  </div>
                  <span className="pf-storage-pill">Lokal</span>
                </div>

                <div className="pf-setting-rows">
                  {/* Primary optional upgrade: Cloud backup/sync */}
                  <div className="pf-account-row">
                    <div className="pf-account-row-copy">
                      <div className="pf-provider-name">Sinkronisasi Cloud</div>
                      <p className="pf-setting-desc">
                        Tautkan email atau Google untuk mencadangkan dan mengakses data lintas perangkat.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="pf-link-cta-btn"
                      onClick={() => setIsLinkAccountModalOpen(true)}
                    >
                      <Link2 size={14} />
                      <span>Tautkan Akun</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Zona Berbahaya Terpisah (di ATAS Ganti/Masuk Akun) */}
              <section className="pf-mobile-danger-card" aria-label="Zona Berbahaya">
                <div className="pf-provider-name is-danger">Hapus Data Lokal</div>
                <p className="pf-setting-desc" style={{ margin: '4px 0 12px', lineHeight: 1.5 }}>
                  Menghapus seluruh catatan di perangkat ini secara permanen. Tautkan akun terlebih dahulu jika data masih diperlukan.
                </p>
                <button
                  type="button"
                  className="pf-danger-ghost-btn"
                  onClick={() =>
                    setConfirmDialog({
                      title: 'Hapus Semua Data Lokal?',
                      description:
                        'Seluruh catatan di perangkat ini akan dihapus permanen. Tautkan akun terlebih dahulu jika data masih diperlukan.',
                      confirmLabel: 'Hapus Data',
                      onConfirm: () => {
                        setConfirmDialog(null);
                        resetGuestLocalData();
                      }
                    })
                  }
                >
                  <Trash2 size={13} />
                  <span>Hapus Data Lokal</span>
                </button>
              </section>

              {/* Mobile Sesi / Masuk Akun — Paling Bawah (Terpisah dari Hapus Data) */}
              <section className="pf-mobile-exit-card" aria-label="Sesi Akun">
                <p className="pf-mobile-exit-note">
                  Data lokal tetap tersimpan aman di perangkat ini saat kembali ke halaman masuk.
                </p>
                <button
                  type="button"
                  className="pf-neutral-action-btn is-full"
                  onClick={() =>
                    setConfirmDialog({
                      title: 'Kembali ke Halaman Masuk?',
                      description:
                        'Data lokal tetap tersimpan di perangkat ini dan dapat dilanjutkan kapan saja.',
                      confirmLabel: 'Lanjutkan',
                      onConfirm: () => {
                        setConfirmDialog(null);
                        logout();
                      }
                    })
                  }
                >
                  <LogIn size={14} />
                  <span>Ganti atau Masuk Akun</span>
                </button>
              </section>
            </>
          ) : (
            <>
              <section className="pf-card" aria-labelledby="pf-linked-title">
                <div className="pf-card-head">
                  <div className="pf-card-title-wrap">
                    <div className="pf-card-icon is-slate">
                      <Link2 size={17} />
                    </div>
                    <div>
                      <h3 id="pf-linked-title" className="pf-card-title">Akun Terhubung</h3>
                      <p className="pf-card-subtitle">Metode masuk &amp; identitas autentikasi</p>
                    </div>
                  </div>
                  {!isGuestMode && (
                    <button
                      type="button"
                      className="pf-ghost-btn"
                      onClick={fetchIdentities}
                      disabled={isLoadingIdentities}
                      title="Muat ulang status akun"
                    >
                      <RefreshCw size={12} className={isLoadingIdentities ? 'spin' : ''} />
                      <span>Segarkan</span>
                    </button>
                  )}
                </div>

                {isDemoMode ? (
                  <div className="pf-provider-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                    <div className="pf-provider-name">Mode Demo</div>
                    <div className="pf-setting-desc" style={{ lineHeight: 1.5 }}>
                      Menampilkan data contoh untuk eksplorasi. Perubahan tidak disimpan.
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="pf-provider-list">
                      {/* Email & Password */}
                      <div className="pf-provider-row">
                        <div className="pf-provider-left">
                          <div className="pf-provider-icon">
                            <ShieldCheck size={17} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className="pf-provider-name">Email &amp; Kata Sandi</div>
                            <div className="pf-provider-email">{user?.email || 'Belum terkonfigurasi'}</div>
                          </div>
                        </div>
                        <span className="pf-state-pill">Aktif</span>
                      </div>

                      {/* Google OAuth */}
                      <div className="pf-provider-row">
                        <div className="pf-provider-left">
                          <div className="pf-provider-icon">
                            <GoogleIcon size={17} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className="pf-provider-name">Akun Google</div>
                            <div className="pf-provider-email">
                              {googleIdentity
                                ? googleIdentity.identity_data?.email || user?.email || 'Terkoneksi'
                                : 'Belum terhubung'}
                            </div>
                          </div>
                        </div>

                        {googleIdentity ? (
                          <div className="pf-provider-right">
                            <span className="pf-state-pill">Terhubung</span>
                            {hasEmailIdentity && (
                              <button
                                type="button"
                                className="pf-unlink-btn"
                                disabled={isUnlinkingGoogle}
                                title="Putuskan sambungan Google"
                                aria-label="Putuskan sambungan Google"
                                onClick={() =>
                                  setConfirmDialog({
                                    title: 'Putuskan Akun Google?',
                                    description:
                                      'Koneksi Google Sign-In akan dilepas dari akun ini. Anda tetap dapat masuk menggunakan email dan kata sandi seperti biasa.',
                                    confirmLabel: 'Putuskan',
                                    onConfirm: () => executeDisconnectGoogle(googleIdentity)
                                  })
                                }
                              >
                                <Unlink size={14} />
                              </button>
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="pf-connect-google-btn"
                            onClick={handleConnectGoogle}
                            disabled={isLinkingGoogle}
                          >
                            <GoogleIcon size={14} />
                            <span>{isLinkingGoogle ? 'Menghubungkan...' : 'Hubungkan'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="pf-helper-note">
                      <Info size={14} />
                      <span>
                        Menghubungkan Google memungkinkan Anda masuk dengan Google maupun email &amp; kata sandi ke akun yang sama.
                      </span>
                    </div>
                  </>
                )}
              </section>

              {!isGuestMode && (
                <section className="pf-card" aria-labelledby="pf-session-title">
                  <div className="pf-card-head">
                    <div className="pf-card-title-wrap">
                      <div className="pf-card-icon">
                        <Cloud size={17} />
                      </div>
                      <div>
                        <h3 id="pf-session-title" className="pf-card-title">Sinkronisasi Cloud</h3>
                        <p className="pf-card-subtitle">
                          {pendingSyncCount > 0
                            ? `${pendingSyncCount} perubahan lokal menunggu sync cloud`
                            : syncStatus.lastSynced
                            ? `Terakhir sinkron pukul ${syncStatus.lastSynced}`
                            : syncStatus.message || 'Sinkronisasi otomatis aktif'}
                        </p>
                      </div>
                    </div>
                    <span className={`sync-status-pill ${syncStatus.mode}`}>
                      {syncStatus.mode === 'pending' ? `${pendingSyncCount} Pending` : syncStatus.mode === 'online' ? 'Aktif' : 'Offline'}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="pf-sync-now-btn"
                    onClick={handleManualSync}
                    disabled={isManualSyncing}
                  >
                    <RefreshCw size={14} className={isManualSyncing ? 'spin' : ''} />
                    <span>{isManualSyncing ? 'Menyinkronkan...' : 'Sinkronkan'}</span>
                  </button>
                </section>
              )}

              {/* Zona Berbahaya Terpisah (di ATAS Keluar Akun) */}
              {!isGuestMode && user?.id && (
                <section className="pf-mobile-danger-card" aria-label="Zona Berbahaya">
                  <div className="pf-provider-name is-danger">Hapus Akun Cloud Permanen</div>
                  <p className="pf-setting-desc" style={{ margin: '4px 0 12px', lineHeight: 1.5 }}>
                    Menghapus akun, seluruh data cloud, foto profil, dan data lokal perangkat ini. Tindakan ini tidak dapat dibatalkan.
                  </p>
                  <button
                    type="button"
                    className="pf-danger-ghost-btn"
                    onClick={() => {
                      setDeleteError('');
                      setDeletePassword('');
                      setDeleteConfirmText('');
                      setIsDeleteCloudOpen(true);
                    }}
                  >
                    <Trash2 size={13} />
                    <span>Hapus Akun</span>
                  </button>
                </section>
              )}

              {/* Mobile Keluar Akun — Paling Bawah (Terpisah dari Zona Berbahaya) */}
              <section className="pf-mobile-exit-card" aria-label="Sesi Akun">
                <p className="pf-mobile-exit-note">
                  {isDemoMode
                    ? 'Mengakhiri simulasi data contoh dan kembali ke halaman masuk.'
                    : 'Sesi aktif di perangkat ini akan diakhiri. Data cloud Anda tetap tersimpan aman.'}
                </p>
                <button
                  type="button"
                  className="pf-neutral-action-btn is-full"
                  onClick={() =>
                    setConfirmDialog({
                      title: isDemoMode ? 'Keluar dari Mode Demo?' : 'Keluar dari Akun?',
                      description: isDemoMode
                        ? 'Anda akan keluar dari simulasi data contoh.'
                        : 'Sesi aktif di perangkat ini akan diakhiri. Data cloud Anda tetap tersimpan aman.',
                      confirmLabel: isDemoMode ? 'Keluar Demo' : 'Keluar',
                      onConfirm: () => {
                        setConfirmDialog(null);
                        logout();
                      }
                    })
                  }
                >
                  <LogOut size={14} />
                  <span>{isDemoMode ? 'Keluar Mode Demo' : 'Keluar Akun'}</span>
                </button>
              </section>
            </>
          )}

          {/* Legal & Brand Footer */}
          <div className="pf-legal-strip">
            <div className="pf-legal-links">
              <a href="/privacy.html" target="_blank" rel="noopener noreferrer">
                Kebijakan Privasi
              </a>
              <span style={{ color: '#CBD5E1' }}>&bull;</span>
              <a href="/terms.html" target="_blank" rel="noopener noreferrer">
                Ketentuan Layanan
              </a>
            </div>
            <div className="pf-legal-version">
              MyKuliahLife v1.0.0 &bull; Student Financial &amp; Academic OS
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Shared Delete Cloud Account Modal (Accessible on both Desktop & Mobile!) */}
      {isDeleteCloudOpen && (
        <div
          className="fn-dialog-overlay"
          onClick={() => !isDeletingCloud && setIsDeleteCloudOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Hapus Akun Cloud Permanen"
        >
          <form
            className="fn-dialog-shell"
            style={{ maxWidth: 420, padding: 20 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmDeleteCloudAccount}
            noValidate
          >
            <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: '#991B1B' }}>
              Hapus Akun Cloud Permanen?
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: 12.5, color: '#475569', lineHeight: 1.5 }}>
              Tindakan ini tidak dapat dibatalkan. Seluruh data keuangan, akademik, kesehatan, dan sesi di perangkat ini akan dihapus.
            </p>

            {isEmailPasswordUser ? (
              <div style={{ marginBottom: 10 }}>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                  Verifikasi Kata Sandi
                </label>
                <input
                  type="password"
                  className="fn-input"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Masukkan kata sandi akun Anda"
                  autoComplete="current-password"
                />
              </div>
            ) : (
              <p style={{ fontSize: 12, color: '#B45309', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: '8px 10px', marginBottom: 10 }}>
                Akun Google/OAuth memerlukan sesi login baru (maks. 10 menit terakhir). Jika ditolak, silakan keluar lalu masuk kembali terlebih dahulu.
              </p>
            )}

            <div style={{ marginBottom: 12 }}>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
                Ketik <strong>HAPUS</strong> untuk konfirmasi
              </label>
              <input
                type="text"
                className="fn-input"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="HAPUS"
              />
            </div>

            {deleteError && (
              <div role="alert" style={{ marginBottom: 12, fontSize: 12, color: '#B91C1C', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: '8px 10px' }}>
                {deleteError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="fn-outline-btn"
                disabled={isDeletingCloud}
                onClick={() => setIsDeleteCloudOpen(false)}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isDeletingCloud}
                style={{
                  padding: '9px 16px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#DC2626',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer'
                }}
              >
                {isDeletingCloud ? 'Menghapus...' : 'Hapus Permanen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. MODAL EDIT PROFIL TERPADU */}
      {isEditingProfile && (
        <div
          className="modal-overlay"
          onClick={() => setIsEditingProfile(false)}
          style={{ zIndex: 'var(--z-modal, 1100)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pf-edit-modal-title"
        >
          <div
            className="modal-bottom-sheet"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '460px', paddingBottom: 'calc(var(--safe-bottom) + 24px)' }}
          >
            <div className="sheet-handle-bar" />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="pf-card-icon">
                  <Edit2 size={16} />
                </div>
                <div>
                  <h3 id="pf-edit-modal-title" style={{ fontSize: '16px', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                    Edit Profil Mahasiswa
                  </h3>
                  <p style={{ fontSize: '11.5px', color: '#64748B', margin: '2px 0 0 0' }}>
                    Perbarui foto, biodata kampus, dan semester aktif
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                aria-label="Tutup modal edit profil"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '10px',
                  border: '1px solid #E2E8F0',
                  background: '#F8FAFC',
                  color: '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
              {/* Photo Management Row (Accessible touch targets, zero overlapping avatar buttons) */}
              <div className="pf-photo-edit-bar">
                <div className="pf-photo-edit-preview">
                  <img
                    src={safeAvatarUrl || '/logo.png'}
                    alt="Pratinjau Foto"
                    className="pf-photo-mini"
                  />
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0F172A' }}>Foto Profil</div>
                    <div style={{ fontSize: '11px', color: '#64748B' }}>JPG, PNG, WebP (maks. 5 MB)</div>
                  </div>
                </div>
                <div className="pf-photo-edit-btns">
                  <button
                    type="button"
                    className="pf-ghost-btn"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploadingPhoto}
                  >
                    <Camera size={12} />
                    <span>Ganti</span>
                  </button>
                  {safeAvatarUrl && (
                    <button
                      type="button"
                      className="pf-mini-danger-btn"
                      onClick={() =>
                        setConfirmDialog({
                          title: 'Hapus Foto Profil?',
                          description: 'Foto profil Anda akan dihapus dari perangkat ini dan penyimpanan cloud.',
                          confirmLabel: 'Hapus Foto',
                          onConfirm: executeRemovePhoto
                        })
                      }
                    >
                      <Trash2 size={12} />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="input-group">
                <label htmlFor="pf-input-fullname" className="input-label">Nama Lengkap</label>
                <input
                  id="pf-input-fullname"
                  type="text"
                  className="input-field"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Farhan Baihaqi"
                  required
                />
              </div>

              <div className="input-group">
                <label htmlFor="pf-input-university" className="input-label">Kampus / Universitas</label>
                <input
                  id="pf-input-university"
                  type="text"
                  className="input-field"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="Contoh: Universitas Negeri Semarang"
                  required
                />
              </div>

              <div className="input-group">
                <label htmlFor="pf-input-major" className="input-label">Program Studi / Jurusan</label>
                <input
                  id="pf-input-major"
                  type="text"
                  className="input-field"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="Contoh: Teknik Informatika"
                  required
                />
              </div>

              <div className="pf-modal-two-col">
                <div className="input-group">
                  <label htmlFor="pf-input-semester" className="input-label">Semester Aktif</label>
                  <select
                    id="pf-input-semester"
                    className="input-field"
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(Number(e.target.value))}
                    style={{ fontWeight: 700, color: '#1E40AF', backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((s) => (
                      <option key={s} value={s}>
                        Semester {s} {s === activeSemester ? '(Aktif)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="input-group">
                  <label htmlFor="pf-input-gpa" className="input-label">Target IPK</label>
                  <input
                    id="pf-input-gpa"
                    type="number"
                    step="0.01"
                    min="0"
                    max="4.00"
                    className="input-field"
                    value={targetGpa}
                    onChange={(e) => setTargetGpa(e.target.value)}
                    placeholder="3.80"
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setIsEditingProfile(false)}
                  style={{ flex: 1, padding: '12px' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ flex: 2, padding: '12px' }}
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. IN-APP CONFIRMATION DIALOG (Replaces native window.confirm) */}
      {confirmDialog && (
        <div className="modal-overlay" onClick={() => setConfirmDialog(null)} style={{ zIndex: 'var(--z-confirm, 1400)' }}>
          <div
            className="pf-confirm-card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="pf-confirm-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pf-confirm-icon">
              <AlertCircle size={22} />
            </div>
            <h3 id="pf-confirm-title" className="pf-confirm-title">
              {confirmDialog.title}
            </h3>
            <p className="pf-confirm-desc">{confirmDialog.description}</p>
            <div className="pf-confirm-actions">
              <button
                type="button"
                className="pf-confirm-cancel"
                onClick={() => setConfirmDialog(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="pf-confirm-danger"
                onClick={confirmDialog.onConfirm}
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileSyncView;
