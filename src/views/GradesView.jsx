import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Award,
  TrendingUp,
  TrendingDown,
  Minus,
  Plus,
  Check,
  ChevronDown,
  ChevronUp,
  Trash2,
  MoreVertical,
  Edit2,
  X,
  AlertCircle,
  GraduationCap,
  Search,
  CheckCircle2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import EditCourseModal from '../components/academic/EditCourseModal';

const GRADE_OPTIONS = [
  { letter: 'A', point: 4.0, label: 'Sangat Baik' },
  { letter: 'A-', point: 3.75, label: 'Hampir Sempurna' },
  { letter: 'B+', point: 3.5, label: 'Lebih dari Baik' },
  { letter: 'B', point: 3.0, label: 'Baik' },
  { letter: 'B-', point: 2.75, label: 'Cukup Baik' },
  { letter: 'C+', point: 2.5, label: 'Cukup' },
  { letter: 'C', point: 2.0, label: 'Sedang' },
  { letter: 'D', point: 1.0, label: 'Kurang (Wajib Ulang)' },
  { letter: 'E', point: 0.0, label: 'Gagal' }
];

const getGradeTone = (letter) => {
  const l = String(letter || '').toUpperCase();
  if (l === 'A' || l === 'A-') return 'is-a';
  if (l === 'B+' || l === 'B' || l === 'B-') return 'is-b';
  if (l === 'C+' || l === 'C') return 'is-c';
  return 'is-d';
};

export const GradesView = () => {
  const {
    data,
    activeSemester,
    cumulativeGpa,
    totalCumulativeSks,
    unifiedSemesterData,
    setCourseGrade,
    deleteCourse,
    deleteSemesterCourse,
    addCourse
  } = useApp();

  const currentActiveSem = activeSemester || data.activeSemester || data.profile?.semester || 1;
  const targetGpaNum = Number(data.profile?.targetGpa) > 0 ? Number(data.profile.targetGpa) : 3.80;

  const [expandedSemester, setExpandedSemester] = useState(currentActiveSem);
  const [selectedSemFilter, setSelectedSemFilter] = useState('all'); // 'all' | number
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'graded' | 'ungraded'
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  // Action sheet & modals
  const [activeActionCourse, setActiveActionCourse] = useState(null);
  const [gradePickerCourse, setGradePickerCourse] = useState(null);
  const [selectedGradeChoice, setSelectedGradeChoice] = useState('A');
  const [editingCourseObj, setEditingCourseObj] = useState(null);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState(null);

  // Add new course modal state
  const [isAddCourseModalOpen, setIsAddCourseModalOpen] = useState(false);
  const [targetSemester, setTargetSemester] = useState(currentActiveSem);
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseSks, setNewCourseSks] = useState(3);
  const [newCourseGrade, setNewCourseGrade] = useState('A');

  // Auto-dismiss inline toast after 4.5s
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Escape key closes open overlays
  useEffect(() => {
    const anyOpen =
      Boolean(confirmDeleteCourse) ||
      Boolean(gradePickerCourse) ||
      Boolean(activeActionCourse) ||
      isAddCourseModalOpen;
    if (!anyOpen) return;

    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (confirmDeleteCourse) setConfirmDeleteCourse(null);
      else if (gradePickerCourse) setGradePickerCourse(null);
      else if (activeActionCourse) setActiveActionCourse(null);
      else if (isAddCourseModalOpen) setIsAddCourseModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDeleteCourse, gradePickerCourse, activeActionCourse, isAddCourseModalOpen]);

  // Derived analytics: IPS delta, peak IPS, grade distribution
  const { latestDelta, peakIps, gradeDist } = useMemo(() => {
    const gradedSems = unifiedSemesterData.filter((s) => s.ips !== null && s.ips > 0);
    let delta = null;
    if (gradedSems.length >= 2) {
      const last = gradedSems[gradedSems.length - 1];
      const prev = gradedSems[gradedSems.length - 2];
      delta = {
        diff: Number((last.ips - prev.ips).toFixed(2)),
        prevSem: prev.semesterNumber
      };
    }

    const peak =
      gradedSems.length > 0
        ? Math.max(...gradedSems.map((s) => Number(s.ips) || 0))
        : null;

    const dist = { A: 0, B: 0, C: 0, D: 0 };
    unifiedSemesterData.forEach((sem) => {
      (sem.courses || []).forEach((c) => {
        if (!c.isGraded || !c.letter) return;
        const l = String(c.letter).toUpperCase();
        if (l.startsWith('A')) dist.A += 1;
        else if (l.startsWith('B')) dist.B += 1;
        else if (l.startsWith('C')) dist.C += 1;
        else dist.D += 1;
      });
    });

    return { latestDelta: delta, peakIps: peak, gradeDist: dist };
  }, [unifiedSemesterData]);

  const totalDistCount = gradeDist.A + gradeDist.B + gradeDist.C + gradeDist.D;
  const sksProgressPct = Math.min(100, Math.round((totalCumulativeSks / 144) * 100));
  const gpaTargetPct = Math.min(100, Math.round((cumulativeGpa / targetGpaNum) * 100));

  const getPredikat = (gpa) => {
    if (gpa >= 3.80) return { title: 'Dengan Pujian Tertinggi (Summa Cumlaude)', tone: '' };
    if (gpa >= 3.50) return { title: 'Dengan Pujian (Cumlaude)', tone: 'is-blue' };
    if (gpa >= 3.00) return { title: 'Sangat Memuaskan', tone: 'is-emerald' };
    if (gpa >= 2.75) return { title: 'Memuaskan', tone: 'is-slate' };
    if (gpa > 0) return { title: 'Cukup', tone: 'is-slate' };
    return { title: 'Belum Ada Nilai Akhir', tone: 'is-slate' };
  };

  const predikat = getPredikat(cumulativeGpa);

  const visibleSemesters = useMemo(() => {
    return unifiedSemesterData
      .filter((sem) => selectedSemFilter === 'all' || sem.semesterNumber === selectedSemFilter)
      .map((sem) => {
        const filteredCourses = (sem.courses || []).filter((c) => {
          if (statusFilter === 'graded' && !c.isGraded) return false;
          if (statusFilter === 'ungraded' && c.isGraded) return false;
          if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            const matchName = c.name?.toLowerCase().includes(q);
            const matchCode = c.code?.toLowerCase().includes(q);
            const matchLect = c.lecturer?.toLowerCase().includes(q);
            return matchName || matchCode || matchLect;
          }
          return true;
        });
        return { ...sem, filteredCourses };
      });
  }, [unifiedSemesterData, selectedSemFilter, statusFilter, searchQuery]);

  const handleSelectSemesterFromChart = (semNumber) => {
    setExpandedSemester(semNumber);
    if (selectedSemFilter !== 'all') {
      setSelectedSemFilter(semNumber);
    }
    const targetEl = document.getElementById(`gr-sem-${semNumber}`);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleOpenAddModal = (semNum = currentActiveSem) => {
    setTargetSemester(semNum);
    setNewCourseName('');
    setNewCourseSks(3);
    setNewCourseGrade('A');
    setIsAddCourseModalOpen(true);
  };

  const handleOpenGradePicker = (courseItem, semesterNum) => {
    setGradePickerCourse({ ...courseItem, semesterNumber: semesterNum });
    setSelectedGradeChoice(courseItem.letter && courseItem.letter !== '-' ? courseItem.letter : 'A');
    setActiveActionCourse(null);
  };

  const handleSaveGradePicker = () => {
    if (!gradePickerCourse) return;
    const gradeObj = GRADE_OPTIONS.find((g) => g.letter === selectedGradeChoice) || GRADE_OPTIONS[0];

    if (gradePickerCourse.courseId || gradePickerCourse.id) {
      setCourseGrade(gradePickerCourse.courseId || gradePickerCourse.id, gradeObj.letter, gradeObj.point);
    }

    setToast(`Nilai ${gradePickerCourse.name} disimpan sebagai ${gradeObj.letter} (${gradeObj.point.toFixed(2)}).`);
    confetti({ particleCount: 40, spread: 60, origin: { y: 0.7 } });
    setGradePickerCourse(null);
  };

  const executeDeleteCourse = () => {
    if (!confirmDeleteCourse) return;
    const { course, semesterNumber } = confirmDeleteCourse;
    if (course.courseId && course.isFromCourses) {
      deleteCourse(course.courseId);
    } else {
      const sem = (data.semesters || []).find((s) => s.semesterNumber === semesterNumber);
      if (sem) {
        const idx = sem.courses.findIndex((c) => c.name.toLowerCase() === course.name.toLowerCase());
        if (idx >= 0) deleteSemesterCourse(semesterNumber, idx);
      }
    }
    setToast(`Mata kuliah "${course.name}" dihapus dari Semester ${semesterNumber}.`);
    setConfirmDeleteCourse(null);
    setActiveActionCourse(null);
  };

  const handleAddManualCourse = (e) => {
    e.preventDefault();
    if (!newCourseName.trim()) return;

    const gradeObj = GRADE_OPTIONS.find((g) => g.letter === newCourseGrade) || GRADE_OPTIONS[0];
    const semNum = Number(targetSemester) || currentActiveSem;

    addCourse({
      name: newCourseName.trim(),
      code: 'MK',
      sks: Number(newCourseSks) || 3,
      semester: semNum,
      grade: { letter: gradeObj.letter, point: gradeObj.point }
    });

    setExpandedSemester(semNum);
    setToast(`"${newCourseName.trim()}" (${gradeObj.letter}) ditambahkan ke Semester ${semNum}.`);
    confetti({ particleCount: 38, spread: 58, origin: { y: 0.8 } });
    setIsAddCourseModalOpen(false);
    setNewCourseName('');
  };

  // Honest dynamic Y-axis scale so high GPAs (3.63 vs 3.65 vs target 3.80) have clear visual separation
  const validIpsValues = unifiedSemesterData
    .map((s) => (s.ips !== null && s.ips > 0 ? Number(s.ips) : null))
    .filter((v) => v !== null);
  const minObservedIps = validIpsValues.length > 0 ? Math.min(...validIpsValues) : 4.0;
  const chartMinGpa = minObservedIps >= 2.0 && targetGpaNum >= 2.0 ? 2.0 : 0.0;
  const chartMaxGpa = 4.0;
  const chartPlotHeight = 112;
  const chartMidGpa = (chartMinGpa + chartMaxGpa) / 2;
  const toPlotPct = (gpa) =>
    Math.max(0, Math.min(100, ((gpa - chartMinGpa) / (chartMaxGpa - chartMinGpa)) * 100));
  const targetLineBottomPct = toPlotPct(targetGpaNum);

  return (
    <div className="gr-root animate-fade-in">
      {/* 1. TOP BENTO GRID: GPA HERO + INTERACTIVE IPS TREND CHART */}
      <div className="gr-top-grid">
        {/* A. Sculpted Obsidian-Ink IPK Hero */}
        <section className="gr-hero-card" aria-label="Ringkasan IPK Kumulatif">
          <div className="gr-hero-head">
            <span className="gr-hero-kicker">Indeks Prestasi Kumulatif</span>
            <div className="gr-major-pill">
              <GraduationCap size={12} strokeWidth={2.2} style={{ flexShrink: 0 }} />
              <span>{data.profile?.major || 'Mahasiswa'}</span>
            </div>
          </div>

          <div className="gr-hero-main">
            <div className="gr-gpa-row">
              <div className="gr-gpa-figure-wrap">
                <span className="gr-gpa-number">
                  {cumulativeGpa > 0 ? cumulativeGpa.toFixed(2) : '0.00'}
                </span>
                <span className="gr-gpa-scale">/ 4.00</span>
              </div>

              {latestDelta && (
                <span
                  className={`gr-delta-pill ${
                    latestDelta.diff < 0 ? 'is-down' : latestDelta.diff === 0 ? 'is-flat' : ''
                  }`}
                >
                  {latestDelta.diff > 0 ? (
                    <TrendingUp size={12} />
                  ) : latestDelta.diff < 0 ? (
                    <TrendingDown size={12} />
                  ) : (
                    <Minus size={12} />
                  )}
                  <span>
                    {latestDelta.diff > 0 ? '+' : ''}
                    {latestDelta.diff.toFixed(2)} vs Smt {latestDelta.prevSem}
                  </span>
                </span>
              )}
            </div>

            <div className={`gr-predicate-badge ${predikat.tone}`}>
              <Award size={13} strokeWidth={2.4} />
              <span>{predikat.title}</span>
            </div>
          </div>

          <div className="gr-hero-footer">
            <div className="gr-hero-stat">
              <span className="gr-hero-stat-label">Progres SKS Kelulusan</span>
              <span className="gr-hero-stat-val">
                {totalCumulativeSks} <span style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 600 }}>/ 144 SKS</span>
              </span>
              <div className="gr-hero-bar-track">
                <div className="gr-hero-bar-fill" style={{ width: `${sksProgressPct}%` }} />
              </div>
              <span className="gr-hero-stat-sub">{sksProgressPct}% terselesaikan</span>
            </div>

            <div className="gr-hero-stat">
              <span className="gr-hero-stat-label">Target IPK Kelulusan</span>
              <span className="gr-hero-stat-val">
                {targetGpaNum.toFixed(2)}{' '}
                <span style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 600 }}>target</span>
              </span>
              <div className="gr-hero-bar-track">
                <div className="gr-hero-bar-fill is-emerald" style={{ width: `${gpaTargetPct}%` }} />
              </div>
              <span className="gr-hero-stat-sub" style={{ color: '#6EE7B7' }}>
                {cumulativeGpa >= targetGpaNum ? 'Target tercapai' : `${gpaTargetPct}% menuju target`}
              </span>
            </div>
          </div>
        </section>

        {/* B. Interactive IPS Trend Chart (Zero Overlap, Honest Axis, Target Legend) */}
        <section className="gr-trend-card" aria-label="Tren Nilai per Semester">
          <div className="gr-trend-head">
            <div className="gr-trend-title-group">
              <div className="gr-trend-icon">
                <TrendingUp size={17} />
              </div>
              <div>
                <h3 className="gr-trend-title">Tren Nilai per Semester</h3>
                <p className="gr-trend-sub">Ketuk batang semester untuk rincian</p>
              </div>
            </div>
          </div>

          {/* Dedicated Non-Overlapping Legend Strip (Kills Target Label Collision) */}
          <div className="gr-chart-legend">
            <span className="gr-legend-item is-target">
              <span className="gr-legend-dash" aria-hidden="true" />
              <span>Target {targetGpaNum.toFixed(2)}</span>
            </span>
            {peakIps !== null && (
              <span className="gr-peak-chip">Tertinggi {peakIps.toFixed(2)}</span>
            )}
          </div>

          <div className="gr-chart-frame">
            {/* Subtle Honest Y-Axis Scale */}
            <div className="gr-chart-yaxis" aria-hidden="true">
              <span>{chartMaxGpa.toFixed(1)}</span>
              <span>{chartMidGpa.toFixed(1)}</span>
              <span>{chartMinGpa.toFixed(1)}</span>
            </div>

            <div className="gr-chart-scroll">
              <div className="gr-chart-stage" style={{ '--gr-plot-h': `${chartPlotHeight}px` }}>
                {/* Plot-aligned horizontal gridlines & dashed target line */}
                <div className="gr-chart-plot-guides" aria-hidden="true">
                  <div className="gr-chart-gridline" style={{ bottom: '100%' }} />
                  <div className="gr-chart-gridline" style={{ bottom: '50%' }} />
                  <div
                    className="gr-chart-target-line"
                    style={{ bottom: `${targetLineBottomPct}%` }}
                  />
                </div>

                {unifiedSemesterData.map((sem) => {
                  const hasIps = sem.ips !== null && sem.ips > 0;
                  const barPct = hasIps ? Math.max(8, toPlotPct(Number(sem.ips))) : 0;
                  const isSelected = expandedSemester === sem.semesterNumber;
                  const isPeak = hasIps && peakIps !== null && Number(sem.ips).toFixed(2) === peakIps.toFixed(2);
                  const meetsTarget = hasIps && Number(sem.ips) >= targetGpaNum;

                  return (
                    <button
                      key={sem.semesterNumber}
                      type="button"
                      className={`gr-bar-col ${isSelected ? 'is-active' : ''}`}
                      onClick={() => handleSelectSemesterFromChart(sem.semesterNumber)}
                      aria-pressed={isSelected}
                      aria-label={
                        hasIps
                          ? `Semester ${sem.semesterNumber}: IPS ${Number(sem.ips).toFixed(2)}${isPeak ? ' (Tertinggi)' : ''}`
                          : `Semester ${sem.semesterNumber}: Belum ada nilai`
                      }
                      title={`Buka rincian Semester ${sem.semesterNumber}`}
                    >
                      <span className={`gr-bar-val ${!hasIps ? 'is-empty' : ''} ${meetsTarget ? 'is-hit' : ''}`}>
                        {hasIps ? Number(sem.ips).toFixed(2) : '–'}
                      </span>
                      <div className="gr-bar-plot">
                        <div
                          className={`gr-bar-fill ${!hasIps ? 'is-empty' : ''} ${meetsTarget ? 'is-hit' : ''}`}
                          style={{ height: hasIps ? `${barPct}%` : '18px' }}
                        />
                      </div>
                      <span className="gr-bar-label">Smt {sem.semesterNumber}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Grade Distribution Strip */}
          <div className="gr-dist-strip">
            <span className="gr-dist-label">Distribusi Nilai</span>
            {totalDistCount > 0 ? (
              <div className="gr-dist-pills">
                {gradeDist.A > 0 && <span className="gr-dist-pill is-a">A / A- : {gradeDist.A}</span>}
                {gradeDist.B > 0 && <span className="gr-dist-pill is-b">B : {gradeDist.B}</span>}
                {gradeDist.C > 0 && <span className="gr-dist-pill is-c">C : {gradeDist.C}</span>}
                {gradeDist.D > 0 && <span className="gr-dist-pill is-d">D / E : {gradeDist.D}</span>}
              </div>
            ) : (
              <span style={{ fontSize: '11.5px', color: '#94A3B8' }}>Belum ada nilai akhir tercatat</span>
            )}
          </div>
        </section>
      </div>

      {/* Inline Toast Feedback */}
      {toast && (
        <div className="gr-toast" role="status">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 size={15} />
            <span>{toast}</span>
          </div>
          <button
            type="button"
            className="gr-toast-close"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* 2. REKAP MATAKULIAH PER SEMESTER HEADER */}
      <div className="gr-section-bar">
        <div style={{ minWidth: 0 }}>
          <h3 className="gr-section-title">Rekap Matakuliah per Semester</h3>
          <p className="gr-section-sub">Tersinkron otomatis dengan mata kuliah aktif</p>
        </div>

        <button
          type="button"
          className="gr-add-btn"
          onClick={() => handleOpenAddModal(expandedSemester || currentActiveSem)}
        >
          <Plus size={15} />
          <span>Tambah Nilai</span>
        </button>
      </div>

      {/* Semester Quick Selector + Search/Filter Toolbar */}
      <div className="gr-toolbar">
        <div className="gr-sem-pills" role="tablist" aria-label="Pilih semester">
          <button
            type="button"
            className={`gr-sem-pill ${selectedSemFilter === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedSemFilter('all')}
          >
            Semua ({unifiedSemesterData.length})
          </button>
          {unifiedSemesterData.map((sem) => (
            <button
              key={sem.semesterNumber}
              type="button"
              className={`gr-sem-pill ${selectedSemFilter === sem.semesterNumber ? 'active' : ''}`}
              onClick={() => {
                setSelectedSemFilter(sem.semesterNumber);
                setExpandedSemester(sem.semesterNumber);
              }}
            >
              <span>Smt {sem.semesterNumber}</span>
              {sem.ips !== null && (
                <span style={{ opacity: 0.78, fontWeight: 600 }}>· {Number(sem.ips).toFixed(2)}</span>
              )}
            </button>
          ))}
        </div>

        <div className="gr-filter-controls">
          <div className="gr-search-box">
            <Search size={14} className="gr-search-icon" />
            <input
              type="text"
              className="gr-search-input"
              placeholder="Cari mata kuliah, kode, dosen..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="gr-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <select
            className="gr-status-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter status nilai"
          >
            <option value="all">Semua Status</option>
            <option value="graded">Sudah Dinilai</option>
            <option value="ungraded">Belum Dinilai</option>
          </select>
        </div>
      </div>

      {/* 3. SEMESTER ACCORDION STACK */}
      <div className="gr-semester-stack">
        {visibleSemesters.map((sem) => {
          const isFiltering = Boolean(searchQuery.trim()) || statusFilter !== 'all' || selectedSemFilter !== 'all';
          const isExpanded = isFiltering || expandedSemester === sem.semesterNumber;
          const hasIps = sem.ips !== null;
          const isHighIps = hasIps && sem.ips >= 3.5;

          return (
            <section
              key={sem.semesterNumber}
              id={`gr-sem-${sem.semesterNumber}`}
              className={`gr-sem-card ${isExpanded ? 'is-expanded' : ''}`}
            >
              <button
                type="button"
                className="gr-sem-header"
                onClick={() =>
                  setExpandedSemester(
                    expandedSemester === sem.semesterNumber ? null : sem.semesterNumber
                  )
                }
                aria-expanded={isExpanded}
              >
                <div className="gr-sem-head-left">
                  <div className="gr-sem-title-row">
                    <h4 className="gr-sem-title">Semester {sem.semesterNumber}</h4>
                    {sem.semesterNumber === currentActiveSem && (
                      <span className="gr-active-badge">Aktif</span>
                    )}
                  </div>
                  <div className="gr-sem-meta">
                    {sem.totalSks} SKS &middot; {sem.courses.length} Mata Kuliah ({sem.gradedCourses.length}/{sem.courses.length} dinilai)
                  </div>
                </div>

                <div className="gr-sem-head-right">
                  <span
                    className={`gr-ips-pill ${
                      !hasIps ? 'is-empty' : isHighIps ? 'is-high' : ''
                    }`}
                  >
                    {hasIps ? `IPS ${Number(sem.ips).toFixed(2)}` : 'Belum Ada Nilai'}
                  </span>
                  {isExpanded ? (
                    <ChevronUp size={18} color="#64748B" />
                  ) : (
                    <ChevronDown size={18} color="#64748B" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="gr-sem-body">
                  {sem.filteredCourses.length === 0 ? (
                    <div className="gr-sem-empty">
                      {searchQuery || statusFilter !== 'all'
                        ? 'Tidak ada mata kuliah yang cocok dengan filter di semester ini.'
                        : 'Belum ada mata kuliah di semester ini.'}
                    </div>
                  ) : (
                    <div className="gr-course-grid">
                      {sem.filteredCourses.map((c, i) => (
                        <div key={c.id || i} className="gr-course-row">
                          <div className="gr-course-info">
                            <div className="gr-course-name-line">
                              <span className="gr-course-name">{c.name}</span>
                            </div>
                            <div className="gr-course-meta">
                              <span className="gr-code-chip">{c.code || 'MK'}</span>
                              <span>{c.sks} SKS</span>
                              {c.lecturer && (
                                <>
                                  <span>&middot;</span>
                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {c.lecturer}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="gr-course-actions">
                            {c.isGraded ? (
                              <button
                                type="button"
                                className={`gr-grade-pill ${getGradeTone(c.letter)}`}
                                onClick={() => handleOpenGradePicker(c, sem.semesterNumber)}
                                title="Klik untuk ubah nilai akhir"
                              >
                                <span>{c.letter}</span>
                                <span className="gr-grade-point">({Number(c.point ?? 0).toFixed(2)})</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="gr-input-grade-btn"
                                onClick={() => handleOpenGradePicker(c, sem.semesterNumber)}
                                title="Input nilai akhir mata kuliah"
                              >
                                <Plus size={12} />
                                <span>Input Nilai</span>
                              </button>
                            )}

                            <button
                              type="button"
                              className="dots-action-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveActionCourse({
                                  course: c,
                                  semesterNumber: sem.semesterNumber
                                });
                              }}
                              title="Opsi mata kuliah"
                              aria-label={`Opsi untuk ${c.name}`}
                            >
                              <MoreVertical size={15} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    className="gr-sem-footer-add"
                    onClick={() => handleOpenAddModal(sem.semesterNumber)}
                  >
                    <Plus size={13} />
                    <span>Tambah mata kuliah di Semester {sem.semesterNumber}</span>
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Action Sheet Menu for Course */}
      {activeActionCourse && (
        <div className="action-sheet-overlay" onClick={() => setActiveActionCourse(null)}>
          <div className="action-sheet-box" onClick={(e) => e.stopPropagation()}>
            <div className="action-sheet-header">
              <div>
                <div style={{ fontSize: '14px', fontWeight: 800, color: '#0F172A' }}>
                  {activeActionCourse.course.name}
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748B' }}>
                  Semester {activeActionCourse.semesterNumber} &middot; {activeActionCourse.course.sks} SKS
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveActionCourse(null)}
                aria-label="Tutup menu"
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '50%',
                  background: '#F1F5F9',
                  border: 'none',
                  color: '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={15} />
              </button>
            </div>

            <div>
              <button
                type="button"
                className="action-sheet-item edit"
                onClick={() =>
                  handleOpenGradePicker(activeActionCourse.course, activeActionCourse.semesterNumber)
                }
              >
                <Award size={16} />
                <span>
                  {activeActionCourse.course.isGraded ? 'Ubah Nilai Akhir' : 'Input Nilai Akhir'}
                </span>
              </button>

              {activeActionCourse.course.isFromCourses && (
                <button
                  type="button"
                  className="action-sheet-item"
                  style={{ background: '#F0FDF4', color: '#166534' }}
                  onClick={() => {
                    const fullCourse =
                      data.courses.find((c) => c.id === activeActionCourse.course.id) ||
                      activeActionCourse.course;
                    setEditingCourseObj(fullCourse);
                    setActiveActionCourse(null);
                  }}
                >
                  <Edit2 size={16} />
                  <span>Edit Rincian Mata Kuliah</span>
                </button>
              )}

              <button
                type="button"
                className="action-sheet-item delete"
                onClick={() => {
                  setConfirmDeleteCourse(activeActionCourse);
                  setActiveActionCourse(null);
                }}
              >
                <Trash2 size={16} />
                <span>Hapus Mata Kuliah</span>
              </button>

              <button
                type="button"
                className="action-sheet-item cancel"
                onClick={() => setActiveActionCourse(null)}
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Delete Confirmation Dialog (replaces window.confirm) */}
      {confirmDeleteCourse && (
        <div
          className="modal-overlay"
          onClick={() => setConfirmDeleteCourse(null)}
          style={{ zIndex: 1350 }}
        >
          <div
            className="pf-confirm-card"
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pf-confirm-icon">
              <AlertCircle size={22} />
            </div>
            <h3 className="pf-confirm-title">Hapus Mata Kuliah?</h3>
            <p className="pf-confirm-desc">
              Mata kuliah <strong>{confirmDeleteCourse.course.name}</strong> akan dihapus dari Semester{' '}
              {confirmDeleteCourse.semesterNumber} dan perhitungan IPS/IPK akan diperbarui otomatis.
            </p>
            <div className="pf-confirm-actions">
              <button
                type="button"
                className="pf-confirm-cancel"
                onClick={() => setConfirmDeleteCourse(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="pf-confirm-danger"
                onClick={executeDeleteCourse}
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grade Picker Modal */}
      {gradePickerCourse && (
        <div className="hub-modal-overlay" onClick={() => setGradePickerCourse(null)}>
          <div
            className="hub-modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ padding: '22px' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '14px',
                paddingBottom: '10px',
                borderBottom: '1px solid #F1F5F9'
              }}
            >
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0F172A' }}>
                  Input Nilai Akhir
                </h3>
                <p style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                  {gradePickerCourse.name} &middot; {gradePickerCourse.sks} SKS (Semester{' '}
                  {gradePickerCourse.semesterNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGradePickerCourse(null)}
                aria-label="Tutup"
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  background: '#F1F5F9',
                  border: 'none',
                  color: '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ fontSize: '12px', color: '#475569' }}>
                Pilih nilai huruf yang diperoleh untuk mengkalkulasi IPS &amp; IPK:
              </div>

              <div className="grade-selector-grid">
                {GRADE_OPTIONS.map((opt) => {
                  const isSelected = selectedGradeChoice === opt.letter;
                  return (
                    <button
                      key={opt.letter}
                      type="button"
                      className={`grade-choice-btn ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedGradeChoice(opt.letter)}
                    >
                      <div className="grade-choice-letter">{opt.letter}</div>
                      <div className="grade-choice-point">Bobot {opt.point.toFixed(2)}</div>
                      <div className="grade-choice-desc">{opt.label}</div>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="button"
                  onClick={() => setGradePickerCourse(null)}
                  className="btn-secondary"
                  style={{ flex: 1 }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveGradePicker}
                  className="btn-primary"
                  style={{ flex: 2 }}
                >
                  <Check size={16} /> Simpan &amp; Hitung IPS
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Course Modal */}
      <EditCourseModal
        course={editingCourseObj}
        isOpen={Boolean(editingCourseObj)}
        onClose={() => setEditingCourseObj(null)}
      />

      {/* Modal Tambah Matakuliah / Nilai Baru */}
      {isAddCourseModalOpen && (
        <div className="hub-modal-overlay" onClick={() => setIsAddCourseModalOpen(false)}>
          <div
            className="hub-modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ padding: '22px' }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '14px'
              }}
            >
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0F172A' }}>
                Tambah Nilai Matakuliah
              </h3>
              <button
                type="button"
                onClick={() => setIsAddCourseModalOpen(false)}
                aria-label="Tutup"
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '50%',
                  background: '#F1F5F9',
                  border: 'none',
                  color: '#64748B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={15} />
              </button>
            </div>

            <form
              onSubmit={handleAddManualCourse}
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label">Pilih Semester</label>
                <select
                  className="input-field"
                  value={targetSemester}
                  onChange={(e) => setTargetSemester(Number(e.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((s) => (
                    <option key={s} value={s}>
                      Semester {s} {s === currentActiveSem ? '(Aktif)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label">Nama Mata Kuliah</label>
                <input
                  type="text"
                  placeholder="Contoh: Keamanan Informasi"
                  className="input-field"
                  value={newCourseName}
                  onChange={(e) => setNewCourseName(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label">Jumlah SKS</label>
                  <input
                    type="number"
                    min="1"
                    max="6"
                    className="input-field"
                    value={newCourseSks}
                    onChange={(e) => setNewCourseSks(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label">Nilai Huruf</label>
                  <select
                    className="input-field"
                    value={newCourseGrade}
                    onChange={(e) => setNewCourseGrade(e.target.value)}
                  >
                    {GRADE_OPTIONS.map((g) => (
                      <option key={g.letter} value={g.letter}>
                        {g.letter} (Bobot {g.point})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button type="submit" className="btn-primary" style={{ marginTop: '8px' }}>
                <Check size={16} /> Simpan &amp; Hitung Ulang IPS
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
