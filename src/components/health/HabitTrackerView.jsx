import React, { useState, useMemo } from 'react';
import { CheckSquare, Check, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getPastDateStrings } from '../../utils/wellnessAnalytics';

const ICON_CHOICES = ['🏃', '👀', '🥗', '🌙', '✨', '🧘', '📚', '🚫', '💧', '💪'];

export const HabitTrackerView = ({ onShowToast }) => {
  const {
    dailyHabits = [],
    habitLogs = [],
    todayHabitIds = [],
    toggleHabitCompletion,
    addDailyHabit,
    deleteDailyHabit
  } = useApp();

  const [newTitle, setNewTitle] = useState('');
  const [newIcon, setNewIcon] = useState('🏃');

  const days7 = useMemo(() => getPastDateStrings(7), []);
  const habitByDate = useMemo(() => {
    const map = new Map();
    (habitLogs || []).forEach((l) => {
      if (l?.date && Array.isArray(l.completedIds)) map.set(l.date, new Set(l.completedIds));
    });
    return map;
  }, [habitLogs]);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    addDailyHabit({ title: newTitle.trim(), icon: newIcon });
    setNewTitle('');
    onShowToast?.({ message: `Kebiasaan "${newTitle.trim()}" ditambahkan` });
  };

  return (
    <div className="sk-2col-grid animate-fade-in">
      {/* Left: Daily Checklist & 7-Day Matrix */}
      <section className="sk-card">
        <div className="sk-card-header">
          <div className="sk-card-title-group">
            <div className="sk-cat-icon habit"><CheckSquare size={18} /></div>
            <div>
              <h3 className="sk-card-title">Kebiasaan Sehat Harian</h3>
              <span className="sk-card-sub">Tap untuk centang hari ini · pantau konsistensi 7 hari</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {dailyHabits.map((habit) => {
            const isDoneToday = todayHabitIds.includes(habit.id);
            return (
              <div
                key={habit.id}
                style={{
                  border: isDoneToday ? '1px solid #A7F3D0' : '1px solid var(--sk-border)',
                  background: isDoneToday ? 'var(--sk-habit-soft)' : 'var(--sk-surface-soft)',
                  borderRadius: 15,
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => toggleHabitCompletion(habit.id)}
                    style={{
                      flex: 1,
                      border: 'none',
                      background: 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      cursor: 'pointer',
                      textAlign: 'left',
                      padding: 0
                    }}
                  >
                    <span
                      className="sk-habit-check"
                      style={{
                        borderColor: isDoneToday ? 'var(--sk-habit)' : 'var(--sk-border-strong)',
                        background: isDoneToday ? 'var(--sk-habit)' : '#FFFFFF'
                      }}
                    >
                      {isDoneToday && <Check size={14} strokeWidth={3} />}
                    </span>
                    <span style={{ fontSize: 17 }}>{habit.icon}</span>
                    <span
                      style={{
                        fontSize: 13.5,
                        fontWeight: 800,
                        color: isDoneToday ? 'var(--sk-habit-deep)' : 'var(--sk-ink)'
                      }}
                    >
                      {habit.title}
                    </span>
                  </button>

                  {dailyHabits.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        deleteDailyHabit(habit.id);
                        onShowToast?.({ message: `Kebiasaan "${habit.title}" dihapus` });
                      }}
                      style={{ border: 'none', background: 'transparent', color: '#94A3B8', cursor: 'pointer', padding: 4 }}
                      title="Hapus kebiasaan"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                {/* 7-day dot matrix */}
                <div className="sk-matrix-dots">
                  {days7.map((d) => {
                    const doneThatDay = habitByDate.get(d.dateStr)?.has(habit.id);
                    return (
                      <span
                        key={d.dateStr}
                        className={`sk-matrix-dot ${doneThatDay ? 'done' : ''}`}
                        title={`${d.dayLabel} ${d.dayNum}`}
                      >
                        {d.dayLabel[0]}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Right: Add Custom Habit */}
      <section className="sk-card">
        <div className="sk-card-header">
          <div>
            <h3 className="sk-card-title">Tambah Kebiasaan Kustom</h3>
            <span className="sk-card-sub">Sesuaikan rutinitas sehat dengan jadwal kuliahmu</span>
          </div>
        </div>

        <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--sk-ink-2)', marginBottom: 6 }}>Pilih Ikon</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {ICON_CHOICES.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setNewIcon(ic)}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    border: newIcon === ic ? '2px solid var(--sk-habit)' : '1px solid var(--sk-border)',
                    background: newIcon === ic ? 'var(--sk-habit-soft)' : 'var(--sk-surface-soft)',
                    fontSize: 17,
                    cursor: 'pointer'
                  }}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            className="sk-input"
            placeholder="Contoh: Kurangi kopi > 1 gelas, Stretching 10 mnt..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            maxLength={48}
            required
          />

          <button type="submit" className="sk-btn-primary" disabled={!newTitle.trim()}>
            <Plus size={15} /> Tambahkan Kebiasaan
          </button>
        </form>
      </section>
    </div>
  );
};

export default HabitTrackerView;
