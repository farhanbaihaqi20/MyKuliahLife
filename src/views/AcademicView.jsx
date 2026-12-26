import React, { useState, useEffect, useMemo } from 'react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { useApp } from '../context/AppContext';
import {
  Calendar,
  CheckSquare,
  BookOpen,
  FileText,
  AlertTriangle,
  Plus,
  ExternalLink,
  Trash2,
  GraduationCap,
  ChevronDown,
  X,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  User,
  Edit2,
  MoreVertical,
  Search,
  Sparkles,
  BookMarked
} from 'lucide-react';
import confetti from 'canvas-confetti';
import SwipeableItem from '../components/common/SwipeableItem';
import CourseDetailModal from '../components/academic/CourseDetailModal';
import EditCourseModal from '../components/academic/EditCourseModal';
import { MascotEmptyState } from '../components/common/MascotEmptyState';
import { sanitizeUrl, isSafeExternalUrl } from '../utils/security';
import {
  ATTENDANCE_STATUS_META,
  computeAttendanceStats,
  getDeadlineMeta,
  normalizeNote,
  getFutureDeadlineLocal
} from '../utils/academicHelpers';

const BRUSH_OPTIONS = ['present', 'permission', 'sick', 'absent', 'unrecorded'];

export const AcademicView = () => {
  const {
    data,
    activeSemester,
    unlockedSemesters,
    viewSemester,
    setViewSemester,
    changeActiveSemester,
    unlockNewSemester,
    addAssignment,
    editAssignment,
    toggleAssignmentStatus,
    deleteAssignment,
    updateAttendance,
    addCourse,
    deleteCourse,
    editCourseNote,
    deleteCourseNote,
    setIsQuickAddOpen,
    setQuickAddType,
    academicTab,
    setAcademicTab
  } = useApp();

  const indonesianDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const todayDayName = indonesianDays[new Date().getDay()];
  const days = ['Semua', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const dayShortLabel = {
    Semua: 'Semua',
    Senin: 'Sen',
    Selasa: 'Sel',
    Rabu: 'Rab',
    Kamis: 'Kam',
    Jumat: 'Jum',
    Sabtu: 'Sab',
    Minggu: 'Min'
  };

  // Jadwal state
  const [selectedDay, setSelectedDay] = useState(todayDayName);

  // Semester Picker & Course modals
  const [confirmState, setConfirmState] = useState(null);
  const [isSemesterPickerOpen, setIsSemesterPickerOpen] = useState(false);
  const [selectedCourseForDetail, setSelectedCourseForDetail] = useState(null);
  const [selectedCourseForEdit, setSelectedCourseForEdit] = useState(null);
  const [selectedCourseForAction, setSelectedCourseForAction] = useState(null);
  const [isAddCourseModalOpen, setIsAddCourseModalOpen] = useState(false);

  const [courseForm, setCourseForm] = useState({
    name: '',
    code: '',
    sks: 3,
    lecturer: '',
    room: '',
    dayOfWeek: 'Senin',
    startTime: '08:00',
    endTime: '10:30',
    color: '#1665D8',
    semester: viewSemester
  });

  // Tugas state (Inline Quick-Add + Filters + Edit Modal)
  const [taskStatusFilter, setTaskStatusFilter] = useState('active'); // 'active' | 'completed' | 'all'
  const [taskCourseFilter, setTaskCourseFilter] = useState('all');
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskCourseId, setQuickTaskCourseId] = useState('');
  const [quickTaskDays, setQuickTaskDays] = useState(3); // 1 | 3 | 7
  const [editingTask, setEditingTask] = useState(null);
  const [editTaskForm, setEditTaskForm] = useState({
    title: '',
    courseId: '',
    deadline: '',
    priority: 'medium',
    description: ''
  });

  // Presensi state (1-Tap Status Brush)
  const [activeBrush, setActiveBrush] = useState('present');

  // Catatan state (Search + Course Filter + Reader/Editor Modal)
  const [noteSearch, setNoteSearch] = useState('');
  const [noteCourseFilter, setNoteCourseFilter] = useState('all');
  const [editingNote, setEditingNote] = useState(null);
  const [editNoteForm, setEditNoteForm] = useState({
    weekNumber: 1,
    topic: '',
    content: '',
    materialUrl: ''
  });

  // Semesters calculation
  const currentActiveSem = activeSemester || data.profile?.semester || 1;
  const existingCourseSemesters = (data.courses || []).map((c) => c.semester || 1);
  const existingGradeSemesters = (data.semesters || []).map((s) => s.semesterNumber || 1);
  const unlocked = unlockedSemesters || data.unlockedSemesters || [currentActiveSem];
  const highestSemester = Math.max(
    currentActiveSem,
    ...existingCourseSemesters,
    ...existingGradeSemesters,
    ...unlocked,
    1
  );
  const availableSemesters = Array.from({ length: highestSemester }, (_, i) => i + 1);

  // Scoped data for viewSemester
  const semesterCourses = useMemo(
    () => (data.courses || []).filter((c) => (c.semester || 1) === viewSemester),
    [data.courses, viewSemester]
  );

  const courseById = useMemo(() => {
    const map = {};
    semesterCourses.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [semesterCourses]);

  const totalSemesterSks = useMemo(
    () => semesterCourses.reduce((sum, c) => sum + (Number(c.sks) || 0), 0),
    [semesterCourses]
  );
  const isCurrentActive = viewSemester === activeSemester;
  const isArchived = viewSemester < activeSemester;

  // Keep inline quick-add course default valid
  useEffect(() => {
    if (semesterCourses.length > 0) {
      if (!semesterCourses.some((c) => c.id === quickTaskCourseId)) {
        setQuickTaskCourseId(semesterCourses[0].id);
      }
    } else {
      setQuickTaskCourseId('');
    }
  }, [semesterCourses, quickTaskCourseId]);

  // Escape key closes inline AcademicView modals cleanly
  useEffect(() => {
    const hasModal =
      isAddCourseModalOpen ||
      isSemesterPickerOpen ||
      Boolean(editingTask) ||
      Boolean(editingNote) ||
      Boolean(selectedCourseForAction);
    if (!hasModal) return undefined;

    const onKey = (e) => {
      if (e.key === 'Escape') {
        setIsAddCourseModalOpen(false);
        setIsSemesterPickerOpen(false);
        setEditingTask(null);
        setEditingNote(null);
        setSelectedCourseForAction(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isAddCourseModalOpen, isSemesterPickerOpen, editingTask, editingNote, selectedCourseForAction]);

  // Filtered Courses for Jadwal + per-day class counts (avoids blind-tapping empty days)
  const courseCountByDay = useMemo(() => {
    const counts = { Semua: semesterCourses.length };
    semesterCourses.forEach((c) => {
      const key = c.dayOfWeek?.trim().toLowerCase();
      if (!key) return;
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [semesterCourses]);

  const filteredCourses = useMemo(() => {
    if (selectedDay === 'Semua') return semesterCourses;
    return semesterCourses.filter(
      (c) => c.dayOfWeek?.trim().toLowerCase() === selectedDay.toLowerCase()
    );
  }, [semesterCourses, selectedDay]);

  // Today's Courses for Presensi 1-Tap Check-In
  const todayCourses = useMemo(
    () =>
      semesterCourses.filter(
        (c) => c.dayOfWeek?.trim().toLowerCase() === todayDayName.toLowerCase()
      ),
    [semesterCourses, todayDayName]
  );

  // Semester Assignments + Urgency Sorting + Pulse Stats
  const semesterAssignments = useMemo(
    () => (data.assignments || []).filter((a) => (a.semester || 1) === viewSemester),
    [data.assignments, viewSemester]
  );

  const taskStats = useMemo(() => {
    const total = semesterAssignments.length;
    const completed = semesterAssignments.filter((a) => a.status === 'completed').length;
    const active = total - completed;
    const urgent = semesterAssignments.filter(
      (a) => a.status !== 'completed' && getDeadlineMeta(a.deadline, false).isUrgent
    ).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, active, urgent, pct };
  }, [semesterAssignments]);

  const filteredAssignments = useMemo(() => {
    return [...semesterAssignments]
      .filter((a) => {
        const done = a.status === 'completed';
        if (taskStatusFilter === 'active' && done) return false;
        if (taskStatusFilter === 'completed' && !done) return false;
        if (taskCourseFilter !== 'all' && a.courseId !== taskCourseFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const aDone = a.status === 'completed';
        const bDone = b.status === 'completed';
        if (aDone !== bDone) return aDone ? 1 : -1;
        return new Date(a.deadline || '2099-12-31') - new Date(b.deadline || '2099-12-31');
      });
  }, [semesterAssignments, taskStatusFilter, taskCourseFilter]);

  // Attendance Overview Stats
  const attendanceOverview = useMemo(() => {
    let safeCount = 0;
    let warnCount = 0;
    let dangerCount = 0;
    semesterCourses.forEach((c) => {
      const st = computeAttendanceStats(c);
      if (st.isDisqualified) dangerCount += 1;
      else if (st.isNearDanger) warnCount += 1;
      else safeCount += 1;
    });
    return { safeCount, warnCount, dangerCount };
  }, [semesterCourses]);

  // Semester Notes (Normalized for full sync with Hub Matkul)
  const semesterNotes = useMemo(
    () =>
      (data.courseNotes || [])
        .filter((n) => (n.semester || 1) === viewSemester)
        .map(normalizeNote),
    [data.courseNotes, viewSemester]
  );

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    return semesterNotes.filter((n) => {
      if (noteCourseFilter !== 'all' && n.courseId !== noteCourseFilter) return false;
      if (!q) return true;
      return (
        (n.topic || '').toLowerCase().includes(q) ||
        (n.content || '').toLowerCase().includes(q) ||
        (n.courseName || '').toLowerCase().includes(q)
      );
    });
  }, [semesterNotes, noteCourseFilter, noteSearch]);

  // Handlers
  const handleOpenAddCourse = () => {
    setCourseForm((prev) => ({
      ...prev,
      semester: viewSemester,
      dayOfWeek: selectedDay !== 'Semua' ? selectedDay : 'Senin'
    }));
    setIsAddCourseModalOpen(true);
  };

  const handleSaveCourse = (e) => {
    e.preventDefault();
    if (!courseForm.name.trim()) return;

    addCourse({
      name: courseForm.name.trim(),
      code: courseForm.code.trim() || 'MK',
      sks: Number(courseForm.sks) || 3,
      lecturer: courseForm.lecturer.trim() || 'Dosen Pengampu',
      room: courseForm.room.trim() || 'Ruang Kuliah',
      dayOfWeek: courseForm.dayOfWeek,
      startTime: courseForm.startTime || '08:00',
      endTime: courseForm.endTime || '10:30',
      color: courseForm.color || '#1665D8',
      semester: Number(courseForm.semester) || viewSemester
    });

    confetti({ particleCount: 35, spread: 55, origin: { y: 0.8 } });
    setIsAddCourseModalOpen(false);
    setCourseForm({
      name: '',
      code: '',
      sks: 3,
      lecturer: '',
      room: '',
      dayOfWeek: 'Senin',
      startTime: '08:00',
      endTime: '10:30',
      color: '#1665D8',
      semester: viewSemester
    });
  };

  const handleQuickAddTask = (e) => {
    e.preventDefault();
    if (!quickTaskTitle.trim() || semesterCourses.length === 0) return;

    const targetCourse =
      semesterCourses.find((c) => c.id === quickTaskCourseId) || semesterCourses[0];

    addAssignment({
      courseId: targetCourse.id,
      courseName: targetCourse.name,
      semester: viewSemester,
      title: quickTaskTitle.trim(),
      description: '',
      deadline: getFutureDeadlineLocal(quickTaskDays),
      priority: quickTaskDays <= 1 ? 'high' : 'medium'
    });

    setQuickTaskTitle('');
    if (taskStatusFilter === 'completed') setTaskStatusFilter('active');
    confetti({ particleCount: 24, spread: 45, origin: { y: 0.78 } });
  };

  const openEditTask = (asg) => {
    setEditingTask(asg);
    setEditTaskForm({
      title: asg.title || '',
      courseId: asg.courseId || semesterCourses[0]?.id || '',
      deadline: (asg.deadline || getFutureDeadlineLocal(3)).slice(0, 16),
      priority: asg.priority || 'medium',
      description: asg.description || ''
    });
  };

  const handleSaveEditTask = (e) => {
    e.preventDefault();
    if (!editingTask || !editTaskForm.title.trim()) return;
    const matchedCourse = semesterCourses.find((c) => c.id === editTaskForm.courseId);

    editAssignment(editingTask.id, {
      title: editTaskForm.title.trim(),
      courseId: editTaskForm.courseId || editingTask.courseId,
      courseName: matchedCourse?.name || editingTask.courseName,
      deadline: editTaskForm.deadline,
      priority: editTaskForm.priority,
      description: editTaskForm.description.trim()
    });
    setEditingTask(null);
  };

  const openEditNote = (note) => {
    const norm = normalizeNote(note);
    setEditingNote(norm);
    setEditNoteForm({
      weekNumber: norm.weekNumber,
      topic: norm.topic,
      content: norm.content,
      materialUrl: norm.materialUrl
    });
  };

  const handleSaveEditNote = (e) => {
    e.preventDefault();
    if (!editingNote || !editNoteForm.topic.trim()) return;
    editCourseNote(editingNote.id, {
      weekNumber: Number(editNoteForm.weekNumber) || 1,
      topic: editNoteForm.topic.trim(),
      content: editNoteForm.content.trim(),
      materialUrl: editNoteForm.materialUrl.trim() || null
    });
    setEditingNote(null);
  };

  const handleAttendanceCellTap = (courseId, meetingNum, currentStatus) => {
    const nextStatus =
      activeBrush === 'unrecorded'
        ? 'unrecorded'
        : currentStatus === activeBrush
        ? 'unrecorded'
        : activeBrush;
    updateAttendance(courseId, meetingNum, nextStatus);
  };

  const handleDeleteNote = (noteId, topic) => {
    setConfirmState({
      title: 'Hapus Catatan?',
      description: `Catatan "${topic}" akan dihapus permanen.`,
      onConfirm: () => {
        deleteCourseNote(noteId);
        setConfirmState(null);
      }
    });
  };

  const desktopMeta = {
    schedule: {
      title: 'Jadwal Kuliah',
      desc: `Semester ${viewSemester} · ${semesterCourses.length} mata kuliah · ${totalSemesterSks} SKS`
    },
    assignments: {
      title: 'Tugas Kuliah',
      desc:
        taskStats.active > 0
          ? `${taskStats.active} tugas aktif · ${taskStats.urgent} mendesak`
          : `Semua tugas Semester ${viewSemester} selesai`
    },
    attendance: {
      title: 'Presensi 16×',
      desc: `${attendanceOverview.safeCount} matkul aman UAS · Ketuk 1× dengan mode status aktif`
    },
    notes: {
      title: 'Catatan Materi',
      desc: `${semesterNotes.length} catatan kuliah tersimpan di Semester ${viewSemester}`
    }
  }[academicTab] || { title: 'Akademik', desc: `Semester ${viewSemester}` };

  return (
    <div className="main-content ac-root" style={{ paddingTop: '14px' }}>
      {/* Mobile Semester Switcher Card (< 1024px) */}
      <div
        className="ac-mobile-semester-card"
        onClick={() => setIsSemesterPickerOpen(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsSemesterPickerOpen(true);
          }
        }}
      >
        <div className="ac-sem-left">
          <div className={`ac-sem-ico ${isCurrentActive ? '' : 'muted'}`}>
            <GraduationCap size={20} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="ac-sem-title-row">
              <span className="ac-sem-title">Semester {viewSemester}</span>
              {isCurrentActive ? (
                <span className="ac-sem-badge active">
                  <span className="ac-sem-dot" />
                  Aktif
                </span>
              ) : isArchived ? (
                <span className="ac-sem-badge archived">Arsip</span>
              ) : (
                <span className="ac-sem-badge upcoming">Mendatang</span>
              )}
            </div>
            <div className="ac-sem-sub">
              {semesterCourses.length} Mata Kuliah · {totalSemesterSks} SKS
            </div>
          </div>
        </div>

        <span className="ac-sem-switch-pill">
          <span>Ganti</span>
          <ChevronDown size={14} />
        </span>
      </div>

      {/* Mobile 4-Tab Bar (< 1024px; hidden on Desktop where Sidebar navigates) */}
      <div className="ac-mobile-tabs" role="tablist" aria-label="Menu Akademik">
        <button
          type="button"
          role="tab"
          aria-selected={academicTab === 'schedule'}
          className={`ac-mobile-tab-btn ${academicTab === 'schedule' ? 'active' : ''}`}
          onClick={() => setAcademicTab('schedule')}
        >
          <Calendar size={13} />
          <span>Jadwal</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={academicTab === 'assignments'}
          className={`ac-mobile-tab-btn ${academicTab === 'assignments' ? 'active' : ''}`}
          onClick={() => setAcademicTab('assignments')}
        >
          <CheckSquare size={13} />
          <span>Tugas</span>
          {taskStats.active > 0 && <span className="ac-tab-cnt">{taskStats.active}</span>}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={academicTab === 'attendance'}
          className={`ac-mobile-tab-btn ${academicTab === 'attendance' ? 'active' : ''}`}
          onClick={() => setAcademicTab('attendance')}
        >
          <BookOpen size={13} />
          <span>Presensi</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={academicTab === 'notes'}
          className={`ac-mobile-tab-btn ${academicTab === 'notes' ? 'active' : ''}`}
          onClick={() => setAcademicTab('notes')}
        >
          <FileText size={13} />
          <span>Catatan</span>
        </button>
      </div>

      {/* Desktop Contextual Header (>= 1024px — Zero Duplicate 4-Tab Bar) */}
      <div className="fn-desktop-header ac-desktop-head">
        <div className="fn-desktop-header-text">
          <h2>{desktopMeta.title}</h2>
          <p>{desktopMeta.desc}</p>
        </div>
        <div className="fn-desktop-header-actions">
          <button
            type="button"
            className="ac-sem-desktop-btn"
            onClick={() => setIsSemesterPickerOpen(true)}
            title="Ganti semester perkuliahan"
          >
            <GraduationCap size={15} />
            <span>
              Semester {viewSemester} {isCurrentActive ? '· Aktif' : isArchived ? '· Arsip' : ''}
            </span>
            <ChevronDown size={14} />
          </button>

          {academicTab === 'schedule' && (
            <button type="button" className="fn-primary-btn" onClick={handleOpenAddCourse}>
              <Plus size={15} />
              <span>Tambah Matkul</span>
            </button>
          )}
          {academicTab === 'assignments' && (
            <button
              type="button"
              className="fn-primary-btn"
              onClick={() => {
                setQuickAddType('assignment');
                setIsQuickAddOpen(true);
              }}
            >
              <Plus size={15} />
              <span>Tambah Tugas</span>
            </button>
          )}
          {academicTab === 'notes' && (
            <button
              type="button"
              className="fn-primary-btn"
              onClick={() => {
                setQuickAddType('note');
                setIsQuickAddOpen(true);
              }}
            >
              <Plus size={15} />
              <span>Tulis Catatan</span>
            </button>
          )}
        </div>
      </div>

      {/* =====================================================================
          1. JADWAL KULIAH (Polished Cards, Lucide Icons, Consistent Attendance)
          ===================================================================== */}
      {academicTab === 'schedule' && (
        <div className="ac-section-stack">
          {/* Mobile Section Header */}
          <div className="ac-sched-head ac-mobile-only-cta">
            <div className="ac-sched-title-wrap">
              <h3 className="ac-sched-title">Jadwal Kuliah</h3>
              <p className="ac-sched-sub">
                Semester {viewSemester} · {semesterCourses.length} matkul · {totalSemesterSks} SKS
              </p>
            </div>
            <button
              type="button"
              className="ac-sched-add-btn"
              onClick={handleOpenAddCourse}
              aria-label="Tambah Mata Kuliah"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>Matkul</span>
            </button>
          </div>

          {/* 100% Visible Weekday Segmented Strip (Zero Clipping, Count Indicators) */}
          <div className="ac-day-strip" role="tablist" aria-label="Filter hari kuliah">
            {days.map((d) => {
              const isSelected = selectedDay === d;
              const isToday = d === todayDayName;
              const count = d === 'Semua' ? courseCountByDay.Semua : courseCountByDay[d.toLowerCase()] || 0;
              const ariaText =
                d === 'Semua'
                  ? `Semua hari, ${count} mata kuliah`
                  : `${d}${isToday ? ' (Hari Ini)' : ''}, ${count} mata kuliah`;
              return (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={ariaText}
                  title={ariaText}
                  className={`ac-day-btn ${d === 'Semua' ? 'is-all' : ''} ${isSelected ? 'active' : ''} ${isToday ? 'is-today' : ''} ${count === 0 ? 'is-empty' : ''}`}
                  onClick={() => setSelectedDay(d)}
                >
                  {isToday && <span className="ac-day-today-dot" aria-hidden="true" />}
                  <span className="ac-day-short">{dayShortLabel[d] || d}</span>
                  <span className="ac-day-full">{d}</span>
                  <span className="ac-day-count" aria-hidden="true">
                    {count > 0 ? count : '–'}
                  </span>
                </button>
              );
            })}
          </div>

          {semesterCourses.length === 0 ? (
            <MascotEmptyState
              mascot="courses"
              mascotSize={110}
              title={`Semester ${viewSemester} Masih Kosong`}
              description="Belum ada matakuliah yang terdaftar untuk semester ini. Yuk mulai tambahkan matakuliah dan jadwal barumu!"
              actionText="Tambah Matakuliah"
              actionIcon={<Plus size={16} />}
              onAction={handleOpenAddCourse}
            />
          ) : filteredCourses.length === 0 ? (
            <MascotEmptyState
              mascot="relax"
              mascotSize={105}
              title={
                selectedDay === 'Minggu'
                  ? 'Hari Minggu — Libur Kuliah!'
                  : `Tidak Ada Kuliah Hari ${selectedDay}`
              }
              description={
                selectedDay === 'Minggu'
                  ? 'Tidak ada jadwal kuliah di hari Minggu. Waktunya istirahat atau persiapan untuk perkuliahan besok.'
                  : `Tidak ada mata kuliah terdaftar di hari ${selectedDay} untuk Semester ${viewSemester}.`
              }
              actionText={selectedDay === 'Minggu' ? 'Lihat Jadwal Senin →' : 'Lihat Semua Hari'}
              onAction={() => setSelectedDay(selectedDay === 'Minggu' ? 'Senin' : 'Semua')}
              secondaryText={
                selectedDay === 'Minggu' ? 'Lihat Semua Hari' : `+ Tambah Kuliah ${selectedDay}`
              }
              onSecondary={() =>
                selectedDay === 'Minggu' ? setSelectedDay('Semua') : handleOpenAddCourse()
              }
            />
          ) : (
            <div className="academic-courses-grid" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filteredCourses.map((course) => {
                const stats = computeAttendanceStats(course);
                const semRecord = data.semesters?.find(
                  (s) => s.semesterNumber === (course.semester || 1)
                );
                const gradeRecord = semRecord?.courses?.find(
                  (c) => c.courseId === course.id || c.name === course.name
                );
                const rawLetter = course.grade?.letter || gradeRecord?.letter;
                const isCourseGraded =
                  course.grade?.isGraded !== false &&
                  gradeRecord?.isGraded !== false &&
                  rawLetter &&
                  rawLetter !== '-';
                const currentGrade = isCourseGraded ? rawLetter : null;
                const activeCourseTasks = semesterAssignments.filter(
                  (a) => a.courseId === course.id && a.status !== 'completed'
                ).length;

                return (
                  <SwipeableItem
                    key={course.id}
                    itemTitle={course.name}
                    showDots={false}
                    onEdit={() => setSelectedCourseForEdit(course)}
                    onDelete={() => deleteCourse(course.id)}
                    onClick={() => setSelectedCourseForDetail(course)}
                  >
                    <div
                      className="course-card"
                      style={{
                        borderLeftColor: course.color || '#1665D8',
                        cursor: 'pointer',
                        margin: 0
                      }}
                    >
                      <div className="course-top-row">
                        <div style={{ flex: 1, paddingRight: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span className="course-badge">{course.code || 'MK'}</span>
                            {currentGrade && (
                              <span className="ac-note-week-pill">Nilai {currentGrade}</span>
                            )}
                            {activeCourseTasks > 0 && (
                              <span className="ac-course-task-chip">
                                {activeCourseTasks} tugas aktif
                              </span>
                            )}
                          </div>
                          <h4 className="course-title" style={{ marginTop: '6px' }}>
                            {course.name}
                          </h4>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                          <span style={{ fontWeight: 800, fontSize: '13px', color: '#1665D8' }}>
                            {course.sks} SKS
                          </span>
                          <button
                            type="button"
                            className="dots-action-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCourseForAction(course);
                            }}
                            title="Menu Aksi"
                            aria-label={`Menu aksi ${course.name}`}
                          >
                            <MoreVertical size={15} />
                          </button>
                        </div>
                      </div>

                      <div className="ac-course-meta-row">
                        <span className="ac-course-meta-item">
                          <Clock size={13} />
                          {course.dayOfWeek}, {course.startTime}–{course.endTime}
                        </span>
                        <span className="ac-course-meta-item">
                          <MapPin size={13} />
                          {course.room || 'Ruang Kuliah'}
                        </span>
                        <span className="ac-course-meta-item">
                          <User size={13} />
                          {course.lecturer || 'Dosen Pengampu'}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginTop: '10px',
                          paddingTop: '8px',
                          borderTop: '1px solid #F1F5F9',
                          fontSize: '11.5px'
                        }}
                      >
                        <span
                          style={{
                            color: stats.isDisqualified
                              ? '#DC2626'
                              : stats.isNearDanger
                              ? '#D97706'
                              : '#059669',
                            fontWeight: 700
                          }}
                        >
                          Kehadiran {stats.currentRate}% ({stats.totalMeetingsRecorded}/16) · Sisa{' '}
                          {stats.remainingAlpaAllowance}× alpa
                        </span>
                        <span style={{ color: '#1665D8', fontWeight: 700 }}>
                          Buka Hub →
                        </span>
                      </div>
                    </div>
                  </SwipeableItem>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          2. TUGAS KULIAH (Pulse Strip + 3-Sec Inline Quick-Add + Filter + Edit)
          ===================================================================== */}
      {academicTab === 'assignments' && (
        <div className="ac-section-stack">
          {/* Task Pulse Strip */}
          <div className="ac-pulse-strip">
            <div className="ac-pulse-box">
              <span className="ac-pulse-lbl">Tugas Aktif</span>
              <span className="ac-pulse-val primary">{taskStats.active}</span>
              <span className="ac-pulse-sub">Belum selesai</span>
            </div>
            <div className={`ac-pulse-box ${taskStats.urgent > 0 ? 'urgent' : ''}`}>
              <span className="ac-pulse-lbl">Mendesak</span>
              <span className={`ac-pulse-val ${taskStats.urgent > 0 ? 'danger' : 'success'}`}>
                {taskStats.urgent}
              </span>
              <span className="ac-pulse-sub">≤ 3 hari lagi</span>
            </div>
            <div className="ac-pulse-box">
              <span className="ac-pulse-lbl">Progres</span>
              <span className="ac-pulse-val success">{taskStats.pct}%</span>
              <span className="ac-pulse-sub">
                {taskStats.completed}/{taskStats.total} selesai
              </span>
              <div className="ac-pulse-mini-track" aria-hidden="true">
                <div
                  className="ac-pulse-mini-fill"
                  style={{ width: `${taskStats.pct}%` }}
                />
              </div>
            </div>
          </div>

          {/* 3-Second Inline Quick-Add Task Bar */}
          {semesterCourses.length > 0 && (
            <form onSubmit={handleQuickAddTask} className="ac-quick-task-card">
              <div className="ac-quick-task-top">
                <input
                  type="text"
                  className="ac-quick-task-input"
                  placeholder="Tulis judul tugas baru..."
                  aria-label="Judul tugas baru"
                  value={quickTaskTitle}
                  onChange={(e) => setQuickTaskTitle(e.target.value)}
                />
                <button
                  type="submit"
                  className="ac-quick-add-btn"
                  disabled={!quickTaskTitle.trim()}
                >
                  <Plus size={14} strokeWidth={2.5} />
                  <span>Tambah</span>
                </button>
              </div>

              <div className="ac-quick-task-bottom">
                <select
                  className="ac-quick-select"
                  value={quickTaskCourseId}
                  onChange={(e) => setQuickTaskCourseId(e.target.value)}
                  aria-label="Pilih mata kuliah untuk tugas cepat"
                >
                  {semesterCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code ? `${c.code} · ` : ''}
                      {c.name}
                    </option>
                  ))}
                </select>

                <div className="ac-quick-deadline-group" role="group" aria-label="Pilih tenggat tugas">
                  {[
                    { days: 1, label: 'Besok' },
                    { days: 3, label: '3 Hari' },
                    { days: 7, label: '7 Hari' }
                  ].map((opt) => (
                    <button
                      key={opt.days}
                      type="button"
                      aria-pressed={quickTaskDays === opt.days}
                      className={`ac-chip-btn ${quickTaskDays === opt.days ? 'active' : ''}`}
                      onClick={() => setQuickTaskDays(opt.days)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}

          {/* Status & Course Filter Toolbar */}
          {semesterAssignments.length > 0 && (
            <div className="ac-filter-bar">
              <div className="fn-filter-tabs">
                <button
                  type="button"
                  className={`fn-filter-tab ${taskStatusFilter === 'active' ? 'active' : ''}`}
                  onClick={() => setTaskStatusFilter('active')}
                >
                  <span>Aktif</span>
                  <span className="cnt">{taskStats.active}</span>
                </button>
                <button
                  type="button"
                  className={`fn-filter-tab ${taskStatusFilter === 'completed' ? 'active' : ''}`}
                  onClick={() => setTaskStatusFilter('completed')}
                >
                  <span>Selesai</span>
                  <span className="cnt">{taskStats.completed}</span>
                </button>
                <button
                  type="button"
                  className={`fn-filter-tab ${taskStatusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setTaskStatusFilter('all')}
                >
                  <span>Semua</span>
                  <span className="cnt">{taskStats.total}</span>
                </button>
              </div>

              <select
                className="ac-quick-select"
                value={taskCourseFilter}
                onChange={(e) => setTaskCourseFilter(e.target.value)}
                aria-label="Filter tugas per mata kuliah"
              >
                <option value="all">Semua Matkul</option>
                {semesterCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Task List */}
          {semesterAssignments.length === 0 ? (
            <MascotEmptyState
              mascot="task"
              mascotSize={105}
              title={`Belum Ada Tugas di Semester ${viewSemester}`}
              description="Ketik judul tugas pada kolom di atas atau tambahkan detail tugas lengkap untuk mulai memantau tenggat."
              actionText="Tambah Tugas Lengkap"
              actionIcon={<Plus size={14} />}
              onAction={() => {
                setQuickAddType('assignment');
                setIsQuickAddOpen(true);
              }}
            />
          ) : filteredAssignments.length === 0 ? (
            <div className="fn-bills-empty compact">
              <div className="fn-bills-empty-icon">
                <CheckCircle2 size={22} />
              </div>
              <h4>
                {taskStatusFilter === 'active'
                  ? 'Semua Tugas Sudah Beres!'
                  : 'Tidak Ada Tugas di Filter Ini'}
              </h4>
              <p>Ubah filter status atau mata kuliah untuk melihat daftar tugas lainnya.</p>
              <button
                type="button"
                className="fn-outline-btn"
                onClick={() => {
                  setTaskStatusFilter('all');
                  setTaskCourseFilter('all');
                }}
              >
                Tampilkan Semua Tugas
              </button>
            </div>
          ) : (
            <div className="ac-tasks-grid">
              {filteredAssignments.map((asg) => {
                const isCompleted = asg.status === 'completed';
                const dl = getDeadlineMeta(asg.deadline, isCompleted);
                const courseColor = courseById[asg.courseId]?.color || '#1665D8';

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

                      <div className="ac-task-course">
                        <span className="ac-course-dot" style={{ backgroundColor: courseColor }} />
                        <span>{asg.courseName}</span>
                      </div>

                      {asg.description && <p className="ac-task-desc">{asg.description}</p>}

                      <div className="ac-task-foot">
                        <span className={`ac-deadline-pill ${dl.tone}`}>
                          <Clock size={11} />
                          <span>
                            {isCompleted ? `Selesai · ${dl.formatted}` : `${dl.label} · ${dl.formatted}`}
                          </span>
                        </span>

                        <div className="ac-card-actions">
                          <button
                            type="button"
                            className="fn-icon-edit-btn"
                            onClick={() => openEditTask(asg)}
                            title="Edit tugas"
                            aria-label={`Edit ${asg.title}`}
                          >
                            <Edit2 size={14} />
                          </button>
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
                            aria-label={`Hapus ${asg.title}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          3. PRESENSI 16× (Today 1-Tap Check-In + Status Brush + Sisa Jatah Alpa)
          ===================================================================== */}
      {academicTab === 'attendance' && (
        <div className="ac-section-stack">
          {/* Today's Quick Check-In Card (1-Second Habit at Class!) */}
          {todayCourses.length > 0 && (
            <div className="ac-today-card">
              <div className="ac-today-head">
                <h4>Absen Cepat Kuliah Hari Ini</h4>
                <span>{todayDayName}</span>
              </div>
              <div className="ac-today-list">
                {todayCourses.map((c) => {
                  const st = computeAttendanceStats(c);
                  return (
                    <div key={c.id} className="ac-today-item">
                      <div className="ac-today-info">
                        <strong>{c.name}</strong>
                        <span>
                          {c.startTime}–{c.endTime} · {c.room || 'Ruang Kuliah'} · Sisa{' '}
                          {st.remainingAlpaAllowance}× alpa
                        </span>
                      </div>

                      {st.todayRecord ? (
                        <span className="ac-checkin-done">
                          <CheckCircle2 size={13} />
                          <span>
                            P-{st.todayRecord.meeting}{' '}
                            {ATTENDANCE_STATUS_META[st.todayRecord.status]?.label || 'Tercatat'}
                          </span>
                        </span>
                      ) : st.nextMeetingNumber ? (
                        <button
                          type="button"
                          className="ac-checkin-btn"
                          onClick={() => {
                            updateAttendance(c.id, st.nextMeetingNumber, 'present');
                            confetti({ particleCount: 22, spread: 45, origin: { y: 0.7 } });
                          }}
                        >
                          <Check size={14} strokeWidth={2.8} />
                          <span>Hadir P-{st.nextMeetingNumber}</span>
                        </button>
                      ) : (
                        <span className="ac-checkin-done">16/16 Lengkap</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Global 1-Tap Status Brush Toolbar */}
          {semesterCourses.length > 0 && (
            <div className="ac-brush-wrap">
              <div className="ac-brush-head">
                <span>Mode Ketuk Presensi (1-Tap)</span>
                <span>
                  {attendanceOverview.safeCount} aman UAS
                  {attendanceOverview.warnCount + attendanceOverview.dangerCount > 0
                    ? ` · ${attendanceOverview.warnCount + attendanceOverview.dangerCount} perlu perhatian`
                    : ' · Syarat min. 75% (maks. 3× alpa)'}
                </span>
              </div>
              <div className="ac-brush-row">
                {BRUSH_OPTIONS.map((key) => {
                  const meta = ATTENDANCE_STATUS_META[key];
                  const isActive = activeBrush === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={isActive}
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
          )}

          {/* Course Attendance Matrix Cards */}
          {semesterCourses.length === 0 ? (
            <MascotEmptyState
              mascot="courses"
              mascotSize={105}
              title={`Belum Ada Mata Kuliah Semester ${viewSemester}`}
              description="Tambahkan mata kuliah terlebih dahulu di Jadwal Kuliah untuk mulai melacak presensi 16 pertemuan."
              actionText="Tambah Mata Kuliah"
              actionIcon={<Plus size={14} />}
              onAction={handleOpenAddCourse}
            />
          ) : (
            <div className="ac-att-cards-grid">
              {semesterCourses.map((course) => {
                const stats = computeAttendanceStats(course);

                return (
                  <div key={course.id} className="ac-att-course-card">
                    <div className="ac-att-course-head">
                      <div style={{ minWidth: 0 }}>
                        <h4 className="ac-att-course-title">{course.name}</h4>
                        <div className="ac-att-course-sub">
                          {course.code || 'MK'} · {course.sks} SKS · {stats.totalMeetingsRecorded}/16
                          pertemuan
                        </div>
                      </div>
                      <div className="ac-att-course-right">
                        <div
                          className="ac-att-course-pct"
                          style={{
                            color: stats.isDisqualified
                              ? '#DC2626'
                              : stats.isNearDanger
                              ? '#D97706'
                              : '#059669'
                          }}
                        >
                          {stats.currentRate}%
                        </div>
                        <span
                          className={`ac-alpa-quota-pill ${
                            stats.isDisqualified ? 'danger' : stats.isNearDanger ? 'warn' : 'safe'
                          }`}
                          style={{ marginTop: '4px' }}
                        >
                          {stats.isDisqualified
                            ? 'Terancam UAS'
                            : `Sisa ${stats.remainingAlpaAllowance}× alpa`}
                        </span>
                      </div>
                    </div>

                    {/* 16 Meetings Grid */}
                    <div className="ac-meetings-grid cols-8">
                      {Array.from({ length: 16 }, (_, i) => i + 1).map((num) => {
                        const rec = stats.recorded.find((a) => Number(a.meeting) === num);
                        const st = rec?.status || 'unrecorded';
                        const stMeta =
                          ATTENDANCE_STATUS_META[st] || ATTENDANCE_STATUS_META.unrecorded;

                        return (
                          <button
                            key={num}
                            type="button"
                            className={`ac-meeting-cell ${st}`}
                            onClick={() => handleAttendanceCellTap(course.id, num, st)}
                            title={`P-${num}: ${st === 'unrecorded' ? 'Belum' : stMeta.label}`}
                          >
                            <strong>P-{num}</strong>
                            <span>{st === 'unrecorded' ? 'Belum' : stMeta.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Clean Color-Dot Legend Footer (Zero raw emojis) */}
                    <div className="ac-att-course-foot">
                      <div className="ac-att-legend-inline">
                        <span>
                          <i className="ac-brush-dot" style={{ background: '#059669' }} />
                          Hadir {stats.presentCount}
                        </span>
                        <span>
                          <i className="ac-brush-dot" style={{ background: '#1665D8' }} />
                          Izin {stats.permCount}
                        </span>
                        <span>
                          <i className="ac-brush-dot" style={{ background: '#D97706' }} />
                          Sakit {stats.sickCount}
                        </span>
                        <span style={{ color: stats.absentCount > 0 ? '#DC2626' : undefined }}>
                          <i className="ac-brush-dot" style={{ background: '#DC2626' }} />
                          Alpa {stats.absentCount}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="ac-drive-link"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                        onClick={() => setSelectedCourseForDetail(course)}
                      >
                        Detail Matkul →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          4. CATATAN MATERI (Search + Course Filter + Readable Grid + Edit Modal)
          ===================================================================== */}
      {academicTab === 'notes' && (
        <div className="ac-section-stack">
          {/* Search & Course Filter Toolbar */}
          <div className="ac-notes-toolbar">
            <div className="ac-notes-search-row">
              <div className="ac-search-wrap">
                <Search size={14} className="ac-search-ico" />
                <input
                  type="text"
                  className="ac-search-input"
                  placeholder="Cari topik, isi materi, atau nama matkul..."
                  value={noteSearch}
                  onChange={(e) => setNoteSearch(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="fn-primary-btn ac-mobile-only-cta"
                style={{ height: '38px', padding: '0 12px', fontSize: '12px' }}
                onClick={() => {
                  setQuickAddType('note');
                  setIsQuickAddOpen(true);
                }}
              >
                <Plus size={14} />
                <span>Tulis</span>
              </button>
            </div>

            {semesterCourses.length > 0 && (
              <div className="ac-course-pills-row">
                <button
                  type="button"
                  className={`ac-filter-pill ${noteCourseFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setNoteCourseFilter('all')}
                >
                  Semua ({semesterNotes.length})
                </button>
                {semesterCourses.map((c) => {
                  const cnt = semesterNotes.filter((n) => n.courseId === c.id).length;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`ac-filter-pill ${noteCourseFilter === c.id ? 'active' : ''}`}
                      onClick={() =>
                        setNoteCourseFilter((prev) => (prev === c.id ? 'all' : c.id))
                      }
                    >
                      {c.code && c.code !== 'MK' ? c.code : c.name} ({cnt})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {semesterNotes.length === 0 ? (
            <MascotEmptyState
              mascot="study"
              mascotSize={105}
              title="Belum Ada Catatan Kuliah"
              description={`Simpan rangkuman materi dan tautan Google Drive Semester ${viewSemester} agar mudah dicari saat persiapan UTS/UAS.`}
              actionText="Tulis Catatan Pertama"
              actionIcon={<Plus size={14} />}
              onAction={() => {
                setQuickAddType('note');
                setIsQuickAddOpen(true);
              }}
            />
          ) : filteredNotes.length === 0 ? (
            <div className="fn-bills-empty compact">
              <div className="fn-bills-empty-icon">
                <BookMarked size={22} />
              </div>
              <h4>Catatan Tidak Ditemukan</h4>
              <p>Coba kata kunci lain atau tampilkan catatan dari semua mata kuliah.</p>
              <button
                type="button"
                className="fn-outline-btn"
                onClick={() => {
                  setNoteSearch('');
                  setNoteCourseFilter('all');
                }}
              >
                Reset Pencarian
              </button>
            </div>
          ) : (
            <div className="ac-notes-grid">
              {filteredNotes.map((note) => {
                const cColor = courseById[note.courseId]?.color || '#1665D8';
                return (
                  <div key={note.id} className="ac-note-card">
                    <div className="ac-note-head">
                      <div className="ac-note-badges">
                        <span className="ac-note-week-pill">Minggu {note.weekNumber}</span>
                        <span className="ac-note-course-tag">
                          <span className="ac-course-dot" style={{ backgroundColor: cColor }} />
                          <span>{note.courseName}</span>
                        </span>
                      </div>

                      <div className="ac-card-actions">
                        <button
                          type="button"
                          className="fn-icon-edit-btn"
                          onClick={() => openEditNote(note)}
                          title="Baca penuh / Edit catatan"
                          aria-label={`Edit catatan ${note.topic}`}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className="fn-icon-del-btn"
                          onClick={() => handleDeleteNote(note.id, note.topic)}
                          title="Hapus catatan"
                          aria-label={`Hapus catatan ${note.topic}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <h4
                      className="ac-note-title"
                      style={{ cursor: 'pointer' }}
                      onClick={() => openEditNote(note)}
                    >
                      {note.topic}
                    </h4>

                    {note.content ? (
                      <p
                        className="ac-note-preview"
                        style={{ cursor: 'pointer' }}
                        onClick={() => openEditNote(note)}
                      >
                        {note.content}
                      </p>
                    ) : (
                      <p className="ac-note-preview" style={{ color: '#94A3B8', fontStyle: 'italic' }}>
                        Belum ada ringkasan teks. Klik untuk menambahkan catatan.
                      </p>
                    )}

                    <div className="ac-note-foot">
                      {isSafeExternalUrl(note.materialUrl) ? (
                        <a
                          href={sanitizeUrl(note.materialUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ac-drive-link"
                        >
                          <ExternalLink size={12} />
                          <span>Buka Drive Materi</span>
                        </a>
                      ) : (
                        <span style={{ fontSize: '11px', color: '#64748B', fontWeight: 600 }}>
                          Tanpa tautan file
                        </span>
                      )}

                      <button
                        type="button"
                        className="ac-note-action-btn"
                        onClick={() => openEditNote(note)}
                      >
                        Baca / Edit
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          PRECISION MODALS (Add Course, Edit Task, Read/Edit Note, Hub, Semester)
          ===================================================================== */}

      {/* 1. Precision Add Course Modal */}
      {isAddCourseModalOpen && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setIsAddCourseModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="addcourse-title"
        >
          <div className="fn-dialog-shell" onClick={(e) => e.stopPropagation()}>
            <div className="fn-modal-header">
              <div className="fn-modal-header-left">
                <div className="fn-paybill-header-icon">
                  <BookOpen size={18} />
                </div>
                <div>
                  <h3 id="addcourse-title" className="fn-modal-title">
                    Tambah Mata Kuliah Baru
                  </h3>
                  <p className="fn-modal-subtitle">
                    Lengkapi jadwal kuliah untuk Semester {courseForm.semester}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setIsAddCourseModalOpen(false)}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>

            <form id="add-course-form" onSubmit={handleSaveCourse} className="fn-modal-body fn-qa-form">
              <div className="fn-field">
                <label className="fn-field-label">Nama Mata Kuliah</label>
                <input
                  type="text"
                  placeholder="cth: Struktur Data & Algoritma"
                  className="fn-input"
                  value={courseForm.name}
                  onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                  required
                />
              </div>

              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label className="fn-field-label">Kode MK</label>
                  <input
                    type="text"
                    placeholder="cth: IF201"
                    className="fn-input"
                    value={courseForm.code}
                    onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                  />
                </div>
                <div className="fn-field">
                  <label className="fn-field-label">Jumlah SKS</label>
                  <select
                    className="fn-input"
                    value={courseForm.sks}
                    onChange={(e) => setCourseForm({ ...courseForm, sks: Number(e.target.value) })}
                  >
                    {[1, 2, 3, 4, 5, 6].map((num) => (
                      <option key={num} value={num}>
                        {num} SKS
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label className="fn-field-label">Dosen Pengampu</label>
                  <input
                    type="text"
                    placeholder="cth: Dr. Ir. Budi Santoso"
                    className="fn-input"
                    value={courseForm.lecturer}
                    onChange={(e) => setCourseForm({ ...courseForm, lecturer: e.target.value })}
                  />
                </div>
                <div className="fn-field">
                  <label className="fn-field-label">Ruang Kelas / Lab</label>
                  <input
                    type="text"
                    placeholder="cth: Lab Komputer 2"
                    className="fn-input"
                    value={courseForm.room}
                    onChange={(e) => setCourseForm({ ...courseForm, room: e.target.value })}
                  />
                </div>
              </div>

              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label className="fn-field-label">Hari Kuliah</label>
                  <select
                    className="fn-input"
                    value={courseForm.dayOfWeek}
                    onChange={(e) => setCourseForm({ ...courseForm, dayOfWeek: e.target.value })}
                  >
                    {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'].map((day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="fn-field">
                  <label className="fn-field-label">Semester</label>
                  <select
                    className="fn-input"
                    value={courseForm.semester}
                    onChange={(e) =>
                      setCourseForm({ ...courseForm, semester: Number(e.target.value) })
                    }
                  >
                    {availableSemesters.map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label className="fn-field-label">Jam Mulai</label>
                  <input
                    type="time"
                    className="fn-input"
                    value={courseForm.startTime}
                    onChange={(e) => setCourseForm({ ...courseForm, startTime: e.target.value })}
                    required
                  />
                </div>
                <div className="fn-field">
                  <label className="fn-field-label">Jam Selesai</label>
                  <input
                    type="time"
                    className="fn-input"
                    value={courseForm.endTime}
                    onChange={(e) => setCourseForm({ ...courseForm, endTime: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="fn-field">
                <label className="fn-field-label">Warna Label</label>
                <div className="fn-swatches-row">
                  {['#1665D8', '#059669', '#D97706', '#7C3AED', '#DC2626', '#DB2777'].map((clr) => (
                    <button
                      key={clr}
                      type="button"
                      className={`fn-swatch-btn ${courseForm.color === clr ? 'active' : ''}`}
                      style={{ background: clr }}
                      onClick={() => setCourseForm({ ...courseForm, color: clr })}
                    >
                      {courseForm.color === clr && <Check size={14} />}
                    </button>
                  ))}
                </div>
              </div>
            </form>

            <div className="fn-modal-footer">
              <button
                type="button"
                className="fn-outline-btn"
                onClick={() => setIsAddCourseModalOpen(false)}
              >
                Batal
              </button>
              <button type="submit" form="add-course-form" className="fn-primary-btn">
                <Check size={15} />
                <span>Simpan Mata Kuliah</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Precision Edit Task Modal */}
      {editingTask && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setEditingTask(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="edittask-title"
        >
          <div className="fn-dialog-shell" onClick={(e) => e.stopPropagation()}>
            <div className="fn-modal-header">
              <div className="fn-modal-header-left">
                <div className="fn-paybill-header-icon">
                  <CheckSquare size={18} />
                </div>
                <div>
                  <h3 id="edittask-title" className="fn-modal-title">
                    Edit Tugas Kuliah
                  </h3>
                  <p className="fn-modal-subtitle">Perbarui tenggat, prioritas, atau detail instruksi</p>
                </div>
              </div>
              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setEditingTask(null)}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>

            <form id="edit-task-form" onSubmit={handleSaveEditTask} className="fn-modal-body fn-qa-form">
              <div className="fn-field">
                <label className="fn-field-label">Judul Tugas</label>
                <input
                  type="text"
                  required
                  className="fn-input"
                  value={editTaskForm.title}
                  onChange={(e) => setEditTaskForm({ ...editTaskForm, title: e.target.value })}
                />
              </div>

              <div className="fn-field">
                <label className="fn-field-label">Mata Kuliah</label>
                <select
                  className="fn-input"
                  value={editTaskForm.courseId}
                  onChange={(e) => setEditTaskForm({ ...editTaskForm, courseId: e.target.value })}
                >
                  {semesterCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="fn-form-row-2">
                <div className="fn-field">
                  <label className="fn-field-label">Tenggat (Deadline)</label>
                  <input
                    type="datetime-local"
                    required
                    className="fn-input"
                    value={editTaskForm.deadline}
                    onChange={(e) => setEditTaskForm({ ...editTaskForm, deadline: e.target.value })}
                  />
                </div>
                <div className="fn-field">
                  <label className="fn-field-label">Prioritas</label>
                  <select
                    className="fn-input"
                    value={editTaskForm.priority}
                    onChange={(e) => setEditTaskForm({ ...editTaskForm, priority: e.target.value })}
                  >
                    <option value="high">Tinggi (Mendesak)</option>
                    <option value="medium">Sedang</option>
                    <option value="low">Santai</option>
                  </select>
                </div>
              </div>

              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Instruksi / Catatan</span>
                  <span className="fn-field-optional">Opsional</span>
                </label>
                <textarea
                  className="fn-input fn-qa-textarea"
                  value={editTaskForm.description}
                  onChange={(e) =>
                    setEditTaskForm({ ...editTaskForm, description: e.target.value })
                  }
                  placeholder="cth: Format PDF, kumpulkan di e-learning"
                />
              </div>
            </form>

            <div className="fn-modal-footer">
              <button
                type="button"
                className="fn-outline-btn"
                onClick={() => setEditingTask(null)}
              >
                Batal
              </button>
              <button type="submit" form="edit-task-form" className="fn-primary-btn">
                <Check size={15} />
                <span>Simpan Perubahan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Precision Note Reader & Editor Modal */}
      {editingNote && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setEditingNote(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="editnote-title"
        >
          <div className="fn-dialog-shell ac-hub-shell" onClick={(e) => e.stopPropagation()}>
            <div className="fn-modal-header">
              <div className="fn-modal-header-left">
                <div className="fn-paybill-header-icon">
                  <FileText size={18} />
                </div>
                <div>
                  <h3 id="editnote-title" className="fn-modal-title">
                    Baca &amp; Edit Catatan
                  </h3>
                  <p className="fn-modal-subtitle">{editingNote.courseName}</p>
                </div>
              </div>
              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setEditingNote(null)}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>

            <form id="edit-note-form" onSubmit={handleSaveEditNote} className="fn-modal-body fn-qa-form">
              <div className="fn-qa-note-row">
                <div className="fn-field">
                  <label className="fn-field-label">Minggu</label>
                  <input
                    type="number"
                    min="1"
                    max="16"
                    className="fn-input"
                    value={editNoteForm.weekNumber}
                    onChange={(e) =>
                      setEditNoteForm({ ...editNoteForm, weekNumber: e.target.value })
                    }
                  />
                </div>
                <div className="fn-field">
                  <label className="fn-field-label">Topik Materi</label>
                  <input
                    type="text"
                    required
                    className="fn-input"
                    value={editNoteForm.topic}
                    onChange={(e) => setEditNoteForm({ ...editNoteForm, topic: e.target.value })}
                  />
                </div>
              </div>

              <div className="fn-field">
                <label className="fn-field-label">Isi Ringkasan Materi</label>
                <textarea
                  className="fn-input fn-qa-textarea"
                  style={{ height: '160px' }}
                  value={editNoteForm.content}
                  onChange={(e) => setEditNoteForm({ ...editNoteForm, content: e.target.value })}
                  placeholder="Tulis rangkuman lengkap materi perkuliahan..."
                />
              </div>

              <div className="fn-field">
                <label className="fn-field-label">
                  <span>Tautan Drive / Slide Materi</span>
                  <span className="fn-field-optional">Opsional</span>
                </label>
                <input
                  type="url"
                  className="fn-input"
                  value={editNoteForm.materialUrl}
                  onChange={(e) =>
                    setEditNoteForm({ ...editNoteForm, materialUrl: e.target.value })
                  }
                  placeholder="https://drive.google.com/..."
                />
              </div>
            </form>

            <div className="fn-modal-footer">
              <button
                type="button"
                className="fn-outline-btn"
                onClick={() => setEditingNote(null)}
              >
                Tutup
              </button>
              <button type="submit" form="edit-note-form" className="fn-primary-btn">
                <Check size={15} />
                <span>Simpan Catatan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Integrated Course Detail Hub Modal */}
      <CourseDetailModal
        course={selectedCourseForDetail}
        isOpen={Boolean(selectedCourseForDetail)}
        onClose={() => setSelectedCourseForDetail(null)}
        onEditCourse={(courseToEdit) => {
          setSelectedCourseForEdit(courseToEdit);
        }}
      />

      {/* 5. Course Edit Modal */}
      <EditCourseModal
        course={selectedCourseForEdit}
        isOpen={Boolean(selectedCourseForEdit)}
        onClose={() => setSelectedCourseForEdit(null)}
      />

      {/* 6. Course Action Sheet */}
      {selectedCourseForAction && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setSelectedCourseForAction(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="fn-dialog-shell" onClick={(e) => e.stopPropagation()}>
            <div className="fn-modal-header">
              <div>
                <h3 className="fn-modal-title">{selectedCourseForAction.name}</h3>
                <p className="fn-modal-subtitle">
                  Semester {selectedCourseForAction.semester || viewSemester} ·{' '}
                  {selectedCourseForAction.sks} SKS
                </p>
              </div>
              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setSelectedCourseForAction(null)}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>

            <div className="fn-modal-body" style={{ gap: '8px' }}>
              <button
                type="button"
                className="action-sheet-item"
                style={{ background: '#EFF6FF', color: '#1665D8', marginBottom: 0 }}
                onClick={() => {
                  const c = selectedCourseForAction;
                  setSelectedCourseForAction(null);
                  setSelectedCourseForDetail(c);
                }}
              >
                <BookOpen size={16} />
                <span>Buka Hub Kuliah (Presensi, Tugas &amp; Nilai)</span>
              </button>

              <button
                type="button"
                className="action-sheet-item edit"
                style={{ marginBottom: 0 }}
                onClick={() => {
                  const c = selectedCourseForAction;
                  setSelectedCourseForAction(null);
                  setSelectedCourseForEdit(c);
                }}
              >
                <Edit2 size={16} />
                <span>Edit Rincian Mata Kuliah</span>
              </button>

              <button
                type="button"
                className="action-sheet-item delete"
                style={{ marginBottom: 0 }}
                onClick={() => {
                  const c = selectedCourseForAction;
                  setSelectedCourseForAction(null);
                  setConfirmState({
                    title: 'Hapus Mata Kuliah?',
                    description: `Mata kuliah "${c.name}" beserta jadwal, tugas, dan presensinya akan dihapus.`,
                    onConfirm: () => {
                      deleteCourse(c.id);
                      setConfirmState(null);
                    }
                  });
                }}
              >
                <Trash2 size={16} />
                <span>Hapus Mata Kuliah</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Precision Semester Picker Modal */}
      {isSemesterPickerOpen && (
        <div
          className="fn-dialog-overlay"
          onClick={() => setIsSemesterPickerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sempicker-title"
        >
          <div className="fn-dialog-shell" onClick={(e) => e.stopPropagation()}>
            <div className="fn-modal-header">
              <div className="fn-modal-header-left">
                <div className="fn-paybill-header-icon">
                  <GraduationCap size={18} />
                </div>
                <div>
                  <h3 id="sempicker-title" className="fn-modal-title">
                    Pilih Semester
                  </h3>
                  <p className="fn-modal-subtitle">
                    Data jadwal, presensi &amp; nilai tersimpan terpisah per semester
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="fn-modal-close"
                onClick={() => setIsSemesterPickerOpen(false)}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>

            <div className="fn-modal-body" style={{ gap: '8px' }}>
              {availableSemesters.map((s) => {
                const isSelected = s === viewSemester;
                const isSemActive = s === activeSemester;
                const isArchivedSem = s < activeSemester;
                const sCourses = (data.courses || []).filter((c) => (c.semester || 1) === s);
                const sSks = sCourses.reduce((sum, c) => sum + (Number(c.sks) || 0), 0);

                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setViewSemester(s);
                      changeActiveSemester(s);
                      setIsSemesterPickerOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      borderRadius: '14px',
                      border: isSelected ? '2px solid #1665D8' : '1px solid #E2E8F0',
                      background: isSelected ? '#EFF6FF' : '#FFFFFF',
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'inherit',
                      width: '100%'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '10px',
                          background: isSelected ? '#1665D8' : '#F1F5F9',
                          color: isSelected ? '#FFFFFF' : '#475569',
                          fontWeight: 800,
                          fontSize: '13px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        {s < 10 ? `0${s}` : s}
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              fontSize: '14px',
                              fontWeight: 800,
                              color: isSelected ? '#1665D8' : '#0F172A'
                            }}
                          >
                            Semester {s}
                          </span>
                          {isSemActive ? (
                            <span className="ac-sem-badge active">Aktif</span>
                          ) : isArchivedSem ? (
                            <span className="ac-sem-badge archived">Arsip</span>
                          ) : (
                            <span className="ac-sem-badge upcoming">Baru</span>
                          )}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                          {sCourses.length} Mata Kuliah · {sSks} SKS
                        </div>
                      </div>
                    </div>

                    {isSelected ? (
                      <CheckCircle2 size={19} style={{ color: '#1665D8' }} />
                    ) : (
                      <div
                        style={{
                          width: '18px',
                          height: '18px',
                          borderRadius: '50%',
                          border: '2px solid #CBD5E1'
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="fn-modal-footer">
              <button
                type="button"
                className="fn-outline-btn"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => {
                  const nextSem = highestSemester + 1;
                  unlockNewSemester(nextSem);
                  confetti({ particleCount: 35, spread: 60, origin: { y: 0.7 } });
                  setIsSemesterPickerOpen(false);
                }}
              >
                <Sparkles size={14} />
                <span>Buka Semester {highestSemester + 1} Baru</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title}
        description={confirmState?.description}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};
