import React, { useState, useMemo } from 'react';
import {
  Pill,
  Stethoscope,
  Thermometer,
  Plus,
  CheckCircle2,
  SkipForward,
  RotateCcw,
  ChevronRight,
  CalendarClock,
  PackagePlus,
  Trash2,
  AlertCircle
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getLocalDateString, maskMoney } from '../../utils/formatters';

const FORM_EMOJI = {
  tablet: '💊',
  kapsul: '💊',
  sirup: '🧴',
  salep: '🩹',
  injeksi: '💉',
  lainnya: '🩺'
};

const SYMPTOM_PRESETS = [
  'Sakit Kepala',
  'Maag / GERD',
  'Demam',
  'Flu & Batuk',
  'Pegal / Lelah',
  'Mata Lelah',
  'Insomnia',
  'Mual / Pusing',
  'Nyeri Haid'
];

const SEVERITY_LABELS = {
  1: { label: 'Ringan', color: '#059669', bg: '#ECFDF5' },
  2: { label: 'Sedang', color: '#D97706', bg: '#FEF3C7' },
  3: { label: 'Berat', color: '#E11D48', bg: '#FFF1F2' }
};

const getTimePeriod = (hhmm) => {
  const hour = parseInt(String(hhmm || '08:00').split(':')[0], 10) || 0;
  if (hour < 11) return 'Pagi';
  if (hour < 15) return 'Siang';
  if (hour < 18) return 'Sore';
  return 'Malam';
};

const formatDateShort = (dateStr) => {
  if (!dateStr) return '-';
  try {
    return new Date(dateStr).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
};

export const SehatKuMedicalView = ({
  onOpenMedForm,
  onOpenVisitForm,
  onSelectMedDetail,
  onSelectVisitDetail,
  onShowToast
}) => {
  const {
    medications = [],
    activeMedications = [],
    todayDoseSchedule = [],
    doctorVisits = [],
    symptomLogs = [],
    logMedicationDose,
    refillMedicationStock,
    addSymptomLog,
    deleteSymptomLog,
    isBalanceVisible
  } = useApp();

  const [section, setSection] = useState('meds'); // 'meds' | 'visits' | 'symptoms'
  const [medFilter, setMedFilter] = useState('active'); // 'active' | 'all'

  // Symptom quick-log state
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [severity, setSeverity] = useState(1);
  const [symptomNotes, setSymptomNotes] = useState('');

  const todayStr = useMemo(() => getLocalDateString(), []);
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  const groupedDoses = useMemo(() => {
    const groups = { Pagi: [], Siang: [], Sore: [], Malam: [] };
    todayDoseSchedule.forEach((dose) => {
      const period = getTimePeriod(dose.time);
      groups[period].push(dose);
    });
    return Object.entries(groups).filter(([, list]) => list.length > 0);
  }, [todayDoseSchedule]);

  const displayedMeds = useMemo(() => {
    if (medFilter === 'all') return medications;
    return activeMedications;
  }, [medFilter, medications, activeMedications]);

  const totalMedicalSpend = useMemo(() => {
    const vSum = doctorVisits.reduce((s, v) => s + (Number(v.cost) || 0), 0);
    const mSum = medications.reduce((s, m) => s + (Number(m.cost) || 0), 0);
    return vSum + mSum;
  }, [doctorVisits, medications]);

  const handleDoseStatus = (dose, nextStatus) => {
    const prevStatus = dose.status || 'pending';
    logMedicationDose(dose.medId, { date: todayStr, time: dose.time, status: nextStatus });
    const text =
      nextStatus === 'taken'
        ? `${dose.medName} ditandai sudah diminum`
        : nextStatus === 'skipped'
        ? `${dose.medName} dilewati`
        : `Status ${dose.medName} dikembalikan ke terjadwal`;
    onShowToast?.({
      message: text,
      undoLabel: nextStatus !== 'pending' ? 'Urungkan' : undefined,
      onUndo: nextStatus !== 'pending'
        ? () => logMedicationDose(dose.medId, { date: todayStr, time: dose.time, status: prevStatus })
        : undefined
    });
  };

  const handleRefill = (e, med) => {
    e.stopPropagation();
    refillMedicationStock(med.id, 10);
    onShowToast?.({ message: `Stok ${med.name} ditambah +10` });
  };

  const toggleSymptomChip = (sym) => {
    setSelectedSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  };

  const handleSaveSymptom = (e) => {
    e.preventDefault();
    if (selectedSymptoms.length === 0) return;
    const saved = addSymptomLog({
      symptoms: selectedSymptoms,
      severity,
      notes: symptomNotes
    });
    setSelectedSymptoms([]);
    setSeverity(1);
    setSymptomNotes('');
    onShowToast?.({
      message: 'Catatan gejala tersimpan',
      undoLabel: 'Urungkan',
      onUndo: () => saved && deleteSymptomLog(saved.id)
    });
  };

  const takenCount = todayDoseSchedule.filter((d) => d.status === 'taken').length;

  return (
    <div className="sk-today-stack animate-fade-in">
      {/* Segment Switcher + Quick Action */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div className="sk-segment-bar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`sk-segment-btn ${section === 'meds' ? 'active' : ''}`}
            onClick={() => setSection('meds')}
          >
            Obat & Jadwal ({activeMedications.length})
          </button>
          <button
            type="button"
            className={`sk-segment-btn ${section === 'visits' ? 'active' : ''}`}
            onClick={() => setSection('visits')}
          >
            Dokter ({doctorVisits.length})
          </button>
          <button
            type="button"
            className={`sk-segment-btn ${section === 'symptoms' ? 'active' : ''}`}
            onClick={() => setSection('symptoms')}
          >
            Gejala ({symptomLogs.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {section === 'visits' ? (
            <button type="button" className="sk-btn-primary" onClick={onOpenVisitForm}>
              <Plus size={15} /> Catat Kunjungan
            </button>
          ) : section === 'meds' ? (
            <button type="button" className="sk-btn-primary" onClick={onOpenMedForm}>
              <Plus size={15} /> Tambah Obat
            </button>
          ) : null}
        </div>
      </div>

      {/* SECTION 1: OBAT & JADWAL */}
      {section === 'meds' && (
        <div className="sk-2col-grid">
          {/* Left: Today's Dose Timeline */}
          <section className="sk-card">
            <div className="sk-card-header">
              <div className="sk-card-title-group">
                <div className="sk-cat-icon med">
                  <Pill size={18} />
                </div>
                <div>
                  <h3 className="sk-card-title">Jadwal Minum Hari Ini</h3>
                  <span className="sk-card-sub">
                    {todayDoseSchedule.length > 0
                      ? `${takenCount}/${todayDoseSchedule.length} dosis selesai · bisa diurungkan kapan saja`
                      : 'Tidak ada dosis terjadwal hari ini'}
                  </span>
                </div>
              </div>
            </div>

            {todayDoseSchedule.length === 0 ? (
              <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--sk-ink-muted)' }}>
                <p style={{ margin: '0 0 12px', fontSize: 13.5 }}>
                  Belum ada jadwal obat aktif hari ini. Tambahkan obat rutin atau suplemen agar jam minumnya otomatis diselaraskan.
                </p>
                <button type="button" className="sk-btn-primary" onClick={onOpenMedForm}>
                  <Plus size={15} /> Tambah Obat / Suplemen
                </button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {groupedDoses.map(([period, list]) => (
                  <div key={period}>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 800,
                        textTransform: 'uppercase',
                        letterSpacing: '0.07em',
                        color: 'var(--sk-ink-muted)',
                        marginBottom: 8
                      }}
                    >
                      {period}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {list.map((dose, idx) => {
                        const isTaken = dose.status === 'taken';
                        const isSkipped = dose.status === 'skipped';
                        const [dh, dm] = String(dose.time || '00:00').split(':').map(Number);
                        const doseMins = (dh || 0) * 60 + (dm || 0);
                        const isOverdue = !isTaken && !isSkipped && doseMins < nowMinutes;

                        return (
                          <div
                            key={`${dose.medId}-${dose.time}-${idx}`}
                            className={`sk-dose-row ${isTaken ? 'is-taken' : ''} ${isSkipped ? 'is-skipped' : ''} ${isOverdue ? 'is-overdue' : ''}`}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                              <span className="sk-dose-time-pill">{dose.time}</span>
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--sk-ink)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span>{FORM_EMOJI[dose.form] || '💊'} {dose.medName}</span>
                                  {dose.dosage && (
                                    <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: 'var(--sk-surface-tint)', color: 'var(--sk-ink-2)' }}>
                                      {dose.dosage}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: 11.5, color: isOverdue ? 'var(--sk-med)' : 'var(--sk-ink-muted)', marginTop: 2 }}>
                                  {isOverdue && 'Terlewat jadwal · '}
                                  {dose.instructions || (isTaken && dose.takenAt
                                    ? `Diminum pukul ${new Date(dose.takenAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
                                    : 'Sesuai anjuran')}
                                </div>
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                              {!isTaken && !isSkipped ? (
                                <>
                                  <button
                                    type="button"
                                    className="sk-btn-primary"
                                    style={{ padding: '7px 11px', fontSize: 12 }}
                                    onClick={() => handleDoseStatus(dose, 'taken')}
                                  >
                                    <CheckCircle2 size={14} /> Sudah
                                  </button>
                                  <button
                                    type="button"
                                    className="sk-btn-secondary"
                                    style={{ padding: '7px 9px' }}
                                    onClick={() => handleDoseStatus(dose, 'skipped')}
                                    title="Lewati"
                                  >
                                    <SkipForward size={13} />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <span
                                    style={{
                                      fontSize: 11.5,
                                      fontWeight: 800,
                                      padding: '4px 9px',
                                      borderRadius: 999,
                                      background: isTaken ? 'var(--sk-habit-soft)' : '#F1F5F9',
                                      color: isTaken ? 'var(--sk-habit-deep)' : 'var(--sk-ink-muted)'
                                    }}
                                  >
                                    {isTaken ? '✓ Selesai' : 'Dilewati'}
                                  </span>
                                  <button
                                    type="button"
                                    className="sk-btn-secondary"
                                    style={{ padding: '5px 8px', fontSize: 11 }}
                                    onClick={() => handleDoseStatus(dose, 'pending')}
                                    title="Batalkan status dosis ini"
                                  >
                                    <RotateCcw size={12} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right: Medication Cabinet */}
          <section className="sk-card">
            <div className="sk-card-header">
              <div>
                <h3 className="sk-card-title">Lemari Obat</h3>
                <span className="sk-card-sub">Ketuk kartu untuk statistik 30 hari & edit</span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className={`sk-tag-chip ${medFilter === 'active' ? 'active' : ''}`}
                  onClick={() => setMedFilter('active')}
                >
                  Aktif ({activeMedications.length})
                </button>
                <button
                  type="button"
                  className={`sk-tag-chip ${medFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setMedFilter('all')}
                >
                  Semua ({medications.length})
                </button>
              </div>
            </div>

            {displayedMeds.length === 0 ? (
              <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--sk-ink-muted)' }}>
                Belum ada obat di daftar ini.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {displayedMeds.map((med) => {
                  const isActive = med.status === 'active' && (!med.endDate || med.endDate >= todayStr);
                  const hasStock = med.stockRemaining !== null && med.stockRemaining !== undefined;
                  const lowStock = hasStock && med.stockRemaining <= 5;
                  return (
                    <div
                      key={med.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectMedDetail(med)}
                      onKeyDown={(e) => e.key === 'Enter' && onSelectMedDetail(med)}
                      style={{
                        border: '1px solid var(--sk-border)',
                        borderRadius: 15,
                        padding: '12px 14px',
                        background: isActive ? 'var(--sk-surface-soft)' : '#F8FAFC',
                        opacity: isActive ? 1 : 0.72,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 16 }}>{FORM_EMOJI[med.form] || '💊'}</span>
                          <span style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--sk-ink)' }}>{med.name}</span>
                          {med.dosage && <span style={{ fontSize: 11.5, color: 'var(--sk-ink-muted)', fontWeight: 700 }}>{med.dosage}</span>}
                          {lowStock && (
                            <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: 'var(--sk-med-soft)', color: 'var(--sk-med)' }}>
                              Stok {med.stockRemaining}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
                          {(med.scheduleTimes || []).map((t) => (
                            <span key={t} style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 8, background: '#FFFFFF', border: '1px solid var(--sk-border)', color: 'var(--sk-ink-2)' }}>
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {hasStock && isActive && (
                          <button
                            type="button"
                            className="sk-btn-secondary"
                            style={{ padding: '6px 9px', fontSize: 11 }}
                            onClick={(e) => handleRefill(e, med)}
                            title="Isi ulang +10 stok"
                          >
                            <PackagePlus size={13} /> +10
                          </button>
                        )}
                        <ChevronRight size={16} color="#94A3B8" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION 2: RIWAYAT KUNJUNGAN DOKTER */}
      {section === 'visits' && (
        <section className="sk-card">
          <div className="sk-card-header">
            <div className="sk-card-title-group">
              <div className="sk-cat-icon med">
                <Stethoscope size={18} />
              </div>
              <div>
                <h3 className="sk-card-title">Riwayat Dokter & Kontrol</h3>
                <span className="sk-card-sub">
                  Total biaya medis tercatat: <strong>{maskMoney(totalMedicalSpend, isBalanceVisible)}</strong>
                </span>
              </div>
            </div>
          </div>

          {doctorVisits.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--sk-ink-muted)' }}>
              <p style={{ margin: '0 0 12px', fontSize: 13.5 }}>
                Belum ada riwayat periksa. Catat kunjungan klinik kampus, puskesmas, atau dokter agar diagnosis dan jadwal kontrol rapi tersimpan.
              </p>
              <button type="button" className="sk-btn-primary" onClick={onOpenVisitForm}>
                <Plus size={15} /> Catat Kunjungan Pertama
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 12 }}>
              {doctorVisits.map((visit) => {
                const hasNext = visit.nextVisitDate && visit.nextVisitDate >= todayStr;
                return (
                  <button
                    key={visit.id}
                    type="button"
                    onClick={() => onSelectVisitDetail(visit)}
                    style={{
                      textAlign: 'left',
                      border: '1px solid var(--sk-border)',
                      borderRadius: 16,
                      padding: 15,
                      background: 'var(--sk-surface-soft)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--sk-ink-muted)' }}>
                        {formatDateShort(visit.visitDate)}
                      </span>
                      {visit.specialty && (
                        <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: 'var(--sk-brand-wash)', color: 'var(--sk-brand-deep)' }}>
                          {visit.specialty}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 14.5, fontWeight: 800, color: 'var(--sk-ink)' }}>
                      {visit.facilityName || visit.doctorName || 'Kunjungan Dokter'}
                    </div>
                    {visit.doctorName && visit.facilityName && (
                      <div style={{ fontSize: 12.5, color: 'var(--sk-ink-2)', fontWeight: 600 }}>{visit.doctorName}</div>
                    )}
                    {visit.diagnosis && (
                      <div style={{ fontSize: 12, color: 'var(--sk-ink-muted)' }}>Diagnosis: {visit.diagnosis}</div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                      {Number(visit.cost) > 0 ? (
                        <span className="sk-num" style={{ fontSize: 13, fontWeight: 800, color: 'var(--sk-ink)' }}>
                          {maskMoney(visit.cost, isBalanceVisible)}
                        </span>
                      ) : <span />}
                      {hasNext && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 800, color: 'var(--sk-med)' }}>
                          <CalendarClock size={12} /> Kontrol {formatDateShort(visit.nextVisitDate)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION 3: CATATAN GEJALA RINGAN (SYMPTOM TRACKER) */}
      {section === 'symptoms' && (
        <div className="sk-2col-grid">
          <section className="sk-card">
            <div className="sk-card-header">
              <div className="sk-card-title-group">
                <div className="sk-cat-icon med">
                  <Thermometer size={18} />
                </div>
                <div>
                  <h3 className="sk-card-title">Catat Gejala Cepat</h3>
                  <span className="sk-card-sub">Berguna sebagai catatan kronologi sebelum ke dokter</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveSymptom} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="sk-tag-wrap">
                {SYMPTOM_PRESETS.map((sym) => {
                  const active = selectedSymptoms.includes(sym);
                  return (
                    <button
                      key={sym}
                      type="button"
                      className={`sk-tag-chip med ${active ? 'active' : ''}`}
                      onClick={() => toggleSymptomChip(sym)}
                    >
                      {active ? '✓ ' : '+ '}
                      {sym}
                    </button>
                  );
                })}
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--sk-ink-2)', marginBottom: 6 }}>
                  Tingkat Keparahan
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {[1, 2, 3].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSeverity(lvl)}
                      style={{
                        border: severity === lvl ? `1.5px solid ${SEVERITY_LABELS[lvl].color}` : '1px solid var(--sk-border)',
                        background: severity === lvl ? SEVERITY_LABELS[lvl].bg : 'var(--sk-surface-soft)',
                        color: severity === lvl ? SEVERITY_LABELS[lvl].color : 'var(--sk-ink-2)',
                        borderRadius: 11,
                        padding: '9px 8px',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      {SEVERITY_LABELS[lvl].label}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                className="sk-input"
                placeholder="Catatan singkat (misal: muncul setelah telat makan siang)"
                value={symptomNotes}
                onChange={(e) => setSymptomNotes(e.target.value)}
                maxLength={100}
              />

              <button type="submit" className="sk-btn-primary" disabled={selectedSymptoms.length === 0}>
                <AlertCircle size={15} /> Simpan Catatan Gejala
              </button>
            </form>
          </section>

          <section className="sk-card">
            <div className="sk-card-header">
              <div>
                <h3 className="sk-card-title">Riwayat Gejala ({symptomLogs.length})</h3>
                <span className="sk-card-sub">Otomatis masuk ke Ringkasan Konsultasi 14 hari</span>
              </div>
            </div>

            {symptomLogs.length === 0 ? (
              <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--sk-ink-muted)' }}>
                Belum ada keluhan tercatat — semoga selalu sehat!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {symptomLogs.slice(0, 12).map((log) => {
                  const sev = SEVERITY_LABELS[log.severity] || SEVERITY_LABELS[1];
                  return (
                    <div
                      key={log.id}
                      style={{
                        border: '1px solid var(--sk-border)',
                        borderRadius: 14,
                        padding: '11px 13px',
                        background: 'var(--sk-surface-soft)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 10
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--sk-ink)' }}>
                            {(log.symptoms || []).join(', ')}
                          </span>
                          <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: sev.bg, color: sev.color }}>
                            {sev.label}
                          </span>
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--sk-ink-muted)', marginTop: 3 }}>
                          {formatDateShort(log.date)} · {log.time || ''}
                          {log.notes ? ` · ${log.notes}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteSymptomLog(log.id)}
                        style={{ border: 'none', background: 'transparent', color: '#94A3B8', cursor: 'pointer', padding: 4 }}
                        title="Hapus catatan gejala"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default SehatKuMedicalView;
