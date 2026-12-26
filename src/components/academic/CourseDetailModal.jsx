import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Edit2,
  Trash2,
  Calendar,
  Clock,
  MapPin,
  User,
  CheckCircle2,
  AlertTriangle,
  FileText,
  CheckSquare,
  Award,
  Plus,
  ExternalLink,
  Check
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useApp } from '../../context/AppContext';
import { sanitizeUrl, isSafeExternalUrl } from '../../utils/security';
import { ConfirmDialog } from '../common/ConfirmDialog';
import {
  ATTENDANCE_STATUS_META,
  computeAttendanceStats,
  getDeadlineMeta,
  normalizeNote,
  getFutureDeadlineLocal
} from '../../utils/academicHelpers';

const GRADE_OPTIONS = [
  { letter: 'A', point: 4.0, label: 'Sangat Baik' },
  { letter: 'A-', point: 3.75, label: 'Hampir Sempurna' },
  { letter: 'B+', point: 3.5, label: 'Lebih dari Baik' },
  { letter: 'B', point: 3.0, label: 'Baik' },
  { letter: 'B-', point: 2.75, label: 'Cukup Baik' },
  { letter: 'C+', point: 2.5, label: 'Cukup' },
  { letter: 'C', point: 2.0, label: 'Sedang' },
  { letter: 'D', point: 1.0, label: 'Kurang' },
  { letter: 'E', point: 0.0, label: 'Gagal' }
];

const BRUSH_OPTIONS = ['present', 'permission', 'sick', 'absent', 'unrecorded'];

export default function CourseDetailModal({
  course,
  isOpen,
  onClose,
  onEditCourse
}) {
  const {
    data,
    updateAttendance,
    setCourseGrade,
    addAssignment,
    toggleAssignmentStatus,
    deleteAssignment,
    addCourseNote,
    deleteCourseNote,
    deleteCourse
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState('attendance'); // attendance | tasks | notes | grade
  const [activeBrush, setActiveBrush] = useState('present');
  const [selectedGrade, setSelectedGrade] = useState('A');
  const [confirmState, setConfirmState] = useState(null);

  // Inline Quick Add Task
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: '',
    deadline: getFutureDeadlineLocal(3),
    priority: 'medium',
    description: ''
  });

  // Inline Quick Add Note (Canonical schema: weekNumber, topic, content, materialUrl)
  const [isAddingNote, setIsAddingNote] = useState(false);
  const [noteForm, setNoteForm] = useState({
    weekNumber: 1,
    topic: '',
    content: '',
    materialUrl: ''
  });

  // Sync grade & reset transient form toggles when opened for a course
  useEffect(() => {
    if (!isOpen || !course) return;
    setActiveSubTab('attendance');
    setIsAddingTask(false);
    setIsAddingNote(false);
    setActiveBrush('present');

    if (course.grade?.letter) {
      setSelectedGrade(course.grade.letter);
    } else {
      const sem = data.semesters?.find((s) => s.semesterNumber === (course.semester || 1));
      const semCourse = sem?.courses?.find(
        (c) => c.courseId === course.id || c.name === course.name
      );
      setSelectedGrade(semCourse?.letter || 'A');
    }
  }, [isOpen, course?.id]);

  // Escape key closes cleanly (paused while ConfirmDialog is open so it doesn't close both)
  useEffect(() => {
    if (!isOpen || confirmState) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, confirmState]);

  const currentCourse = useMemo(() => {
    if (!course) return null;
    return data.courses?.find((c) => c.id === course.id) || course;
  }, [data.courses, course]);

  const courseAssignments = useMemo(() => {
    if (!currentCourse) return [];
    const list = (data.assignments || []).filter((a) => a.courseId === currentCourse.id);
    return [...list].sort((a, b) => {
      const aDone = a.status === 'completed';
      const bDone = b.status === 'completed';
      if (aDone !== bDone) return aDone ? 1 : -1;
      return new Date(a.deadline || '2099-12-31') - new Date(b.deadline || '2099-12-31');
    });
  }, [data.assignments, currentCourse]);

  const courseNotes = useMemo(() => {
    if (!currentCourse) return [];
    return (data.courseNotes || [])
      .filter((n) => n.courseId === currentCourse.id)
      .map(normalizeNote);
  }, [data.courseNotes, currentCourse]);

  if (!isOpen || !currentCourse) return null;

  const courseSemester = Number(currentCourse.semester) || 1;
  const stats = computeAttendanceStats(currentCourse);

  const semRecord = data.semesters?.find((s) => s.semesterNumber === courseSemester);
  const existingGradeRecord = semRecord?.courses?.find(
    (c) => c.courseId === currentCourse.id || c.name === currentCourse.name
  );
  const hasRecordedGrade = Boolean(
    currentCourse.grade?.isGraded && currentCourse.grade?.letter && currentCourse.grade.letter !== '-'
  ) || Boolean(
    existingGradeRecord && existingGradeRecord.isGraded !== false && existingGradeRecord.letter && existingGradeRecord.letter !== '-'
  );
  const displayedGrade = currentCourse.grade?.isGraded && currentCourse.grade?.letter && currentCourse.grade.letter !== '-'
    ? { letter: currentCourse.grade.letter, point: Number(currentCourse.grade.point) || 0 }
    : (hasRecordedGrade && existingGradeRecord
        ? { letter: existingGradeRecord.letter, point: Number(existingGradeRecord.point) || 0 }
        : null);

  const handleMeetingTap = (num, currentStatus) => {
    // 1-tap brush application; tapping a cell that already has the active brush resets it cleanly
    const nextStatus =
      activeBrush === 'unrecorded'
        ? 'unrecorded'
        : currentStatus === activeBrush
        ? 'unrecorded'
        : activeBrush;
    updateAttendance(currentCourse.id, num, nextStatus);
  };

  const handleSaveGrade = () => {
    const opt = GRADE_OPTIONS.find((g) => g.letter === selectedGrade) || GRADE_OPTIONS[0];
    setCourseGrade(currentCourse.id, opt.letter, opt.point);
    confetti({ particleCount: 40, spread: 60, origin: { y: 0.72 } });
  };

  const handleCreateTask = (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;

    addAssignment({
      courseId: currentCourse.id,
      courseName: currentCourse.name,
      title: taskForm.title.trim(),
      deadline: taskForm.deadline,
      priority: taskForm.priority,
      description: taskForm.description.trim(),
      semester: courseSemester
    });

    setTaskForm({
      title: '',
      deadline: getFutureDeadlineLocal(3),
      priority: 'medium',
      description: ''
    });
    setIsAddingTask(false);
  };

  const handleCreateNote = (e) => {
    e.preventDefault();
    if (!noteForm.topic.trim()) return;

    addCourseNote({
      courseId: currentCourse.id,
      courseName: currentCourse.name,
      semester: courseSemester,
      weekNumber: Number(noteForm.weekNumber) || 1,
      topic: noteForm.topic.trim(),
      content: noteForm.content.trim(),
      materialUrl: noteForm.materialUrl.trim()
    });

    setNoteForm({
      weekNumber: Math.min(16, (Number(noteForm.weekNumber) || 1) + 1),
      topic: '',
      content: '',
      materialUrl: ''
    });
    setIsAddingNote(false);
  };

  const handleDeleteThisCourse = () => {
    setConfirmState({
      title: 'Hapus Mata Kuliah?',
      description: `Mata kuliah "${currentCourse.name}" beserta jadwal, tugas, dan presensinya akan dihapus.`,
      onConfirm: () => {
        deleteCourse(currentCourse.id);
        setConfirmState(null);
        onClose();
      }
    });
  };

  const pendingTaskCount = courseAssignments.filter((a) => a.status !== 'completed').length;

  return (
    <div
      className="fn-dialog-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="hub-course-title"
    >
      <div
        className="fn-dialog-shell ac-hub-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Sculpted Dynamic Course Header */}
        <div
          className="ac-hub-hero"
          style={{
            background: `linear-gradient(135deg, rgba(15, 23, 42, 0.24) 0%, rgba(15, 23, 42, 0.62) 100%), ${currentCourse.color || '#1665D8'}`
          }}
        >
          <div className="ac-hub-hero-top">
            <div className="ac-hub-pill-meta">
              <span>{currentCourse.code || 'MK'}</span>
              <span>·</span>
              <span>{currentCourse.sks || 3} SKS</span>
              <span>·</span>
              <span>Semester {courseSemester}</span>
            </div>

            <div className="ac-hub-top-actions">
              <button
                type="button"
                className="ac-hub-hero-btn"
                onClick={() => {
                  onClose();
                  onEditCourse(currentCourse);
                }}
                title="Edit mata kuliah"
              >
                <Edit2 size={13} />
                <span>Edit</span>
              </button>
              <button
                type="button"
                className="ac-hub-hero-btn icon-only danger"
                onClick={handleDeleteThisCourse}
                title="Hapus mata kuliah"
                aria-label="Hapus mata kuliah"
              >
                <Trash2 size={14} />
              </button>
              <button
                type="button"
                className="ac-hub-hero-btn icon-only"
                onClick={onClose}
                title="Tutup (Esc)"
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <h2 id="hub-course-title" className="ac-hub-title">
            {currentCourse.name}
          </h2>

          <div className="ac-hub-meta-strip">
            <span>
              <Clock size={13} />
              {currentCourse.dayOfWeek}, {currentCourse.startTime}–{currentCourse.endTime}
            </span>
            <span>
              <MapPin size={13} />
              {currentCourse.room || 'Ruang Kuliah'}
            </span>
            <span>
              <User size={13} />
              {currentCourse.lecturer || 'Dosen Pengampu'}
            </span>
          </div>
        </div>

        {/* 2. Pinned 4-Column Equal Hub Tabs (Zero Clipping & Zero Horizontal Scrollbar) */}
        <div className="ac-hub-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'attendance'}
            className={`ac-hub-tab-btn ${activeSubTab === 'attendance' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('attendance')}
          >
            <Calendar size={13} />
            <span>Presensi</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'tasks'}
            className={`ac-hub-tab-btn ${activeSubTab === 'tasks' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('tasks')}
          >
            <CheckSquare size={13} />
            <span>Tugas</span>
            {pendingTaskCount > 0 && (
              <span className="ac-hub-tab-cnt">{pendingTaskCount}</span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'notes'}
            className={`ac-hub-tab-btn ${activeSubTab === 'notes' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('notes')}
          >
            <FileText size={13} />
            <span>Catatan</span>
            {courseNotes.length > 0 && (
              <span className="ac-hub-tab-cnt">{courseNotes.length}</span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'grade'}
            className={`ac-hub-tab-btn ${activeSubTab === 'grade' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('grade')}
          >
            <Award size={13} />
            <span>Nilai</span>
          </button>
        </div>

        {/* 3. Scrollable Precision Body */}
        <div className="fn-modal-body">
          {/* TAB 1: PRESENSI (1-Tap Status Brush + Consistent UAS Formula) */}
          {activeSubTab === 'attendance' && (
            <>
              <div className="ac-att-hero-card">
                <div className="ac-att-hero-top">
                  <div>
                    <div className="ac-pulse-lbl">Tingkat Kehadiran</div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '3px' }}>
                      <span
                        className="ac-att-rate-big"
                        style={{
                          color: stats.isDisqualified
                            ? '#DC2626'
                            : stats.isNearDanger
                            ? '#D97706'
                            : '#059669'
                        }}
                      >
                        {stats.currentRate}%
                      </span>
                      <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>
                        {stats.totalMeetingsRecorded}/16 pertemuan tercatat
                      </span>
                    </div>
                  </div>

                  <span
                    className={`ac-alpa-quota-pill ${
                      stats.isDisqualified ? 'danger' : stats.isNearDanger ? 'warn' : 'safe'
                    }`}
                  >
                    {stats.isDisqualified ? (
                      <>
                        <AlertTriangle size={12} />
                        <span>Terancam Tidak UAS</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={12} />
                        <span>Sisa {stats.remainingAlpaAllowance}× jatah alpa</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="ac-att-stats-4">
                  <div className="ac-att-stat-box">
                    <strong style={{ color: '#059669' }}>{stats.presentCount}</strong>
                    <span>Hadir</span>
                  </div>
                  <div className="ac-att-stat-box">
                    <strong style={{ color: '#1665D8' }}>{stats.permCount}</strong>
                    <span>Izin</span>
                  </div>
                  <div className="ac-att-stat-box">
                    <strong style={{ color: '#D97706' }}>{stats.sickCount}</strong>
                    <span>Sakit</span>
                  </div>
                  <div className="ac-att-stat-box">
                    <strong style={{ color: '#DC2626' }}>{stats.absentCount}</strong>
                    <span>Alpa</span>
                  </div>
                </div>
              </div>

              {/* 1-Tap Status Brush */}
              <div className="ac-brush-wrap">
                <div className="ac-brush-head">
                  <span>Mode Ketuk (1-Tap)</span>
                  <span>Pilih status lalu ketuk pertemuan</span>
                </div>
                <div className="ac-brush-row">
                  {BRUSH_OPTIONS.map((key) => {
                    const meta = ATTENDANCE_STATUS_META[key];
                    const isActive = activeBrush === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`ac-brush-btn ${isActive ? 'active' : ''}`}
                        style={{
                          '--brush-color': meta.color,
                          '--brush-bg': meta.bg
                        }}
                        onClick={() => setActiveBrush(key)}
                      >
                        <span className="ac-brush-dot" style={{ backgroundColor: meta.color }} />
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 16 Meetings Grid */}
              <div className="ac-meetings-grid cols-8">
                {Array.from({ length: 16 }, (_, i) => i + 1).map((num) => {
                  const rec = stats.recorded.find((a) => Number(a.meeting) === num);
                  const st = rec?.status || 'unrecorded';
                  const stMeta = ATTENDANCE_STATUS_META[st] || ATTENDANCE_STATUS_META.unrecorded;

                  return (
                    <button
                      key={num}
                      type="button"
                      className={`ac-meeting-cell ${st}`}
                      onClick={() => handleMeetingTap(num, st)}
                      title={`Pertemuan ${num}: ${st === 'unrecorded' ? 'Belum diisi' : stMeta.label}`}
                    >
                      <strong>P-{num}</strong>
                      <span>{st === 'unrecorded' ? 'Belum' : stMeta.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 2: TUGAS KULIAH */}
          {activeSubTab === 'tasks' && (
            <>
              <div className="ac-filter-bar">
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748B' }}>
                  {courseAssignments.filter((a) => a.status === 'completed').length} dari{' '}
                  {courseAssignments.length} tugas selesai
                </span>
                <button
                  type="button"
                  className={isAddingTask ? 'fn-outline-btn' : 'fn-primary-btn'}
                  style={{ height: '32px', padding: '0 12px', fontSize: '12px' }}
                  onClick={() => setIsAddingTask((p) => !p)}
                >
                  <Plus size={13} />
                  <span>{isAddingTask ? 'Tutup Form' : 'Tambah Tugas'}</span>
                </button>
              </div>

              {isAddingTask && (
                <form
                  onSubmit={handleCreateTask}
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #DBEAFE',
                    borderRadius: '14px',
                    padding: '13px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <input
                    type="text"
                    required
                    placeholder="Judul tugas (cth: Laporan Praktikum Modul 3)"
                    className="fn-input"
                    value={taskForm.title}
                    onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  />
                  <div className="fn-form-row-2">
                    <div className="fn-field">
                      <label className="fn-field-label">Tenggat</label>
                      <input
                        type="datetime-local"
                        required
                        className="fn-input"
                        value={taskForm.deadline}
                        onChange={(e) => setTaskForm({ ...taskForm, deadline: e.target.value })}
                      />
                    </div>
                    <div className="fn-field">
                      <label className="fn-field-label">Prioritas</label>
                      <select
                        className="fn-input"
                        value={taskForm.priority}
                        onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                      >
                        <option value="high">Tinggi (Mendesak)</option>
                        <option value="medium">Sedang</option>
                        <option value="low">Santai</option>
                      </select>
                    </div>
                  </div>
                  <input
                    type="text"
                    placeholder="Catatan singkat pengerjaan (opsional)"
                    className="fn-input"
                    value={taskForm.description}
                    onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button
                      type="button"
                      className="fn-outline-btn"
                      onClick={() => setIsAddingTask(false)}
                    >
                      Batal
                    </button>
                    <button type="submit" className="fn-primary-btn">
                      <Check size={14} />
                      <span>Simpan Tugas</span>
                    </button>
                  </div>
                </form>
              )}

              {courseAssignments.length === 0 ? (
                <div className="fn-bills-empty compact">
                  <div className="fn-bills-empty-icon">
                    <CheckSquare size={20} />
                  </div>
                  <h4>Belum Ada Tugas</h4>
                  <p>Semua tugas untuk mata kuliah ini sudah beres atau belum ada jadwal tugas baru.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  {courseAssignments.map((asg) => {
                    const isCompleted = asg.status === 'completed';
                    const dl = getDeadlineMeta(asg.deadline, isCompleted);

                    return (
                      <div
                        key={asg.id}
                        className={`ac-task-card ${isCompleted ? 'is-done' : `tone-${dl.tone}`}`}
                      >
                        <button
                          type="button"
                          className={`ac-task-check ${isCompleted ? 'checked' : ''}`}
                          onClick={() => toggleAssignmentStatus(asg.id)}
                          aria-label={isCompleted ? 'Tandai belum selesai' : 'Tandai selesai'}
                        >
                          {isCompleted && <Check size={13} strokeWidth={3} />}
                        </button>

                        <div className="ac-task-body">
                          <div className="ac-task-top">
                            <h4 className="ac-task-title">{asg.title}</h4>
                            <span className={`priority-tag ${asg.priority}`}>
                              {asg.priority === 'high'
                                ? 'Tinggi'
                                : asg.priority === 'medium'
                                ? 'Sedang'
                                : 'Santai'}
                            </span>
                          </div>

                          {asg.description && <p className="ac-task-desc">{asg.description}</p>}

                          <div className="ac-task-foot">
                            <span className={`ac-deadline-pill ${dl.tone}`}>
                              <Clock size={11} />
                              <span>
                                {isCompleted ? `Selesai · ${dl.formatted}` : `${dl.label} · ${dl.formatted}`}
                              </span>
                            </span>
                            <button
                              type="button"
                              className="fn-icon-del-btn"
                              onClick={() => {
                                setConfirmState({
                                  title: 'Hapus Tugas?',
                                  description: `Tugas "${asg.title}" akan dihapus permanen.`,
                                  onConfirm: () => {
                                    deleteAssignment(asg.id);
                                    setConfirmState(null);
                                  }
                                });
                              }}
                              title="Hapus tugas"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB 3: CATATAN MATERI (Canonical Schema: weekNumber, topic, content, materialUrl) */}
          {activeSubTab === 'notes' && (
            <>
              <div className="ac-filter-bar">
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748B' }}>
                  {courseNotes.length} catatan tersimpan
                </span>
                <button
                  type="button"
                  className={isAddingNote ? 'fn-outline-btn' : 'fn-primary-btn'}
                  style={{ height: '32px', padding: '0 12px', fontSize: '12px' }}
                  onClick={() => setIsAddingNote((p) => !p)}
                >
                  <Plus size={13} />
                  <span>{isAddingNote ? 'Tutup Form' : 'Tulis Catatan'}</span>
                </button>
              </div>

              {isAddingNote && (
                <form
                  onSubmit={handleCreateNote}
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #DBEAFE',
                    borderRadius: '14px',
                    padding: '13px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div className="fn-qa-note-row">
                    <div className="fn-field">
                      <label className="fn-field-label">Minggu</label>
                      <input
                        type="number"
                        min="1"
                        max="16"
                        className="fn-input"
                        value={noteForm.weekNumber}
                        onChange={(e) => setNoteForm({ ...noteForm, weekNumber: e.target.value })}
                      />
                    </div>
                    <div className="fn-field">
                      <label className="fn-field-label">Topik Materi</label>
                      <input
                        type="text"
                        required
                        placeholder="cth: Rangkuman Normalisasi Basis Data"
                        className="fn-input"
                        value={noteForm.topic}
                        onChange={(e) => setNoteForm({ ...noteForm, topic: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="fn-field">
                    <label className="fn-field-label">Ringkasan Materi</label>
                    <textarea
                      placeholder="Catat poin penting materi atau rangkuman ujian..."
                      className="fn-input fn-qa-textarea tall"
                      value={noteForm.content}
                      onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                    />
                  </div>
                  <div className="fn-field">
                    <label className="fn-field-label">
                      <span>Tautan Drive / Materi</span>
                      <span className="fn-field-optional">Opsional</span>
                    </label>
                    <input
                      type="url"
                      placeholder="https://drive.google.com/..."
                      className="fn-input"
                      value={noteForm.materialUrl}
                      onChange={(e) => setNoteForm({ ...noteForm, materialUrl: e.target.value })}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button
                      type="button"
                      className="fn-outline-btn"
                      onClick={() => setIsAddingNote(false)}
                    >
                      Batal
                    </button>
                    <button type="submit" className="fn-primary-btn">
                      <Check size={14} />
                      <span>Simpan Catatan</span>
                    </button>
                  </div>
                </form>
              )}

              {courseNotes.length === 0 ? (
                <div className="fn-bills-empty compact">
                  <div className="fn-bills-empty-icon">
                    <FileText size={20} />
                  </div>
                  <h4>Belum Ada Catatan</h4>
                  <p>Simpan ringkasan materi atau link Drive pertemuan agar mudah dicari saat UTS/UAS.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {courseNotes.map((n) => (
                    <div key={n.id} className="ac-note-card">
                      <div className="ac-note-head">
                        <div className="ac-note-badges">
                          <span className="ac-note-week-pill">Minggu {n.weekNumber}</span>
                        </div>
                        <button
                          type="button"
                          className="fn-icon-del-btn"
                          onClick={() => {
                            setConfirmState({
                              title: 'Hapus Catatan?',
                              description: `Catatan "${n.topic}" akan dihapus permanen.`,
                              onConfirm: () => {
                                deleteCourseNote(n.id);
                                setConfirmState(null);
                              }
                            });
                          }}
                          title="Hapus catatan"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <h4 className="ac-note-title">{n.topic}</h4>

                      {n.content && <p className="ac-note-preview">{n.content}</p>}

                      {isSafeExternalUrl(n.materialUrl) && (
                        <div className="ac-note-foot">
                          <a
                            href={sanitizeUrl(n.materialUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ac-drive-link"
                          >
                            <ExternalLink size={12} />
                            <span>Buka Folder / Drive Materi</span>
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* TAB 4: NILAI AKHIR & IPS */}
          {activeSubTab === 'grade' && (
            <>
              <div className="fn-qa-info-strip">
                <Award size={15} style={{ flexShrink: 0 }} />
                <span>
                  Nilai akhir otomatis disinkronkan ke <strong>Semester {courseSemester}</strong> dan langsung menghitung <strong>IPS &amp; IPK Kumulatif</strong>.
                </span>
              </div>

              <div className="ac-att-hero-card">
                <div className="ac-att-hero-top" style={{ alignItems: 'center' }}>
                  <div>
                    <div className="ac-pulse-lbl">Nilai Tercatat</div>
                    <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>
                      Bobot <strong>{currentCourse.sks || 3} SKS</strong> · Semester{' '}
                      <strong>{courseSemester}</strong>
                    </div>
                  </div>
                  {displayedGrade ? (
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '5px' }}>
                      <span style={{ fontSize: '28px', fontWeight: 800, color: '#1665D8' }}>
                        {displayedGrade.letter}
                      </span>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748B' }}>
                        ({Number(displayedGrade.point).toFixed(2)})
                      </span>
                    </div>
                  ) : (
                    <span className="ac-alpa-quota-pill warn">Belum Dinilai</span>
                  )}
                </div>
              </div>

              <div className="fn-field">
                <label className="fn-field-label">Pilih Nilai Akhir</label>
                <div className="grade-selector-grid">
                  {GRADE_OPTIONS.map((opt) => {
                    const isSelected = selectedGrade === opt.letter;
                    return (
                      <button
                        key={opt.letter}
                        type="button"
                        className={`grade-choice-btn ${isSelected ? 'selected' : ''}`}
                        onClick={() => setSelectedGrade(opt.letter)}
                      >
                        <div className="grade-choice-letter">{opt.letter}</div>
                        <div className="grade-choice-point">{opt.point.toFixed(2)}</div>
                        <div className="grade-choice-desc">{opt.label}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                className="fn-primary-btn"
                style={{ width: '100%', justifyContent: 'center', height: '42px' }}
                onClick={handleSaveGrade}
              >
                <CheckCircle2 size={15} />
                <span>Simpan Nilai &amp; Sinkronkan ke IPS</span>
              </button>
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
