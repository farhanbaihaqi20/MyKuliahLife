import React, { useState, useRef } from 'react';
import { ArrowDown, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const DEADZONE_PX = 16;
const PULL_THRESHOLD = 66;
const MAX_PULL = 84;

export const PullToRefresh = ({ children }) => {
  const { triggerSync, isGuestMode, isQuickAddOpen, isCycleModalOpen, isOnboardingOpen } = useApp();

  const [pullDistance, setPullDistance] = useState(0);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'pulling' | 'ready' | 'refreshing' | 'done'
  const [doneText, setDoneText] = useState('Data diperbarui');

  const wrapperRef = useRef(null);
  const startYRef = useRef(null);
  const startXRef = useRef(null);
  const isTrackingRef = useRef(false);
  const phaseRef = useRef('idle');

  const setPhaseSafe = (next) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const isAtScrollTop = () => {
    if (typeof window === 'undefined') return false;
    const docScrollTop = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    if (docScrollTop > 1) return false;
    const frame = wrapperRef.current?.closest('.mobile-device-frame');
    if (frame && frame.scrollTop > 1) return false;
    return true;
  };

  const handleTouchStart = (e) => {
    if (phaseRef.current === 'refreshing' || phaseRef.current === 'done') return;
    if (isQuickAddOpen || isCycleModalOpen || isOnboardingOpen) return;
    if (e.touches.length !== 1) return;

    const target = e.target;
    if (
      target instanceof Element &&
      target.closest('.modal-overlay, .debt-modal-backdrop, .hero-carousel-wrapper, input, textarea, select')
    ) {
      return;
    }

    if (!isAtScrollTop()) return;

    startYRef.current = e.touches[0].clientY;
    startXRef.current = e.touches[0].clientX;
    isTrackingRef.current = true;
  };

  const handleTouchMove = (e) => {
    if (!isTrackingRef.current || startYRef.current === null) return;
    if (phaseRef.current === 'refreshing' || phaseRef.current === 'done') return;

    const currY = e.touches[0].clientY;
    const currX = e.touches[0].clientX;
    const dy = currY - startYRef.current;
    const dx = currX - startXRef.current;

    // Immediately yield to normal vertical scroll-down (finger moving up) or horizontal swipe
    if (dy <= 0 || Math.abs(dx) > Math.abs(dy) * 1.1) {
      if (phaseRef.current !== 'idle') {
        setPullDistance(0);
        setPhaseSafe('idle');
      }
      if (dy < -4 || Math.abs(dx) > 14) {
        isTrackingRef.current = false;
      }
      return;
    }

    if (!isAtScrollTop()) {
      isTrackingRef.current = false;
      if (phaseRef.current !== 'idle') {
        setPullDistance(0);
        setPhaseSafe('idle');
      }
      return;
    }

    // Deadzone so tiny accidental taps/micro-scrolls never trigger indicator
    if (dy < DEADZONE_PX) return;

    const effectiveDy = dy - DEADZONE_PX;
    const damped = Math.min(MAX_PULL, Math.round(effectiveDy * 0.45));
    setPullDistance(damped);
    setPhaseSafe(damped >= PULL_THRESHOLD ? 'ready' : 'pulling');
  };

  const handleTouchEnd = async () => {
    if (!isTrackingRef.current) return;
    isTrackingRef.current = false;
    startYRef.current = null;
    startXRef.current = null;

    if (phaseRef.current === 'ready') {
      setPhaseSafe('refreshing');
      setPullDistance(54);

      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(12);
        }
      } catch {
        // ignore
      }

      const startTime = Date.now();
      let resultMsg = 'Data diperbarui';
      try {
        if (isGuestMode) {
          resultMsg = 'Data lokal siap';
        } else {
          const res = await triggerSync();
          resultMsg = res?.success ? 'Data diperbarui' : 'Mode offline lokal';
        }
      } catch {
        resultMsg = 'Gagal menyegarkan';
      }

      const elapsed = Date.now() - startTime;
      const waitMs = Math.max(0, 620 - elapsed);
      if (waitMs > 0) {
        await new Promise((r) => setTimeout(r, waitMs));
      }

      setDoneText(resultMsg);
      setPhaseSafe('done');
      setTimeout(() => {
        setPullDistance(0);
        setPhaseSafe('idle');
      }, 720);
    } else {
      setPullDistance(0);
      setPhaseSafe('idle');
    }
  };

  const isVisible = phase !== 'idle' && pullDistance > 4;
  const pullProgress = Math.min(1, pullDistance / PULL_THRESHOLD);
  const capsuleTranslateY =
    phase === 'refreshing' || phase === 'done'
      ? 14
      : Math.max(-48, pullDistance - 44);

  return (
    <div
      ref={wrapperRef}
      className="ptr-wrapper"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {/* Floating Native SwipeRefresh Capsule (Page stays cleanly anchored — zero white top gap!) */}
      <div
        className={`ptr-indicator-layer ${isVisible ? 'is-visible' : ''}`}
        style={{
          transform: `translate3d(-50%, ${capsuleTranslateY}px, 0)`,
          opacity: isVisible ? (phase === 'refreshing' || phase === 'done' ? 1 : pullProgress) : 0
        }}
        aria-live="polite"
      >
        <div className={`ptr-capsule is-${phase}`}>
          {phase === 'refreshing' ? (
            <>
              <RefreshCw size={14} className="spin" />
              <span>Menyegarkan data...</span>
            </>
          ) : phase === 'done' ? (
            <>
              <CheckCircle2 size={14} />
              <span>{doneText}</span>
            </>
          ) : (
            <>
              <ArrowDown
                size={14}
                className="ptr-arrow"
                style={{
                  transform: phase === 'ready' ? 'rotate(180deg)' : 'rotate(0deg)'
                }}
              />
              <span>{phase === 'ready' ? 'Lepas untuk menyegarkan' : 'Tarik untuk menyegarkan'}</span>
            </>
          )}
        </div>
      </div>

      {/* Render children directly without transform/will-change so native scrolling & layout stay 100% intact */}
      {children}
    </div>
  );
};

export default PullToRefresh;
