import React, { useState } from 'react';
import {
  Wallet,
  GraduationCap,
  HeartPulse,
  CheckCircle2,
  Cloud,
  Calendar,
  TrendingUp,
  Clock,
  Droplets,
  Moon,
  Lock,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  MapPin
} from 'lucide-react';

const PREVIEW_TABS = [
  { id: 'finance', label: 'Keuangan', icon: Wallet },
  { id: 'academic', label: 'Akademik', icon: GraduationCap },
  { id: 'wellness', label: 'SehatKu', icon: HeartPulse }
];

const MINI_CASHFLOW_BARS = [
  { month: 'Jul', inc: 68, exp: 44 },
  { month: 'Agu', inc: 74, exp: 52 },
  { month: 'Sep', inc: 62, exp: 48 },
  { month: 'Okt', inc: 84, exp: 58 },
  { month: 'Nov', inc: 72, exp: 49 },
  { month: 'Des', inc: 88, exp: 61 }
];

const ATTENDANCE_DOTS = [
  'present', 'present', 'present', 'present',
  'present', 'present', 'sick', 'present',
  'present', 'present', 'present', 'present',
  'permission', 'present', 'empty', 'empty'
];

export const DesktopAuthShowcase = ({ variant = 'auth' }) => {
  const [activePreview, setActivePreview] = useState('finance');

  if (variant === 'reset') {
    return (
      <section className="dauth-showcase" aria-hidden="true">
        <div className="dauth-showcase-inner">
          <div className="dauth-eyebrow">
            <ShieldCheck size={13} />
            <span>MYKULIAHLIFE · PEMULIHAN AKSES</span>
          </div>

          <h2 className="dauth-display-title">
            Satu langkah singkat untuk mengamankan kembali akunmu.
          </h2>
          <p className="dauth-display-desc">
            Seluruh dompet, histori transaksi, jadwal kuliah, presensi 16 pertemuan, dan rekap IPK tetap tersimpan utuh di perangkat dan cloud.
          </p>

          <div className="dauth-recovery-board">
            <div className="dauth-window-bar">
              <div className="dauth-win-title">
                <Lock size={12} />
                <span>mykuliahlife.web.id / reset-password</span>
              </div>
              <span className="dauth-win-status is-verified">
                <span className="dauth-status-dot" />
                Tautan Valid
              </span>
            </div>

            <div className="dauth-recovery-steps">
              <div className="dauth-recovery-step is-done">
                <div className="dauth-step-marker">
                  <CheckCircle2 size={15} />
                </div>
                <div className="dauth-step-copy">
                  <strong>1. Tautan pemulihan terverifikasi</strong>
                  <span>Sesi sementara sekali pakai telah diaktifkan secara aman.</span>
                </div>
              </div>

              <div className="dauth-recovery-step is-current">
                <div className="dauth-step-marker">
                  <Lock size={14} />
                </div>
                <div className="dauth-step-copy">
                  <strong>2. Tetapkan kata sandi baru</strong>
                  <span>Minimal 8 karakter dengan kombinasi huruf dan angka.</span>
                </div>
              </div>

              <div className="dauth-recovery-step">
                <div className="dauth-step-marker">
                  <RefreshCw size={14} />
                </div>
                <div className="dauth-step-copy">
                  <strong>3. Lanjutkan ke workspace desktop</strong>
                  <span>Sinkronisasi cloud berjalan otomatis ke seluruh perangkat.</span>
                </div>
              </div>
            </div>

            <div className="dauth-recovery-meta-strip">
              <div className="dauth-meta-cell">
                <span className="dauth-meta-label">Keuangan</span>
                <strong>Utuh &amp; Terenkripsi</strong>
              </div>
              <div className="dauth-meta-cell">
                <span className="dauth-meta-label">Akademik</span>
                <strong>Jadwal &amp; IPK Aman</strong>
              </div>
              <div className="dauth-meta-cell">
                <span className="dauth-meta-label">Tautan Reset</span>
                <strong>Hangus Otomatis</strong>
              </div>
            </div>
          </div>

          <div className="dauth-showcase-footnote">
            <span>Autentikasi berbasis PKCE &amp; Supabase Row-Level Security</span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="dauth-showcase" aria-label="Pratinjau Workspace Desktop MyKuliahLife">
      <div className="dauth-showcase-inner">
        <div className="dauth-eyebrow">
          <span>MYKULIAHLIFE · DESKTOP WORKSPACE</span>
        </div>

        <h2 className="dauth-display-title">
          Ruang kerja terpadu untuk ritme kuliah dan keuanganmu.
        </h2>
        <p className="dauth-display-desc">
          Pantau multi-dompet, siklus budget bulanan, presensi 16 pertemuan, IPK, hingga utilitas harian dalam satu tampilan layar lebar yang bersih dan terstruktur.
        </p>

        {/* Interactive Minimal Product Preview Window (Native Windows Clean Chrome) */}
        <div className="dauth-preview-frame">
          <div className="dauth-window-bar">
            <div className="dauth-win-title">
              <img src="/logo.png" alt="" className="dauth-win-logo" />
              <span className="dauth-win-url">mykuliahlife.web.id</span>
            </div>
            <div className="dauth-win-right">
              <span className="dauth-win-status">
                <Cloud size={11} />
                <span>Cloud Sync</span>
              </span>
            </div>
          </div>

          <div className="dauth-preview-body">
            {/* Mini Sidebar Skeleton */}
            <div className="dauth-mini-nav" aria-hidden="true">
              <button
                type="button"
                className={`dauth-mini-nav-item ${activePreview === 'finance' ? 'is-active' : ''}`}
                onClick={() => setActivePreview('finance')}
                tabIndex={-1}
              >
                <Wallet size={13} />
                <span>Keuangan</span>
              </button>
              <button
                type="button"
                className={`dauth-mini-nav-item ${activePreview === 'academic' ? 'is-active' : ''}`}
                onClick={() => setActivePreview('academic')}
                tabIndex={-1}
              >
                <GraduationCap size={13} />
                <span>Akademik</span>
              </button>
              <button
                type="button"
                className={`dauth-mini-nav-item ${activePreview === 'wellness' ? 'is-active' : ''}`}
                onClick={() => setActivePreview('wellness')}
                tabIndex={-1}
              >
                <HeartPulse size={13} />
                <span>SehatKu</span>
              </button>
              <div className="dauth-mini-nav-spacer" />
              <div className="dauth-mini-nav-meta">
                <span>Smt 3</span>
                <span>22 SKS</span>
              </div>
            </div>

            {/* Active Workspace Preview Pane */}
            <div className="dauth-mini-canvas" key={activePreview}>
              {activePreview === 'finance' && (
                <div className="dauth-stage-pane">
                  <div className="dauth-stage-kpi-row">
                    <div className="dauth-stage-kpi is-cobalt">
                      <span className="dauth-stage-kpi-lbl">Total Saldo Akumulatif</span>
                      <strong className="dauth-stage-kpi-val">Rp 2.169.088</strong>
                      <span className="dauth-stage-kpi-sub">5 dompet aktif · Siklus Des</span>
                    </div>
                    <div className="dauth-stage-kpi">
                      <span className="dauth-stage-kpi-lbl">Sisa Budget Siklus</span>
                      <strong className="dauth-stage-kpi-val">Rp 326.200</strong>
                      <div className="dauth-stage-bar">
                        <div className="dauth-stage-bar-fill" style={{ width: '73%' }} />
                      </div>
                      <span className="dauth-stage-kpi-sub">73% terpakai · Terkendali</span>
                    </div>
                  </div>

                  <div className="dauth-stage-chart-card">
                    <div className="dauth-stage-card-head">
                      <span>Arus Kas 6 Bulan</span>
                      <span className="dauth-stage-trend">
                        <TrendingUp size={11} />
                        +18,4%
                      </span>
                    </div>
                    <div className="dauth-mini-bars">
                      {MINI_CASHFLOW_BARS.map((b) => (
                        <div className="dauth-mini-bar-col" key={b.month}>
                          <div className="dauth-mini-bar-pair">
                            <span
                              className="dauth-mini-bar is-inc"
                              style={{ height: `${b.inc}%` }}
                            />
                            <span
                              className="dauth-mini-bar is-exp"
                              style={{ height: `${b.exp}%` }}
                            />
                          </div>
                          <span className="dauth-mini-bar-lbl">{b.month}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="dauth-stage-row-list">
                    <div className="dauth-stage-tx-row">
                      <span>Kantin Teknik</span>
                      <span className="dauth-stage-tx-tag">Makanan</span>
                      <strong className="is-exp">-Rp 22.000</strong>
                    </div>
                    <div className="dauth-stage-tx-row">
                      <span>Kiriman Bulanan</span>
                      <span className="dauth-stage-tx-tag">Transfer</span>
                      <strong className="is-inc">+Rp 1.200.000</strong>
                    </div>
                  </div>
                </div>
              )}

              {activePreview === 'academic' && (
                <div className="dauth-stage-pane">
                  <div className="dauth-stage-kpi-row">
                    <div className="dauth-stage-kpi is-cobalt">
                      <span className="dauth-stage-kpi-lbl">Indeks Prestasi Kumulatif</span>
                      <strong className="dauth-stage-kpi-val">3.71 / 4.00</strong>
                      <span className="dauth-stage-kpi-sub">Cum Laude · 50 total SKS</span>
                    </div>
                    <div className="dauth-stage-kpi">
                      <span className="dauth-stage-kpi-lbl">Presensi Semester</span>
                      <strong className="dauth-stage-kpi-val">92,8%</strong>
                      <div className="dauth-att-grid">
                        {ATTENDANCE_DOTS.map((s, i) => (
                          <span key={i} className={`dauth-att-dot is-${s}`} />
                        ))}
                      </div>
                      <span className="dauth-stage-kpi-sub">12 hadir · Aman syarat UAS</span>
                    </div>
                  </div>

                  <div className="dauth-stage-chart-card">
                    <div className="dauth-stage-card-head">
                      <span>Jadwal Kuliah Hari Ini</span>
                      <span className="dauth-stage-mono">Kamis</span>
                    </div>
                    <div className="dauth-stage-class-list">
                      <div className="dauth-stage-class-row is-active">
                        <span className="dauth-class-time">08:00</span>
                        <div className="dauth-class-info">
                          <strong>Struktur Data &amp; Algoritma</strong>
                          <span><MapPin size={10} /> R. D1-304 · 3 SKS</span>
                        </div>
                        <span className="dauth-class-pill is-live">Berjalan</span>
                      </div>
                      <div className="dauth-stage-class-row">
                        <span className="dauth-class-time">13:30</span>
                        <div className="dauth-class-info">
                          <strong>Basis Data Lanjut</strong>
                          <span><MapPin size={10} /> Lab Sistem · 3 SKS</span>
                        </div>
                        <span className="dauth-class-pill">Nanti</span>
                      </div>
                    </div>
                  </div>

                  <div className="dauth-stage-row-list">
                    <div className="dauth-stage-tx-row">
                      <span><Clock size={11} /> Laporan Praktikum #6</span>
                      <span className="dauth-stage-tx-tag">Besok</span>
                      <strong className="is-warn">Prioritas</strong>
                    </div>
                  </div>
                </div>
              )}

              {activePreview === 'wellness' && (
                <div className="dauth-stage-pane">
                  <div className="dauth-stage-kpi-row">
                    <div className="dauth-stage-kpi is-teal">
                      <span className="dauth-stage-kpi-lbl">Skor Vitalitas Hari Ini</span>
                      <strong className="dauth-stage-kpi-val">84 / 100</strong>
                      <span className="dauth-stage-kpi-sub">Ritme istirahat terjaga baik</span>
                    </div>
                    <div className="dauth-stage-kpi">
                      <span className="dauth-stage-kpi-lbl">Hidrasi Harian</span>
                      <strong className="dauth-stage-kpi-val">1.500 ml</strong>
                      <div className="dauth-stage-bar">
                        <div className="dauth-stage-bar-fill is-teal" style={{ width: '75%' }} />
                      </div>
                      <span className="dauth-stage-kpi-sub">Target 2.000 ml</span>
                    </div>
                  </div>

                  <div className="dauth-stage-chart-card">
                    <div className="dauth-stage-card-head">
                      <span>Rutinitas &amp; Pemulihan</span>
                      <span className="dauth-stage-mono">SehatKu</span>
                    </div>
                    <div className="dauth-stage-row-list is-spacious">
                      <div className="dauth-stage-wellness-row">
                        <Droplets size={13} className="is-cyan" />
                        <span>Minum air setelah kuliah pagi</span>
                        <span className="dauth-class-pill is-live">Selesai</span>
                      </div>
                      <div className="dauth-stage-wellness-row">
                        <Moon size={13} className="is-indigo" />
                        <span>Target tidur siklus REM</span>
                        <span className="dauth-stage-mono">23:00</span>
                      </div>
                      <div className="dauth-stage-wellness-row">
                        <Calendar size={13} className="is-slate" />
                        <span>Vitamin harian · Pagi</span>
                        <span className="dauth-class-pill is-live">Tercatat</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Interactive Stage Switcher */}
        <div className="dauth-preview-switcher" role="tablist" aria-label="Pilih modul pratinjau">
          {PREVIEW_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activePreview === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`dauth-switch-btn ${isActive ? 'is-active' : ''}`}
                onClick={() => setActivePreview(tab.id)}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="dauth-showcase-footnote">
          <span>Gratis untuk mahasiswa · Mendukung Cloud Sync dan Mode Lokal offline</span>
          <ArrowRight size={12} />
        </div>
      </div>
    </section>
  );
};

export default DesktopAuthShowcase;
