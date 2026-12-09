import React, { useState, useEffect, useRef } from 'react';
import { Wind, Play, Square, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const PROTOCOLS = [
  {
    id: 'box',
    name: 'Box Breathing (4-4-4-4)',
    desc: 'Redakan stres deadline & tingkatkan fokus belajar dalam 2 menit.',
    totalCycles: 4,
    phases: [
      { key: 'inhale', label: 'Tarik Napas', seconds: 4 },
      { key: 'hold', label: 'Tahan', seconds: 4 },
      { key: 'exhale', label: 'Hembuskan', seconds: 4 },
      { key: 'hold', label: 'Tahan', seconds: 4 }
    ]
  },
  {
    id: 'sleep478',
    name: 'Relaksasi 4-7-8 (Anti-Insomnia)',
    desc: 'Menenangkan sistem saraf sebelum tidur setelah begadang.',
    totalCycles: 3,
    phases: [
      { key: 'inhale', label: 'Tarik Napas', seconds: 4 },
      { key: 'hold', label: 'Tahan Lembut', seconds: 7 },
      { key: 'exhale', label: 'Hembus Pelan', seconds: 8 }
    ]
  },
  {
    id: 'eye2020',
    name: 'Istirahat Mata 20-20-20',
    desc: 'Lihat objek berjarak ~6 meter selama 20 detik untuk cegah mata lelah layar.',
    totalCycles: 1,
    phases: [
      { key: 'hold', label: 'Lihat Jauh (6m)', seconds: 20 }
    ]
  }
];

export const BreathingResetView = ({ onShowToast }) => {
  const { focusBreathLogs = [], addFocusBreathLog } = useApp();

  const [protocolId, setProtocolId] = useState('box');
  const [isRunning, setIsRunning] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(4);
  const [cycle, setCycle] = useState(1);
  const elapsedRef = useRef(0);

  const protocol = PROTOCOLS.find((p) => p.id === protocolId) || PROTOCOLS[0];
  const currentPhase = protocol.phases[phaseIdx] || protocol.phases[0];

  useEffect(() => {
    setIsRunning(false);
    setPhaseIdx(0);
    setCycle(1);
    setSecondsLeft(protocol.phases[0].seconds);
    elapsedRef.current = 0;
  }, [protocolId]);

  useEffect(() => {
    if (!isRunning) return undefined;
    const timer = setInterval(() => {
      elapsedRef.current += 1;
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        // Advance phase
        const nextPhaseIdx = phaseIdx + 1;
        if (nextPhaseIdx < protocol.phases.length) {
          setPhaseIdx(nextPhaseIdx);
          return protocol.phases[nextPhaseIdx].seconds;
        }

        // Advance cycle
        if (cycle < protocol.totalCycles) {
          setCycle((c) => c + 1);
          setPhaseIdx(0);
          return protocol.phases[0].seconds;
        }

        // Completed session!
        setIsRunning(false);
        addFocusBreathLog({ mode: protocol.id, durationSec: elapsedRef.current });
        onShowToast?.({ message: `Sesi ${protocol.name} selesai! Pikiran lebih segar.` });
        setPhaseIdx(0);
        setCycle(1);
        return protocol.phases[0].seconds;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning, phaseIdx, cycle, protocol, addFocusBreathLog, onShowToast]);

  const handleToggle = () => {
    if (isRunning) {
      setIsRunning(false);
      setPhaseIdx(0);
      setCycle(1);
      setSecondsLeft(protocol.phases[0].seconds);
    } else {
      elapsedRef.current = 0;
      setPhaseIdx(0);
      setCycle(1);
      setSecondsLeft(protocol.phases[0].seconds);
      setIsRunning(true);
    }
  };

  return (
    <div className="sk-2col-grid animate-fade-in">
      <section className="sk-card">
        <div className="sk-card-header">
          <div className="sk-card-title-group">
            <div className="sk-cat-icon brand"><Wind size={18} /></div>
            <div>
              <h3 className="sk-card-title">Jeda Napas & Istirahat Mata</h3>
              <span className="sk-card-sub">Reset fokus sejenak di sela kuliah & tugas</span>
            </div>
          </div>
        </div>

        <div className="sk-tag-wrap" style={{ marginBottom: 12 }}>
          {PROTOCOLS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`sk-hub-pill ${protocolId === p.id ? 'active' : ''}`}
              style={{ padding: '7px 12px', fontSize: 12 }}
              onClick={() => setProtocolId(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="sk-breath-stage">
          <div className="sk-breath-orb-outer">
            <div className={`sk-breath-orb ${isRunning ? `phase-${currentPhase.key}` : ''}`}>
              <span className="sk-breath-phase">{isRunning ? currentPhase.label : 'Siap'}</span>
              <span className="sk-breath-count sk-num">{secondsLeft}</span>
            </div>
          </div>

          <p style={{ margin: '0 0 6px', fontSize: 13.5, fontWeight: 700, color: 'var(--sk-ink)' }}>
            {isRunning ? `Siklus ${cycle} dari ${protocol.totalCycles}` : protocol.name}
          </p>
          <p style={{ margin: '0 0 18px', fontSize: 12.5, color: 'var(--sk-ink-muted)', maxWidth: 360 }}>
            {protocol.desc}
          </p>

          <button type="button" className="sk-btn-primary" style={{ minWidth: 164 }} onClick={handleToggle}>
            {isRunning ? <Square size={15} /> : <Play size={15} />}
            <span>{isRunning ? 'Hentikan Sesi' : 'Mulai Sesi'}</span>
          </button>
        </div>
      </section>

      <section className="sk-card">
        <div className="sk-card-header">
          <div>
            <h3 className="sk-card-title">Riwayat Jeda Napas ({focusBreathLogs.length})</h3>
            <span className="sk-card-sub">Setiap jeda singkat membantu menurunkan stres akademik</span>
          </div>
        </div>

        {focusBreathLogs.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--sk-ink-muted)' }}>
            Belum ada sesi tercatat. Coba 1 sesi Box Breathing (4-4-4-4) atau Istirahat Mata 20 detik sekarang!
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {focusBreathLogs.slice(0, 10).map((log) => {
              const p = PROTOCOLS.find((x) => x.id === log.mode);
              return (
                <div
                  key={log.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'var(--sk-surface-soft)',
                    border: '1px solid var(--sk-border)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <CheckCircle2 size={15} color="#0D9488" />
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 800 }}>{p?.name || log.mode}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--sk-ink-muted)' }}>
                        {log.date} · Pukul {log.time}
                      </div>
                    </div>
                  </div>
                  <span className="sk-num" style={{ fontSize: 12, fontWeight: 800, color: 'var(--sk-brand-deep)' }}>
                    {log.durationSec} dtk
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default BreathingResetView;
