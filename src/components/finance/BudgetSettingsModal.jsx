import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  PieChart,
  Sparkles,
  Check,
  AlertTriangle,
  RotateCcw,
  Plus,
  Minus,
  Scale,
  Link2,
  CalendarDays
} from 'lucide-react';
import { formatRupiahNumber, parseRupiahNumber } from '../../utils/formatters';
import { CategoryIcon } from '../common/CategoryIcon';
import confetti from 'canvas-confetti';

const PRESETS = [
  {
    id: 'standard',
    name: 'Standar Anak Kos',
    desc: 'Seimbang makan, kos & kebutuhan',
    allocations: {
      'Makanan & minuman': 35,
      'Tagihan & utilitas': 25,
      'Kebutuhan Pribadi & Skincare': 15,
      'Transport & Bensin': 12,
      'Kebutuhan Kuliah & Print': 8,
      'Hiburan & Jajan': 5
    }
  },
  {
    id: 'frugal',
    name: 'Mode Hemat Ekstra',
    desc: 'Prioritas makan & kebutuhan pokok',
    allocations: {
      'Makanan & minuman': 45,
      'Tagihan & utilitas': 25,
      'Kebutuhan Pribadi & Skincare': 15,
      'Transport & Bensin': 10,
      'Kebutuhan Kuliah & Print': 5,
      'Hiburan & Jajan': 0
    }
  },
  {
    id: 'academic',
    name: 'Fokus Kuliah & Tugas',
    desc: 'Ekstra untuk print, buku & materi',
    allocations: {
      'Makanan & minuman': 30,
      'Tagihan & utilitas': 20,
      'Kebutuhan Kuliah & Print': 20,
      'Kebutuhan Pribadi & Skincare': 15,
      'Transport & Bensin': 10,
      'Hiburan & Jajan': 5
    }
  }
];

const QUICK_BUDGETS = [800000, 1000000, 1500000, 2000000, 3000000];

/**
 * Pure helper function to rebalance allocations to exactly targetSum (100%).
 * Completely free of external closure mutations, guaranteed safe in React Strict Mode.
 */
export const rebalanceAllocations = (list, targetSum = 100, preserveId = null) => {
  if (!list || list.length === 0) return list;
  const currentSum = list.reduce((s, c) => s + (Number(c.percentage) || 0), 0);
  const diff = targetSum - currentSum;
  if (diff === 0) return list;

  const copy = list.map((c) => ({ ...c, percentage: Number(c.percentage) || 0 }));

  if (diff < 0) {
    // Kelebihan (>100%): kurangi dari kategori selain preserveId
    let excess = Math.abs(diff);
    let candidates = copy.filter((c) => c.id !== preserveId && c.percentage > 0);
    if (candidates.length === 0) {
      candidates = copy.filter((c) => c.percentage > 0);
    }

    const candSum = candidates.reduce((s, c) => s + c.percentage, 0);
    if (candSum > 0) {
      let totalCut = 0;
      candidates.forEach((c) => {
        const cut = Math.min(c.percentage, Math.floor((c.percentage / candSum) * excess));
        c.percentage -= cut;
        totalCut += cut;
      });
      excess -= totalCut;
    }

    // Sisa pembulatan ke bawah
    while (excess > 0) {
      const active = candidates.filter((c) => c.percentage > 0);
      if (active.length === 0) {
        const anyActive = copy.filter((c) => c.percentage > 0);
        if (anyActive.length === 0) break;
        anyActive.sort((a, b) => b.percentage - a.percentage);
        anyActive[0].percentage -= 1;
      } else {
        active.sort((a, b) => b.percentage - a.percentage);
        active[0].percentage -= 1;
      }
      excess -= 1;
    }
  } else {
    // Kekurangan (<100%): tambahkan ke kategori lain yang terbesar jika preserveId sedang diturunkan,
    // atau ke kategori terbesar agar penyesuaian terasa natural.
    let deficit = diff;
    let candidates = copy.filter((c) => c.id !== preserveId);
    if (candidates.length === 0) candidates = copy;

    let target = candidates[0];
    let maxPct = -1;
    candidates.forEach((c) => {
      if (c.percentage > maxPct) {
        maxPct = c.percentage;
        target = c;
      }
    });

    if (target) {
      target.percentage += deficit;
    }
  }

  return copy;
};

const buildInitialAllocations = (categories, totalBudget) => {
  const initial = (categories || []).map((cat) => {
    let pct = cat.percentage;
    if (pct === undefined || pct === null) {
      pct = totalBudget > 0 ? Math.round(((cat.budget || 0) / totalBudget) * 100) : 0;
    }
    return {
      id: cat.id,
      name: cat.name,
      icon: cat.icon,
      color: cat.color || '#1665D8',
      percentage: Number(pct) || 0
    };
  });
  return rebalanceAllocations(initial, 100);
};

export const BudgetSettingsModal = ({
  isOpen,
  onClose,
  totalBudget = 1000000,
  categories = [],
  spentByCategory = {},
  cycleDays = 30,
  onSave
}) => {
  const [localTotalBudget, setLocalTotalBudget] = useState(totalBudget);
  const [totalInputStr, setTotalInputStr] = useState(formatRupiahNumber(totalBudget));
  const [allocations, setAllocations] = useState([]);
  const [initialSnapshot, setInitialSnapshot] = useState({ total: totalBudget, allocs: [] });
  const [lastModifiedId, setLastModifiedId] = useState(null);
  const [isAutoBalance, setIsAutoBalance] = useState(true);
  const [focusedCatId, setFocusedCatId] = useState(null);

  // Initialize allocations cleanly only when the modal transitions from closed to open
  const wasOpenRef = React.useRef(false);
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const balanced = buildInitialAllocations(categories, totalBudget);
      setLocalTotalBudget(totalBudget);
      setTotalInputStr(formatRupiahNumber(totalBudget));
      setAllocations(balanced);
      setInitialSnapshot({
        total: totalBudget,
        allocs: balanced.map((c) => ({ ...c }))
      });
      setLastModifiedId(null);
      setFocusedCatId(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, totalBudget, categories]);

  // Escape key closes modal safely (discards unsaved draft)
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const totalPercentage = useMemo(
    () => allocations.reduce((sum, item) => sum + (Number(item.percentage) || 0), 0),
    [allocations]
  );

  const isOverBudget = totalPercentage > 100;
  const isUnderBudget = totalPercentage < 100;
  const isTotalValid = localTotalBudget > 0;
  const isValid = totalPercentage === 100 && isTotalValid;

  const isDirty = useMemo(() => {
    if (localTotalBudget !== initialSnapshot.total) return true;
    if (allocations.length !== initialSnapshot.allocs.length) return true;
    return allocations.some((a, i) => a.percentage !== initialSnapshot.allocs[i]?.percentage);
  }, [localTotalBudget, allocations, initialSnapshot]);

  // Identify if current allocations match one of the templates (Recognition over Recall)
  const activePresetId = useMemo(() => {
    for (const preset of PRESETS) {
      const normalized = rebalanceAllocations(
        allocations.map((cat) => ({
          ...cat,
          percentage:
            preset.allocations[cat.name] !== undefined
              ? preset.allocations[cat.name]
              : cat.percentage
        })),
        100
      );
      const matches = normalized.every(
        (n, idx) => n.percentage === allocations[idx]?.percentage
      );
      if (matches) return preset.id;
    }
    return null;
  }, [allocations]);

  // Count categories whose new allocation would fall below current cycle spending
  const underSpentCount = useMemo(() => {
    return allocations.filter((cat) => {
      const spent = spentByCategory[(cat.name || '').toLowerCase()] || 0;
      if (spent <= 0) return false;
      const nominal = Math.round((localTotalBudget * (cat.percentage || 0)) / 100);
      return nominal < spent;
    }).length;
  }, [allocations, localTotalBudget, spentByCategory]);

  const dailyEstimate = useMemo(() => {
    const safeDays = Math.max(1, Number(cycleDays) || 30);
    return Math.round((localTotalBudget || 0) / safeDays);
  }, [localTotalBudget, cycleDays]);

  const focusedCat = useMemo(
    () => allocations.find((c) => c.id === focusedCatId) || null,
    [allocations, focusedCatId]
  );

  const handleTotalBudgetChange = (e) => {
    const rawVal = parseRupiahNumber(e.target.value);
    setLocalTotalBudget(rawVal || 0);
    setTotalInputStr(rawVal ? formatRupiahNumber(rawVal) : '');
  };

  const handleQuickBudgetSelect = (val) => {
    setLocalTotalBudget(val);
    setTotalInputStr(formatRupiahNumber(val));
  };

  const handlePercentageChange = (catId, newPct) => {
    setLastModifiedId(catId);
    setFocusedCatId(catId);
    const clampedPct = Math.max(0, Math.min(100, Math.round(Number(newPct) || 0)));

    setAllocations((prev) => {
      const updated = prev.map((cat) =>
        cat.id === catId ? { ...cat, percentage: clampedPct } : cat
      );
      if (isAutoBalance) {
        return rebalanceAllocations(updated, 100, catId);
      }
      return updated;
    });
  };

  const adjustStep = (catId, delta) => {
    setLastModifiedId(catId);
    setFocusedCatId(catId);
    setAllocations((prev) => {
      const target = prev.find((cat) => cat.id === catId);
      if (!target) return prev;
      const next = Math.max(0, Math.min(100, (target.percentage || 0) + delta));
      const updated = prev.map((cat) =>
        cat.id === catId ? { ...cat, percentage: next } : cat
      );
      if (isAutoBalance) {
        return rebalanceAllocations(updated, 100, catId);
      }
      return updated;
    });
  };

  const applyPreset = (preset) => {
    setAllocations((prev) => {
      const updated = prev.map((cat) => {
        const presetVal = preset.allocations[cat.name];
        return presetVal !== undefined ? { ...cat, percentage: presetVal } : cat;
      });
      return rebalanceAllocations(updated, 100);
    });
  };

  const distributeEqually = () => {
    if (allocations.length === 0) return;
    const basePct = Math.floor(100 / allocations.length);
    const remainder = 100 - basePct * allocations.length;

    setAllocations((prev) =>
      prev.map((cat, idx) => ({
        ...cat,
        percentage: idx === 0 ? basePct + remainder : basePct
      }))
    );
  };

  const autoBalanceTo100 = () => {
    setAllocations((prev) => rebalanceAllocations(prev, 100, lastModifiedId));
  };

  const handleReset = () => {
    setLocalTotalBudget(initialSnapshot.total);
    setTotalInputStr(formatRupiahNumber(initialSnapshot.total));
    setAllocations(initialSnapshot.allocs.map((c) => ({ ...c })));
    setLastModifiedId(null);
  };

  const handleSave = () => {
    if (!isValid) return;

    const updatedCategories = categories.map((cat) => {
      const matchAlloc = allocations.find((a) => a.id === cat.id);
      const pct = matchAlloc ? matchAlloc.percentage : cat.percentage || 0;
      const calculatedBudget = Math.round((localTotalBudget * pct) / 100);

      return {
        ...cat,
        percentage: pct,
        budget: calculatedBudget
      };
    });

    onSave(localTotalBudget, updatedCategories);
    confetti({ particleCount: 30, spread: 48, origin: { y: 0.8 } });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fn-dialog-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bset-modal-title"
    >
      <div
        className="fn-dialog-shell fn-bset-shell"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Sticky Precision Header (Clean Exit, Zero Duplicate Save Button) */}
        <div className="fn-modal-header">
          <div className="fn-modal-header-left">
            <div className="fn-bset-header-icon">
              <PieChart size={18} />
            </div>
            <div>
              <h3 id="bset-modal-title" className="fn-modal-title">
                Atur Alokasi Budget
              </h3>
              <p className="fn-modal-subtitle">
                Tentukan plafon siklus &amp; porsi tiap kategori pengeluaran
              </p>
            </div>
          </div>
          <button
            type="button"
            className="fn-modal-close"
            onClick={onClose}
            aria-label="Tutup tanpa menyimpan"
            title="Tutup (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* 2. Pinned Allocation Status Strip (Always visible while scrolling - Heuristic #1) */}
        <div className="fn-bset-sticky-bar">
          <div className="fn-bset-sticky-top">
            <div className="fn-bset-sticky-label">
              {focusedCat ? (
                <>
                  <span
                    className="fn-bset-dot"
                    style={{ backgroundColor: focusedCat.color }}
                  />
                  <span className="fn-bset-focus-name">{focusedCat.name}</span>
                  <span className="fn-bset-focus-val">
                    {focusedCat.percentage}% · Rp{' '}
                    {Math.round(
                      (localTotalBudget * (focusedCat.percentage || 0)) / 100
                    ).toLocaleString('id-ID')}
                  </span>
                </>
              ) : (
                <>
                  <span>Distribusi Total</span>
                  <span className="fn-bset-total-pct">{totalPercentage}%</span>
                </>
              )}
            </div>

            <div className="fn-bset-sticky-right">
              {totalPercentage !== 100 && (
                <button
                  type="button"
                  className="fn-bset-fix-btn"
                  onClick={autoBalanceTo100}
                >
                  <Sparkles size={11} />
                  <span>Paskan 100%</span>
                </button>
              )}
              <span
                className={`fn-bset-status-pill ${
                  totalPercentage === 100
                    ? 'safe'
                    : isOverBudget
                    ? 'over'
                    : 'under'
                }`}
              >
                {totalPercentage === 100 ? (
                  <>
                    <Check size={11} />
                    <span>Pas 100%</span>
                  </>
                ) : isOverBudget ? (
                  <>
                    <AlertTriangle size={11} />
                    <span>Lebih {totalPercentage - 100}%</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={11} />
                    <span>Kurang {100 - totalPercentage}%</span>
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Interactive Multi-Segment Distribution Bar (No native overlapping tooltip) */}
          <div
            className="fn-bset-dist-track"
            onMouseLeave={() => setFocusedCatId(null)}
          >
            {allocations.map((cat) => {
              if (!cat.percentage || cat.percentage <= 0) return null;
              const isHighlighted = focusedCatId === cat.id;
              return (
                <div
                  key={cat.id}
                  className={`fn-bset-dist-seg ${
                    focusedCatId && !isHighlighted ? 'dimmed' : ''
                  } ${isHighlighted ? 'highlighted' : ''}`}
                  style={{
                    width: `${
                      (cat.percentage / Math.max(100, totalPercentage)) * 100
                    }%`,
                    backgroundColor: cat.color
                  }}
                  onMouseEnter={() => setFocusedCatId(cat.id)}
                />
              );
            })}
          </div>
        </div>

        {/* 3. Scrollable Content Body */}
        <div className="fn-modal-body fn-bset-body">
          {/* Section A: Total Plafon Bulanan */}
          <div className="fn-bset-total-card">
            <div className="fn-bset-total-head">
              <label htmlFor="bset-total-input" className="fn-field-label">
                Total Plafon Siklus
              </label>
              <span className="fn-bset-daily-chip">
                <CalendarDays size={11} />
                <span>≈ Rp {dailyEstimate.toLocaleString('id-ID')} / hari</span>
              </span>
            </div>

            <div className="fn-input-prefix-wrap">
              <span className="fn-input-prefix">Rp</span>
              <input
                id="bset-total-input"
                type="text"
                inputMode="numeric"
                value={totalInputStr}
                onChange={handleTotalBudgetChange}
                className="fn-input has-prefix fn-bset-total-input"
                placeholder="1.500.000"
              />
            </div>

            {!isTotalValid && (
              <div className="fn-bset-inline-warn">
                <AlertTriangle size={12} />
                <span>Nominal total budget harus lebih dari Rp 0.</span>
              </div>
            )}

            <div className="fn-bset-quick-row">
              {QUICK_BUDGETS.map((val) => (
                <button
                  key={val}
                  type="button"
                  className={`fn-bset-quick-chip ${
                    localTotalBudget === val ? 'active' : ''
                  }`}
                  onClick={() => handleQuickBudgetSelect(val)}
                >
                  {val >= 1000000
                    ? `${(val / 1000000).toLocaleString('id-ID')} Jt`
                    : `${val / 1000} Rb`}
                </button>
              ))}
            </div>
          </div>

          {/* Section B: Auto-Balance Switch & Quick Templates */}
          <div className="fn-bset-controls-group">
            <div
              className="fn-toggle-card fn-bset-auto-row"
              role="switch"
              aria-checked={isAutoBalance}
              tabIndex={0}
              onClick={() => {
                const nextVal = !isAutoBalance;
                setIsAutoBalance(nextVal);
                if (nextVal && totalPercentage !== 100) {
                  setAllocations((prev) =>
                    rebalanceAllocations(prev, 100, lastModifiedId)
                  );
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  const nextVal = !isAutoBalance;
                  setIsAutoBalance(nextVal);
                  if (nextVal && totalPercentage !== 100) {
                    setAllocations((prev) =>
                      rebalanceAllocations(prev, 100, lastModifiedId)
                    );
                  }
                }
              }}
            >
              <div className="fn-bset-auto-left">
                <div className={`fn-bset-auto-icon ${isAutoBalance ? 'on' : ''}`}>
                  <Link2 size={15} />
                </div>
                <div className="fn-toggle-text">
                  <strong>Seimbangkan 100% Otomatis</strong>
                  <span>
                    {isAutoBalance
                      ? 'Kategori lain menyesuaikan otomatis saat slider digeser'
                      : 'Mode bebas: atur manual tiap kategori lalu paskan ke 100%'}
                  </span>
                </div>
              </div>
              <div className={`fn-switch ${isAutoBalance ? 'on' : ''}`}>
                <div className="fn-switch-thumb" />
              </div>
            </div>

            {/* Templates Header & Pills */}
            <div className="fn-bset-template-section">
              <div className="fn-bset-sec-head">
                <span className="fn-bset-sec-label">Template Alokasi</span>
                <button
                  type="button"
                  className="fn-bset-equal-btn"
                  onClick={distributeEqually}
                >
                  <Scale size={12} />
                  <span>Bagi Rata</span>
                </button>
              </div>
              <div className="fn-bset-presets-grid">
                {PRESETS.map((p) => {
                  const isActive = activePresetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`fn-bset-preset-card ${isActive ? 'active' : ''}`}
                      onClick={() => applyPreset(p)}
                    >
                      <div className="fn-bset-preset-top">
                        <span className="fn-bset-preset-name">{p.name}</span>
                        {isActive && <Check size={12} className="fn-bset-preset-check" />}
                      </div>
                      <span className="fn-bset-preset-desc">{p.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section C: Category Sliders */}
          <div className="fn-bset-cats-section">
            <div className="fn-bset-sec-head">
              <span className="fn-bset-sec-label">
                Alokasi per Kategori ({allocations.length})
              </span>
              {underSpentCount > 0 ? (
                <span className="fn-bset-sec-warn">
                  <AlertTriangle size={11} />
                  <span>{underSpentCount} di bawah terpakai</span>
                </span>
              ) : (
                <span className="fn-bset-sec-hint">Geser atau atur ±5%</span>
              )}
            </div>

            <div className="fn-bset-cats-list">
              {allocations.map((cat) => {
                const nominal = Math.round(
                  (localTotalBudget * (cat.percentage || 0)) / 100
                );
                const spent = spentByCategory[(cat.name || '').toLowerCase()] || 0;
                const isBelowSpent = spent > 0 && nominal < spent;
                const isFocused = focusedCatId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className={`fn-bset-cat-card ${isFocused ? 'focused' : ''} ${
                      isBelowSpent ? 'warn' : ''
                    }`}
                    onMouseEnter={() => setFocusedCatId(cat.id)}
                    onMouseLeave={() => setFocusedCatId(null)}
                  >
                    <div className="fn-bset-cat-top">
                      <div className="fn-bset-cat-left">
                        <div className="fn-bset-cat-icon has-3d-icon">
                          <CategoryIcon
                            category={cat.name}
                            icon={cat.icon}
                            size={30}
                          />
                        </div>
                        <div className="fn-bset-cat-info">
                          <div className="fn-bset-cat-name">{cat.name}</div>
                          <div className="fn-bset-cat-meta">
                            <span className="fn-bset-cat-nominal">
                              Rp {nominal.toLocaleString('id-ID')}
                            </span>
                            {spent > 0 && (
                              <span
                                className={`fn-bset-spent-tag ${
                                  isBelowSpent ? 'danger' : ''
                                }`}
                              >
                                {isBelowSpent
                                  ? `Terpakai Rp ${spent.toLocaleString('id-ID')}!`
                                  : `Terpakai Rp ${spent.toLocaleString('id-ID')}`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Tactile Stepper + Numeric Input */}
                      <div className="fn-bset-stepper">
                        <button
                          type="button"
                          className="fn-bset-step-btn"
                          onClick={() => adjustStep(cat.id, -5)}
                          disabled={cat.percentage <= 0}
                          aria-label={`Kurangi 5% untuk ${cat.name}`}
                        >
                          <Minus size={12} />
                        </button>

                        <div className="fn-bset-pct-box">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={cat.percentage}
                            onFocus={() => setFocusedCatId(cat.id)}
                            onChange={(e) =>
                              handlePercentageChange(cat.id, e.target.value)
                            }
                            className="fn-bset-pct-input"
                            aria-label={`Persentase ${cat.name}`}
                          />
                          <span className="fn-bset-pct-unit">%</span>
                        </div>

                        <button
                          type="button"
                          className="fn-bset-step-btn"
                          onClick={() => adjustStep(cat.id, 5)}
                          disabled={cat.percentage >= 100}
                          aria-label={`Tambah 5% untuk ${cat.name}`}
                        >
                          <Plus size={12} />
                        </button>
                      </div>
                    </div>

                    {/* Custom Styled Range Slider with Filled Track */}
                    <div className="fn-bset-slider-wrap">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={cat.percentage}
                        onFocus={() => setFocusedCatId(cat.id)}
                        onChange={(e) =>
                          handlePercentageChange(cat.id, e.target.value)
                        }
                        className="fn-bset-range"
                        style={{
                          '--slider-color': cat.color,
                          '--slider-pct': `${cat.percentage}%`
                        }}
                        aria-label={`Slider alokasi ${cat.name}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Sticky Precision Footer (Clear Cancel, Optional Reset, Single Primary Save CTA) */}
        <div className="fn-modal-footer fn-bset-footer">
          <div className="fn-bset-footer-left">
            {isDirty && (
              <button
                type="button"
                className="fn-bset-reset-btn"
                onClick={handleReset}
                title="Kembalikan ke pengaturan sebelum diubah"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="fn-bset-footer-right">
            <button
              type="button"
              className="fn-outline-btn"
              onClick={onClose}
            >
              Batal
            </button>
            <button
              type="button"
              className="fn-primary-btn fn-bset-save-btn"
              onClick={handleSave}
              disabled={!isValid}
              title={
                !isTotalValid
                  ? 'Total budget harus lebih dari Rp 0'
                  : !isValid
                  ? `Total alokasi saat ini ${totalPercentage}% (harus pas 100%)`
                  : 'Simpan perubahan alokasi budget'
              }
            >
              {!isTotalValid ? (
                <span>Isi Total Plafon</span>
              ) : isOverBudget ? (
                <span>Lebih {totalPercentage - 100}%</span>
              ) : isUnderBudget ? (
                <span>Kurang {100 - totalPercentage}%</span>
              ) : (
                <>
                  <Check size={14} />
                  <span>Simpan Alokasi</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BudgetSettingsModal;
