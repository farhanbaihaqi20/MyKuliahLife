import React from 'react';
import {
  CloudUpload,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  LogOut,
  ShieldAlert
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const GuestMigrationModal = () => {
  const {
    migrationState,
    handleExistingAccountReject,
    handleProceedExistingCloudAccount,
    retryGuestMigration,
    dismissMigrationModal
  } = useApp();

  if (!migrationState || migrationState.status === 'idle') return null;

  const { status, progressLabel, counts, errors, existingEmail } = migrationState;

  const summaryItems = [];
  if (counts) {
    if (counts.accounts > 0) summaryItems.push(`${counts.accounts} dompet`);
    if (counts.transactions > 0) summaryItems.push(`${counts.transactions} transaksi`);
    if (counts.courses > 0) summaryItems.push(`${counts.courses} mata kuliah`);
    if (counts.assignments > 0) summaryItems.push(`${counts.assignments} tugas`);
    if (counts.courseNotes > 0) summaryItems.push(`${counts.courseNotes} catatan`);
    if (counts.attendance > 0) summaryItems.push(`${counts.attendance} presensi`);
    if (counts.bills > 0) summaryItems.push(`${counts.bills} tagihan`);
    if (counts.savingsTargets > 0) summaryItems.push(`${counts.savingsTargets} target`);
    if (counts.debts > 0) summaryItems.push(`${counts.debts} utang/piutang`);
    if (counts.fuelLogs > 0) summaryItems.push(`${counts.fuelLogs} log BBM`);
    if (counts.maintenanceLogs > 0) summaryItems.push(`${counts.maintenanceLogs} log servis`);
    if (counts.medications > 0) summaryItems.push(`${counts.medications} obat`);
    if (counts.doctorVisits > 0) summaryItems.push(`${counts.doctorVisits} kunjungan`);
  }

  return (
    <div
      className="mkl-link-backdrop is-blocking"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mkl-mig-title"
    >
      <div className="mkl-link-dialog is-compact">
        {status === 'migrating' && (
          <div className="mkl-mig-content">
            <div className="mkl-mig-badge is-blue">
              <CloudUpload size={22} />
            </div>
            <h2 id="mkl-mig-title" className="mkl-mig-title">Memindahkan Data ke Cloud</h2>
            <p className="mkl-mig-desc">
              {progressLabel || 'Sedang memindahkan catatan lokal kamu ke akun baru...'}
            </p>
            <div className="mkl-mig-progress">
              <div className="mkl-mig-progress-bar" />
            </div>
            <p className="mkl-mig-hint">Mohon jangan tutup tab ini sampai proses selesai.</p>
          </div>
        )}

        {status === 'account_exists' && (
          <div className="mkl-mig-content">
            <div className="mkl-mig-badge is-amber">
              <ShieldAlert size={22} />
            </div>
            <h2 id="mkl-mig-title" className="mkl-mig-title">Akun Sudah Terdaftar</h2>
            <p className="mkl-mig-desc">
              {existingEmail ? (
                <>
                  Akun <strong>{existingEmail}</strong> sudah memiliki data di cloud. Penautan Akun Lokal hanya bisa dilakukan ke akun baru agar tidak terjadi bentrok data.
                </>
              ) : (
                'Akun ini sudah memiliki data di cloud. Penautan Akun Lokal hanya bisa dilakukan ke akun baru agar tidak terjadi bentrok data.'
              )}
            </p>

            <div className="mkl-mig-actions">
              <button
                type="button"
                className="mkl-link-primary-btn"
                onClick={handleExistingAccountReject}
              >
                <LogOut size={15} />
                <span>Pilih Akun Lain (Data Lokal Aman)</span>
              </button>
              <button
                type="button"
                className="mkl-mig-secondary-btn"
                onClick={handleProceedExistingCloudAccount}
              >
                <span>Masuk ke Akun Cloud Ini Saja</span>
              </button>
            </div>
            <p className="mkl-mig-hint">
              Data lokal kamu di browser tidak dihapus dan tetap aman sampai berhasil ditautkan ke akun baru.
            </p>
          </div>
        )}

        {status === 'error' && (
          <div className="mkl-mig-content">
            <div className="mkl-mig-badge is-red">
              <AlertTriangle size={22} />
            </div>
            <h2 id="mkl-mig-title" className="mkl-mig-title">Pemindahan Belum Selesai</h2>
            <p className="mkl-mig-desc">
              Sebagian data belum berhasil tersimpan ke cloud. Data lokal di browser masih utuh dan aman untuk dicoba kembali.
            </p>

            {Array.isArray(errors) && errors.length > 0 && (
              <div className="mkl-mig-error-list">
                {errors.slice(0, 4).map((err, i) => (
                  <div key={`${err.table}-${i}`} className="mkl-mig-error-item">
                    <strong>{err.table}:</strong> {err.message}
                  </div>
                ))}
              </div>
            )}

            <div className="mkl-mig-actions">
              <button
                type="button"
                className="mkl-link-primary-btn"
                onClick={retryGuestMigration}
              >
                <RefreshCw size={15} />
                <span>Coba Pindahkan Lagi</span>
              </button>
              <button
                type="button"
                className="mkl-mig-secondary-btn"
                onClick={handleExistingAccountReject}
              >
                <span>Kembali ke Akun Lokal</span>
              </button>
            </div>
          </div>
        )}

        {status === 'success' && (
          <div className="mkl-mig-content">
            <div className="mkl-mig-badge is-green">
              <CheckCircle2 size={22} />
            </div>
            <h2 id="mkl-mig-title" className="mkl-mig-title">Berhasil Terhubung ke Cloud</h2>
            <p className="mkl-mig-desc">
              Seluruh catatan lokal sudah dipindahkan ke akun <strong>{existingEmail || 'cloud kamu'}</strong> dan siap disinkronkan di semua perangkat.
            </p>

            {summaryItems.length > 0 && (
              <div className="mkl-link-pills is-centered">
                {summaryItems.map((item) => (
                  <span key={item} className="mkl-link-pill">
                    {item}
                  </span>
                ))}
              </div>
            )}

            <div className="mkl-mig-actions">
              <button
                type="button"
                className="mkl-link-primary-btn"
                onClick={dismissMigrationModal}
              >
                <span>Mulai di Cloud</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GuestMigrationModal;
