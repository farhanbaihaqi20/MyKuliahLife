import React, { useMemo } from 'react';
import {
  ShieldCheck,
  Sparkles,
  Calendar,
  Wallet,
  GraduationCap,
  HeartPulse,
  CheckCircle2,
  Star
} from 'lucide-react';
import mascotSafe from '../../assets/mascot/mascot-safe.png';
import { DEFAULT_BUDGET_CATEGORIES } from '../../constants/initialData';
import { getFinancialCycle } from '../../utils/dateCycle';
import { getAccountTypeIcon } from '../../utils/accountBrand';

const STAGE_BADGES = {
  0: 'Ekosistem Student OS',
  1: 'Live Preview · KTM Digital',
  2: 'Live Preview · Simulator Budget',
  3: 'Live Preview · Dompet & Saldo',
  4: 'Workspace Siap Digunakan'
};

export const OnboardingLiveStage = ({
  step,
  fullName,
  university,
  major,
  semester,
  targetGpa,
  primaryFocus,
  startDayOfMonth,
  budgetNum,
  accounts = []
}) => {
  const cycle = useMemo(
    () => getFinancialCycle(Number(startDayOfMonth) || 1, new Date()),
    [startDayOfMonth]
  );

  const estimatedDaily = Math.round((Number(budgetNum) || 1500000) / Math.max(1, cycle.totalDays || 30));
  const totalBalance = useMemo(
    () => accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0),
    [accounts]
  );

  const displayName = fullName.trim() || 'Nama Mahasiswa';
  const displayUniv = university.trim() || 'Kampus / Universitas';
  const displayMajor = major.trim() || 'Program Studi';

  return (
    <aside className="ob-stage-pane" aria-label="Pratinjau langsung profil dan ruang kerja">
      <div className="ob-stage-orb-1" />
      <div className="ob-stage-orb-2" />

      {/* Top Live Indicator */}
      <div className="ob-stage-top">
        <div className="ob-stage-live-badge">
          <span className="ob-live-dot" />
          <span>{STAGE_BADGES[step] || 'Live Preview'}</span>
        </div>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.75)' }}>
          MyKuliahLife OS
        </span>
      </div>

      {/* Dynamic Center Preview Stage */}
      <div key={step} className="ob-stage-center">
        {/* STEP 0: ECOSYSTEM WELCOME SHOWCASE */}
        {step === 0 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
              <img
                src={mascotSafe}
                alt="Maskot MyKuliahLife"
                style={{ width: 78, height: 78, objectFit: 'contain', filter: 'drop-shadow(0 12px 24px rgba(7,20,62,0.3))' }}
              />
              <div>
                <div className="ob-stage-caption" style={{ marginBottom: 4 }}>Semua dalam 1 OS Mahasiswa</div>
                <div style={{ fontFamily: 'var(--ob-font-display)', fontSize: 22, fontWeight: 800, lineHeight: 1.2 }}>
                  Lebih rapi, tenang, dan terarah sejak hari pertama.
                </div>
              </div>
            </div>

            <div className="ob-stage-pillars">
              <div className={`ob-stage-pillar ${primaryFocus === 'finance' || primaryFocus === 'all' ? 'is-highlighted' : ''}`}>
                <Wallet size={20} style={{ flexShrink: 0, marginTop: 2, color: '#93C5FD' }} />
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800 }}>Keuangan & Budget Otomatis</div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2, lineHeight: 1.4 }}>
                    Multi-dompet, batas jajan harian dinamis, tagihan rutin, target nabung & laporan grafik.
                  </div>
                </div>
              </div>

              <div className={`ob-stage-pillar ${primaryFocus === 'academic' || primaryFocus === 'all' ? 'is-highlighted' : ''}`}>
                <GraduationCap size={20} style={{ flexShrink: 0, marginTop: 2, color: '#FDE68A' }} />
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800 }}>Akademik, Presensi & Simulator IPK</div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2, lineHeight: 1.4 }}>
                    Jadwal kuliah, deadline tugas, kontrol presensi 16 pertemuan, catatan & rekap IPS/IPK.
                  </div>
                </div>
              </div>

              <div className={`ob-stage-pillar ${primaryFocus === 'sehatku' || primaryFocus === 'all' ? 'is-highlighted' : ''}`}>
                <HeartPulse size={20} style={{ flexShrink: 0, marginTop: 2, color: '#5EEAD4' }} />
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800 }}>SehatKu Standalone & Utilitas Harian</div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2, lineHeight: 1.4 }}>
                    App wellness hidrasi, tidur REM, mood, jeda napas, obat, plus BBM motor & utang piutang.
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 1: LIVE 3D-SHEEN KTM DIGITAL */}
        {step === 1 && (
          <div>
            <div className="ob-stage-caption">Kartu Mahasiswa Digitalmu (Real-Time)</div>
            <div className="ob-ktm-card">
              <div className="ob-ktm-top">
                <span className="ob-ktm-chip">KTM DIGITAL</span>
                <span className="ob-ktm-univ">{displayUniv}</span>
              </div>

              <div className="ob-ktm-mid">
                <div className="ob-ktm-avatar">
                  <img src="/logo.png" alt="MyKuliahLife" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="ob-ktm-name">{displayName}</div>
                  <div className="ob-ktm-major">{displayMajor}</div>
                </div>
              </div>

              <div className="ob-ktm-bottom">
                <span>🎓 Semester {semester} Aktif</span>
                <span className="ob-num" style={{ padding: '3px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.18)' }}>
                  Target IPK {Number(targetGpa || 3.8).toFixed(2)}
                </span>
              </div>
            </div>

            <p style={{ margin: '14px 4px 0', fontSize: 12.5, color: 'rgba(255,255,255,0.8)', lineHeight: 1.5 }}>
              Identitas ini otomatis menyapa di beranda dan menyiapkan ruang semester <strong>Semester {semester}</strong> untuk jadwal, tugas, dan presensi.
            </p>
          </div>
        )}

        {/* STEP 2: LIVE DAILY BUDGET & 6-CATEGORY ALLOCATION */}
        {step === 2 && (
          <div>
            <div className="ob-stage-caption">Simulasi Siklus & Alokasi Otomatis</div>
            <div className="ob-glass-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'rgba(255,255,255,0.86)' }}>
                  <Calendar size={14} /> {cycle.label}
                </span>
                <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: 'rgba(52,211,153,0.22)', color: '#A7F3D0' }}>
                  {cycle.totalDays} hari
                </span>
              </div>

              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'rgba(255,255,255,0.75)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Batas Saku Harian Aman
              </div>
              <div className="ob-num" style={{ fontSize: 32, fontWeight: 800, marginTop: 2, marginBottom: 16 }}>
                Rp {estimatedDaily.toLocaleString('id-ID')}
                <span style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.75)' }}> / hari</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {DEFAULT_BUDGET_CATEGORIES.map((cat) => {
                  const catNominal = Math.round(((Number(budgetNum) || 1500000) * cat.percentage) / 100);
                  return (
                    <div key={cat.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, marginBottom: 4 }}>
                        <span>{cat.icon} {cat.name}</span>
                        <span className="ob-num">Rp {catNominal.toLocaleString('id-ID')} ({cat.percentage}%)</span>
                      </div>
                      <div style={{ height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.16)', overflow: 'hidden' }}>
                        <div style={{ width: `${cat.percentage * 2.2}%`, maxWidth: '100%', height: '100%', borderRadius: 999, background: '#93C5FD' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: LIVE MULTI-WALLET STACK */}
        {step === 3 && (
          <div>
            <div className="ob-stage-caption">Ringkasan Dompet Aktifmu</div>
            <div className="ob-glass-card">
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'rgba(255,255,255,0.76)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Estimasi Total Saldo Awal
              </div>
              <div className="ob-num" style={{ fontSize: 32, fontWeight: 800, margin: '4px 0 16px' }}>
                Rp {totalBalance.toLocaleString('id-ID')}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {accounts.slice(0, 5).map((acc) => (
                  <div
                    key={acc.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 14,
                      background: acc.isPrimary ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.1)',
                      border: '1px solid rgba(255,255,255,0.18)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                      <div style={{ width: 30, height: 30, borderRadius: 9, background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <img src={getAccountTypeIcon(acc.type)} alt="" style={{ width: 20, height: 20, objectFit: 'contain' }} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span>{acc.name}</span>
                          {acc.isPrimary && <Star size={11} fill="#FDE047" color="#FDE047" />}
                        </div>
                        <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.72)', textTransform: 'capitalize' }}>{acc.type}</div>
                      </div>
                    </div>
                    <span className="ob-num" style={{ fontSize: 13.5, fontWeight: 800, flexShrink: 0 }}>
                      Rp {(Number(acc.balance) || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
                {accounts.length > 5 && (
                  <div style={{ fontSize: 11.5, textAlign: 'center', color: 'rgba(255,255,255,0.8)', fontWeight: 700 }}>
                    + {accounts.length - 5} dompet lainnya
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: WORKSPACE READY CELEBRATION */}
        {step === 4 && (
          <div>
            <div className="ob-stage-caption">Ruang Kerja Personalmu Siap!</div>
            <div className="ob-ktm-card" style={{ marginBottom: 14 }}>
              <div className="ob-ktm-top">
                <span className="ob-ktm-chip">AKTIF · MEMBER OS</span>
                <span className="ob-ktm-univ">{displayUniv}</span>
              </div>
              <div className="ob-ktm-mid" style={{ marginBottom: 14 }}>
                <div className="ob-ktm-avatar">
                  <img src="/logo.png" alt="MyKuliahLife" />
                </div>
                <div>
                  <div className="ob-ktm-name">{displayName}</div>
                  <div className="ob-ktm-major">{displayMajor} · Sem {semester}</div>
                </div>
              </div>
              <div className="ob-ktm-bottom">
                <span className="ob-num">Saldo Rp {totalBalance.toLocaleString('id-ID')}</span>
                <span className="ob-num">Target IPK {Number(targetGpa || 3.8).toFixed(2)}</span>
              </div>
            </div>

            <div className="ob-glass-card" style={{ padding: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={14} color="#FDE047" /> Modul yang Langsung Aktif Untukmu:
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12, fontWeight: 700 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={14} color="#34D399" /> Dompet & Budget</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={14} color="#34D399" /> Jadwal & Tugas</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={14} color="#34D399" /> Presensi & IPK</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}><CheckCircle2 size={14} color="#5EEAD4" /> SehatKu App</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Trust Footer */}
      <div className="ob-stage-footer">
        <ShieldCheck size={15} />
        <span>Semua pengaturan dapat diubah kapan saja di menu Profil & Keuangan.</span>
      </div>
    </aside>
  );
};

/* Compact Mobile Live Preview Banner (Shown only < 1024px) */
export const OnboardingMobileMiniPreview = ({
  step,
  fullName,
  university,
  semester,
  targetGpa,
  startDayOfMonth,
  budgetNum,
  accounts = []
}) => {
  const cycle = useMemo(
    () => getFinancialCycle(Number(startDayOfMonth) || 1, new Date()),
    [startDayOfMonth]
  );
  const estimatedDaily = Math.round((Number(budgetNum) || 1500000) / Math.max(1, cycle.totalDays || 30));
  const totalBalance = accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0);

  if (step === 0 || step === 4) return null;

  return (
    <div className="ob-mobile-live-preview">
      <div className="ob-mobile-preview-banner">
        {step === 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.8, letterSpacing: '0.07em', textTransform: 'uppercase' }}>
                KTM Digital · Sem {semester}
              </div>
              <div className="ob-num" style={{ fontSize: 16, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {fullName.trim() || 'Nama Mahasiswa'}
              </div>
              <div style={{ fontSize: 11.5, opacity: 0.85, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {university.trim() || 'Kampus / Universitas'}
              </div>
            </div>
            <span className="ob-num" style={{ fontSize: 12, fontWeight: 800, padding: '4px 9px', borderRadius: 999, background: 'rgba(255,255,255,0.2)', flexShrink: 0 }}>
              IPK {Number(targetGpa || 3.8).toFixed(2)}
            </span>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.8, textTransform: 'uppercase' }}>Saku Harian Aman</div>
              <div className="ob-num" style={{ fontSize: 20, fontWeight: 800 }}>
                Rp {estimatedDaily.toLocaleString('id-ID')}<span style={{ fontSize: 11.5, fontWeight: 600 }}> / hari</span>
              </div>
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, padding: '4px 9px', borderRadius: 999, background: 'rgba(255,255,255,0.18)' }}>
              {cycle.label}
            </span>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.8, textTransform: 'uppercase' }}>Total Saldo Awal</div>
              <div className="ob-num" style={{ fontSize: 20, fontWeight: 800 }}>
                Rp {totalBalance.toLocaleString('id-ID')}
              </div>
            </div>
            <span style={{ fontSize: 11.5, fontWeight: 700, padding: '4px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.18)' }}>
              {accounts.length} Dompet
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default OnboardingLiveStage;
