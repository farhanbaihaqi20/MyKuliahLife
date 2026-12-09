import React, { useState, useMemo } from 'react';
import { Smile, Trash2, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getPastDateStrings } from '../../utils/wellnessAnalytics';

const MOOD_OPTIONS = [
  { value: 1, emoji: '😢', label: 'Buruk' },
  { value: 2, emoji: '😕', label: 'Lelah' },
  { value: 3, emoji: '😐', label: 'Biasa' },
  { value: 4, emoji: '😊', label: 'Baik' },
  { value: 5, emoji: '🤩', label: 'Prima' }
];

const CONTEXT_TAGS = ['Tugas/Kuliah', 'Kurang Tidur', 'Produktif', 'Olahraga', 'Kafein', 'Keuangan', 'Sosial', 'Me-time'];

export const MoodCheckinView = ({ onShowToast }) => {
  const { moodLogs = [], todayMood, setTodayMood, deleteMoodLog } = useApp();

  const [selectedMood, setSelectedMood] = useState(todayMood?.mood || 4);
  const [selectedTags, setSelectedTags] = useState(Array.isArray(todayMood?.tags) ? todayMood.tags : []);
  const [notes, setNotes] = useState(todayMood?.notes || '');

  const days14 = useMemo(() => {
    const map = new Map((moodLogs || []).map((l) => [l.date, l]));
    return getPastDateStrings(14).map((d) => ({
      ...d,
      log: map.get(d.dateStr) || null
    }));
  }, [moodLogs]);

  const toggleTag = (tag) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setTodayMood({ mood: selectedMood, tags: selectedTags, notes });
    onShowToast?.({ message: 'Refleksi mood hari ini tersimpan' });
  };

  return (
    <div className="sk-2col-grid animate-fade-in">
      <section className="sk-card">
        <div className="sk-card-header">
          <div className="sk-card-title-group">
            <div className="sk-cat-icon mood"><Smile size={18} /></div>
            <div>
              <h3 className="sk-card-title">Check-in Mood & Refleksi</h3>
              <span className="sk-card-sub">Kenali pemicu stres atau energi positifmu setiap hari</span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="sk-mood-row" style={{ marginBottom: 0 }}>
            {MOOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`sk-mood-btn ${selectedMood === opt.value ? 'active' : ''}`}
                onClick={() => setSelectedMood(opt.value)}
              >
                <span className="emoji">{opt.emoji}</span>
                <span className="lbl">{opt.label}</span>
              </button>
            ))}
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--sk-ink-2)', marginBottom: 8 }}>
              Apa yang paling memengaruhi harimu?
            </div>
            <div className="sk-tag-wrap">
              {CONTEXT_TAGS.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    className={`sk-tag-chip ${active ? 'active' : ''}`}
                    onClick={() => toggleTag(tag)}
                  >
                    {active ? '✓ ' : '+ '}{tag}
                  </button>
                );
              })}
            </div>
          </div>

          <input
            type="text"
            className="sk-input"
            placeholder="Catatan refleksi singkat (opsional, maks 100 karakter)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={100}
          />

          <button type="submit" className="sk-btn-primary">
            <CheckCircle2 size={15} /> {todayMood ? 'Perbarui Mood Hari Ini' : 'Simpan Mood Hari Ini'}
          </button>
        </form>
      </section>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* 14-Day Visual Mood Heatmap */}
        <section className="sk-card">
          <div className="sk-card-header">
            <div>
              <h3 className="sk-card-title">Kalender Mood 14 Hari</h3>
              <span className="sk-card-sub">Lihat ritme emosional dua minggu terakhir</span>
            </div>
          </div>
          <div className="sk-heatmap-grid">
            {days14.map((d) => {
              const info = d.log ? MOOD_OPTIONS.find((m) => m.value === Number(d.log.mood)) : null;
              return (
                <div
                  key={d.dateStr}
                  className={`sk-heatmap-cell ${info ? 'has-mood' : ''}`}
                  title={`${d.dayLabel} ${d.dayNum}: ${info ? info.label : 'Belum dicatat'}`}
                >
                  <span style={{ fontSize: 10, fontWeight: 700, color: d.isToday ? 'var(--sk-brand-deep)' : 'var(--sk-ink-muted)' }}>
                    {d.dayNum}
                  </span>
                  <span style={{ fontSize: 18, lineHeight: 1.1 }}>{info ? info.emoji : '·'}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="sk-card">
          <div className="sk-card-header">
            <h3 className="sk-card-title">Riwayat Refleksi ({moodLogs.length})</h3>
          </div>
          {moodLogs.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--sk-ink-muted)' }}>Belum ada catatan mood tersimpan.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {moodLogs.slice(0, 10).map((log) => {
                const info = MOOD_OPTIONS.find((m) => m.value === Number(log.mood)) || MOOD_OPTIONS[2];
                return (
                  <div
                    key={log.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 13,
                      background: 'var(--sk-surface-soft)',
                      border: '1px solid var(--sk-border)'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                        {info.emoji} {info.label}
                        <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--sk-ink-muted)', marginLeft: 8 }}>
                          {new Date(log.date).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      {Array.isArray(log.tags) && log.tags.length > 0 && (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                          {log.tags.map((t) => (
                            <span key={t} style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: 'var(--sk-mood-soft)', color: 'var(--sk-mood-deep)' }}>
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                      {log.notes && <div style={{ fontSize: 12, color: 'var(--sk-ink-2)', marginTop: 4 }}>"{log.notes}"</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteMoodLog(log.id)}
                      style={{ border: 'none', background: 'transparent', color: '#94A3B8', cursor: 'pointer', padding: 4 }}
                      title="Hapus"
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
    </div>
  );
};

export default MoodCheckinView;
