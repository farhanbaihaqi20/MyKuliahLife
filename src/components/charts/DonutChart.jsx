import React, { useState } from 'react';
import { maskMoney } from '../../utils/formatters';

export const DonutChart = ({
  items,
  totalAmount,
  centerLabel = 'Pengeluaran',
  size = 204,
  strokeWidth = 22,
  isBalanceVisible = true,
  showLegend = false,
  onSliceClick
}) => {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!items || items.length === 0 || totalAmount <= 0) {
    return (
      <div style={{ textAlign: 'center', padding: '28px 0', color: '#94A3B8', fontSize: '13px' }}>
        Belum ada data pengeluaran untuk periode ini
      </div>
    );
  }

  const radius = (size - strokeWidth - 6) / 2;
  const circumference = 2 * Math.PI * radius;
  const hasMultiple = items.length > 1;
  const gapLen = hasMultiple ? 3.5 : 0;
  let currentOffset = 0;

  const slices = items.map((item) => {
    const rawPct = Math.min(100, Math.max(0, (item.amount / totalAmount) * 100));
    const arcLen = Math.max(0, (rawPct / 100) * circumference - gapLen);
    const strokeDasharray = `${arcLen} ${circumference}`;
    const strokeDashoffset = -currentOffset;
    currentOffset += (rawPct / 100) * circumference;

    return {
      ...item,
      percentage: Math.round(rawPct),
      strokeDasharray,
      strokeDashoffset
    };
  });

  const activeSlice = hoveredIdx !== null ? slices[hoveredIdx] : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '6px 0' }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ transform: 'rotate(-90deg)', overflow: 'visible' }}
        >
          {/* Subtle Track Ring */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#F1F5F9"
            strokeWidth={strokeWidth}
          />
          {/* Interactive Slices */}
          {slices.map((slice, i) => {
            const isHovered = hoveredIdx === i;
            const isDimmed = hoveredIdx !== null && !isHovered;
            return (
              <circle
                key={slice.label || i}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={slice.color || '#1665D8'}
                strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={slice.strokeDasharray}
                strokeDashoffset={slice.strokeDashoffset}
                strokeLinecap="butt"
                onClick={() => onSliceClick && onSliceClick(slice)}
                onKeyDown={(e) => {
                  if (onSliceClick && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSliceClick(slice);
                  }
                }}
                role={onSliceClick ? 'button' : undefined}
                tabIndex={onSliceClick ? 0 : undefined}
                aria-label={`${slice.label}: ${maskMoney(slice.amount, isBalanceVisible)} (${slice.percentage}%)`}
                onFocus={() => setHoveredIdx(i)}
                onBlur={() => setHoveredIdx(null)}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{
                  cursor: onSliceClick ? 'pointer' : 'default',
                  opacity: isDimmed ? 0.35 : 1,
                  transition: 'stroke-width 0.18s ease, opacity 0.18s ease'
                }}
              >
                <title>
                  {`${slice.label}: ${maskMoney(slice.amount, isBalanceVisible)} (${slice.percentage}%)`}
                </title>
              </circle>
            );
          })}
        </svg>

        {/* Dynamic Center Readout (Respects Privacy Mode!) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '24px',
            pointerEvents: 'none'
          }}
        >
          <span
            style={{
              fontSize: '10.5px',
              fontWeight: 700,
              color: activeSlice ? activeSlice.color || '#1665D8' : '#64748B',
              textTransform: 'uppercase',
              letterSpacing: '0.4px',
              maxWidth: '126px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {activeSlice ? activeSlice.label : centerLabel}
          </span>
          <span
            style={{
              fontSize: 'clamp(13px, 4vw, 16.5px)',
              fontWeight: 800,
              color: '#0F172A',
              marginTop: '3px',
              letterSpacing: '-0.4px',
              fontVariantNumeric: 'tabular-nums',
              maxWidth: '126px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {maskMoney(activeSlice ? activeSlice.amount : totalAmount, isBalanceVisible)}
          </span>
          {activeSlice && (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#64748B',
                marginTop: '2px'
              }}
            >
              {activeSlice.percentage}% · {activeSlice.count} tx
            </span>
          )}
        </div>
      </div>

      {/* Optional Legend (Disabled by default when ranked breakdown sits beside it) */}
      {showLegend && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            justifyContent: 'center',
            marginTop: '14px',
            maxWidth: '340px'
          }}
        >
          {slices.slice(0, 6).map((slice, idx) => (
            <button
              key={slice.label || idx}
              type="button"
              onClick={() => onSliceClick && onSliceClick(slice)}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11px',
                background: hoveredIdx === idx ? '#EFF6FF' : '#F8FAFC',
                padding: '4px 10px',
                borderRadius: '99px',
                border: `1px solid ${hoveredIdx === idx ? '#93C5FD' : '#E2E8F0'}`,
                cursor: onSliceClick ? 'pointer' : 'default',
                fontFamily: 'inherit',
                transition: 'all 0.14s ease'
              }}
            >
              <span
                style={{
                  width: '7px',
                  height: '7px',
                  borderRadius: '50%',
                  backgroundColor: slice.color || '#1665D8',
                  flexShrink: 0
                }}
              />
              <span style={{ color: '#475569', fontWeight: 600 }}>{slice.label}</span>
              <span style={{ color: '#0F172A', fontWeight: 800 }}>{slice.percentage}%</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
