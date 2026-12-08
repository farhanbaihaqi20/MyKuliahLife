/**
 * Shared Academic Utilities (Attendance consistency, Deadline urgency, Note schema normalization)
 * Used across AcademicView.jsx and CourseDetailModal.jsx so stats & statuses never contradict.
 */

export const ATTENDANCE_STATUS_META = {
  present: { id: 'present', label: 'Hadir', short: 'H', color: '#059669', bg: '#ECFDF5', border: '#A7F3D0' },
  permission: { id: 'permission', label: 'Izin', short: 'I', color: '#1665D8', bg: '#EFF6FF', border: '#BFDBFE' },
  sick: { id: 'sick', label: 'Sakit', short: 'S', color: '#D97706', bg: '#FFFBEB', border: '#FDE68A' },
  absent: { id: 'absent', label: 'Alpa', short: 'A', color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
  unrecorded: { id: 'unrecorded', label: 'Reset', short: '—', color: '#64748B', bg: '#F8FAFC', border: '#E2E8F0' }
};

/**
 * Normalizes legacy/demo attendance statuses (e.g. 'pending', 'alpha', 'alpa', 'hadir')
 * into canonical keys: 'present' | 'permission' | 'sick' | 'absent' | 'unrecorded'.
 */
export const normalizeAttendanceStatus = (rawStatus) => {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (s === 'present' || s === 'hadir') return 'present';
  if (s === 'permission' || s === 'izin' || s === 'excused') return 'permission';
  if (s === 'sick' || s === 'sakit') return 'sick';
  if (s === 'absent' || s === 'alpha' || s === 'alpa') return 'absent';
  return 'unrecorded';
};

/**
 * Unified UAS Attendance Calculation:
 * - Hadir, Izin, & Sakit count as valid excused/present attendance.
 * - Alpa (absent without excuse) cuts into the safe 3x allowance (75% UAS rule out of 16 meetings = max 3-4 absences).
 */
export const computeAttendanceStats = (course) => {
  const rawList = Array.isArray(course?.attendance) ? course.attendance : [];
  const recorded = rawList
    .map((a) => ({ ...a, status: normalizeAttendanceStatus(a.status) }))
    .filter((a) => a.status !== 'unrecorded');

  const presentCount = recorded.filter((a) => a.status === 'present').length;
  const permCount = recorded.filter((a) => a.status === 'permission').length;
  const sickCount = recorded.filter((a) => a.status === 'sick').length;
  const absentCount = recorded.filter((a) => a.status === 'absent').length;
  const totalMeetingsRecorded = recorded.length;

  const validCount = presentCount + permCount + sickCount;
  const currentRate =
    totalMeetingsRecorded > 0
      ? Math.round((validCount / totalMeetingsRecorded) * 100)
      : 100;

  const remainingAlpaAllowance = Math.max(0, 3 - absentCount);
  const isDisqualified = absentCount >= 4 || (totalMeetingsRecorded >= 4 && currentRate < 75);
  const isNearDanger = !isDisqualified && (absentCount >= 2 || (totalMeetingsRecorded >= 3 && currentRate < 82));

  // Find the first unrecorded meeting (1..16) for 1-tap Today Check-in
  const recordedNums = new Set(recorded.map((a) => Number(a.meeting)));
  let nextMeetingNumber = null;
  for (let i = 1; i <= 16; i += 1) {
    if (!recordedNums.has(i)) {
      nextMeetingNumber = i;
      break;
    }
  }

  // Check if any meeting was recorded today
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const todayRecord = recorded.find((a) => a.date === todayIso) || null;

  return {
    recorded,
    presentCount,
    permCount,
    sickCount,
    absentCount,
    totalMeetingsRecorded,
    currentRate,
    remainingAlpaAllowance,
    isDisqualified,
    isNearDanger,
    nextMeetingNumber,
    todayRecord
  };
};

/**
 * Semantic Deadline Countdown Helper for Assignments
 */
export const getDeadlineMeta = (deadlineStr, isCompleted = false) => {
  if (!deadlineStr) {
    return {
      tone: isCompleted ? 'done' : 'scheduled',
      label: isCompleted ? 'Selesai' : 'Tanpa tenggat',
      formatted: '-',
      diffHours: 99999,
      isUrgent: false
    };
  }

  const dt = new Date(deadlineStr);
  if (isNaN(dt.getTime())) {
    return {
      tone: isCompleted ? 'done' : 'scheduled',
      label: isCompleted ? 'Selesai' : 'Terjadwal',
      formatted: String(deadlineStr),
      diffHours: 99999,
      isUrgent: false
    };
  }

  const formatted = dt.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });

  if (isCompleted) {
    return {
      tone: 'done',
      label: 'Selesai',
      formatted,
      diffHours: 99999,
      isUrgent: false
    };
  }

  const now = new Date();
  const diffMs = dt.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueStart = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  const diffDays = Math.round((dueStart.getTime() - todayStart.getTime()) / 86400000);

  if (diffMs < 0) {
    const overdueDays = Math.max(1, Math.abs(diffDays));
    return {
      tone: 'overdue',
      label: diffDays === 0 ? 'Lewat jam hari ini' : `Terlewat ${overdueDays} hari`,
      formatted,
      diffHours,
      isUrgent: true
    };
  }
  if (diffDays === 0) {
    return {
      tone: 'today',
      label: 'Hari Ini',
      formatted,
      diffHours,
      isUrgent: true
    };
  }
  if (diffDays === 1) {
    return {
      tone: 'soon',
      label: 'Besok',
      formatted,
      diffHours,
      isUrgent: true
    };
  }
  if (diffDays <= 3) {
    return {
      tone: 'soon',
      label: `H-${diffDays} hari`,
      formatted,
      diffHours,
      isUrgent: true
    };
  }
  return {
    tone: 'scheduled',
    label: `H-${diffDays} hari`,
    formatted,
    diffHours,
    isUrgent: false
  };
};

/**
 * Normalizes legacy (summary/driveUrl) and canonical (content/materialUrl) note fields
 */
export const normalizeNote = (note) => ({
  ...note,
  weekNumber: Number(note?.weekNumber) || 1,
  topic: note?.topic || 'Catatan Kuliah',
  content: note?.content || note?.summary || '',
  materialUrl: note?.materialUrl || note?.driveUrl || ''
});

/**
 * Generates an ISO datetime-local string offset by N days at 23:59
 */
export const getFutureDeadlineLocal = (daysFromNow = 3) => {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysFromNow);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}T23:59`;
};
