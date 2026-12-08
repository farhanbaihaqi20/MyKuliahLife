import React, { useState, useEffect } from 'react';
import { X, Check, BookOpen } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const COLOR_OPTIONS = [
  '#1665D8',
  '#0D9488',
  '#7C3AED',
  '#DB2777',
  '#EA580C',
  '#16A34A',
  '#4F46E5',
  '#CA8A04'
];

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export default function EditCourseModal({ course, isOpen, onClose }) {
  const { updateCourse } = useApp();

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    sks: 3,
    lecturer: '',
    room: '',
    dayOfWeek: 'Senin',
    startTime: '08:00',
    endTime: '10:30',
    color: '#1665D8',
    semester: 1
  });

  useEffect(() => {
    if (course && isOpen) {
      setFormData({
        name: course.name || '',
        code: course.code || '',
        sks: course.sks || 3,
        lecturer: course.lecturer || '',
        room: course.room || '',
        dayOfWeek: course.dayOfWeek || 'Senin',
        startTime: course.startTime || '08:00',
        endTime: course.endTime || '10:30',
        color: course.color || '#1665D8',
        semester: course.semester || 1
      });
    }
  }, [course, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || !course) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    updateCourse(course.id, {
      name: formData.name.trim(),
      code: formData.code.trim() || 'MK',
      sks: Number(formData.sks) || 3,
      lecturer: formData.lecturer.trim() || 'Dosen Pengampu',
      room: formData.room.trim() || 'Ruang Kuliah',
      dayOfWeek: formData.dayOfWeek,
      startTime: formData.startTime,
      endTime: formData.endTime,
      color: formData.color,
      semester: Number(formData.semester)
    });

    onClose();
  };

  return (
    <div
      className="fn-dialog-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="editcourse-modal-title"
    >
      <div className="fn-dialog-shell" onClick={(e) => e.stopPropagation()}>
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="fn-paybill-header-icon">
              <BookOpen size={18} />
            </div>
            <div>
              <h3 id="editcourse-modal-title" className="fn-modal-title">
                Edit Mata Kuliah
              </h3>
              <p className="fn-modal-subtitle">
                Perbarui rincian jadwal, ruang, dan dosen pengampu
              </p>
            </div>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            aria-label="Tutup"
            title="Tutup (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        <form id="edit-course-form" onSubmit={handleSubmit} className="fn-modal-body fn-qa-form">
          <div className="fn-field">
            <label className="fn-field-label">Nama Mata Kuliah</label>
            <input
              type="text"
              required
              className="fn-input"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="cth: Pemrograman Web Lanjut"
            />
          </div>

          <div className="fn-form-row-2">
            <div className="fn-field">
              <label className="fn-field-label">Kode Matkul</label>
              <input
                type="text"
                className="fn-input"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                placeholder="IF3101"
              />
            </div>
            <div className="fn-field">
              <label className="fn-field-label">Bobot SKS</label>
              <select
                className="fn-input"
                value={formData.sks}
                onChange={(e) => setFormData({ ...formData, sks: Number(e.target.value) })}
              >
                {[1, 2, 3, 4, 5, 6].map((s) => (
                  <option key={s} value={s}>
                    {s} SKS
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
                className="fn-input"
                value={formData.lecturer}
                onChange={(e) => setFormData({ ...formData, lecturer: e.target.value })}
                placeholder="Nama Dosen"
              />
            </div>
            <div className="fn-field">
              <label className="fn-field-label">Ruang Kuliah</label>
              <input
                type="text"
                className="fn-input"
                value={formData.room}
                onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                placeholder="Ruang Teori 401"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            <div className="fn-field">
              <label className="fn-field-label">Hari</label>
              <select
                className="fn-input"
                value={formData.dayOfWeek}
                onChange={(e) => setFormData({ ...formData, dayOfWeek: e.target.value })}
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="fn-field">
              <label className="fn-field-label">Mulai</label>
              <input
                type="time"
                className="fn-input"
                value={formData.startTime}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
              />
            </div>
            <div className="fn-field">
              <label className="fn-field-label">Selesai</label>
              <input
                type="time"
                className="fn-input"
                value={formData.endTime}
                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
              />
            </div>
          </div>

          <div className="fn-field">
            <label className="fn-field-label">Warna Label</label>
            <div className="fn-swatches-row">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`fn-swatch-btn ${formData.color === c ? 'active' : ''}`}
                  style={{ background: c }}
                  onClick={() => setFormData({ ...formData, color: c })}
                  aria-label={`Pilih warna ${c}`}
                >
                  {formData.color === c && <Check size={14} />}
                </button>
              ))}
            </div>
          </div>
        </form>

        <div className="fn-modal-footer">
          <button type="button" className="fn-outline-btn" onClick={onClose}>
            Batal
          </button>
          <button type="submit" form="edit-course-form" className="fn-primary-btn">
            <Check size={15} />
            <span>Simpan Perubahan</span>
          </button>
        </div>
      </div>
    </div>
  );
}
