import React, { useEffect, useState } from 'react';
import type { RngRollRecord } from '../../../shared/numericCombat';

interface Props {
  roll: RngRollRecord;
  rollKey?: string | number;
}

export const DiceRollSpinner: React.FC<Props> = ({ roll, rollKey }) => {
  const hasTarget = typeof roll.target === 'number' && roll.formula.includes('1d100');
  const clampedTarget = hasTarget ? Math.max(0, Math.min(100, roll.target!)) : 0;
  const finalVal = roll.rolled;
  const key = `${rollKey ?? ''}_${roll.label}_${finalVal}_${roll.target ?? ''}`;

  const [displayVal, setDisplayVal] = useState<number>(finalVal);
  const [spinning, setSpinning] = useState<boolean>(false);

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !hasTarget) {
      setDisplayVal(finalVal);
      setSpinning(false);
      return;
    }

    let raf = 0;
    const start = performance.now();
    const duration = 340;
    setSpinning(true);

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      if (t < 1) {
        const fake = ((Math.floor(now / 28) * 37 + finalVal * 13) % 100) + 1;
        setDisplayVal(fake);
        raf = requestAnimationFrame(tick);
      } else {
        setDisplayVal(finalVal);
        setSpinning(false);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, finalVal, hasTarget]);

  const toneColor = spinning
    ? '#d4a853'
    : roll.success === true
      ? '#3ea875'
      : roll.success === false
        ? '#dc4c4c'
        : '#d4a853';

  const markerPos = hasTarget ? Math.max(0, Math.min(100, displayVal)) : 0;

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="text-[#b5b0a6] truncate">{roll.label}</span>
        <span className="inline-flex items-center gap-1.5 font-mono-num font-semibold" style={{ color: toneColor }}>
          <span
            className={`inline-flex min-w-[34px] justify-center rounded-[5px] border px-1.5 py-0.5 text-[11px] bg-[#0f0f11] ${
              spinning ? 'border-[#d4a853]/70' : roll.success === true ? 'border-[#3ea875]/60' : roll.success === false ? 'border-[#dc4c4c]/60' : 'border-[#d4a853]/50'
            }`}
          >
            {displayVal}
          </span>
          {hasTarget && <span className="text-[#9c968c] font-normal">≤ {roll.target}%</span>}
          {!spinning && roll.success === true && <span>· Đạt</span>}
          {!spinning && roll.success === false && <span>· Trượt</span>}
        </span>
      </div>
      {hasTarget && (
        <div className="relative h-2 w-full rounded-[4px] bg-[#0f0f11] border border-[rgba(244,242,238,0.08)]">
          <div
            className="absolute inset-y-0 left-0 rounded-l-[3px] bg-[rgba(212,168,83,0.2)]"
            style={{ width: `${clampedTarget}%` }}
          />
          <div
            className="absolute -top-0.5 -bottom-0.5 w-px bg-[#d4a853]"
            style={{ left: `${clampedTarget}%` }}
          />
          <div
            className="absolute -top-0.5 h-3 w-2 -translate-x-1/2 rounded-[2px] transition-[left] duration-75"
            style={{ left: `${markerPos}%`, backgroundColor: toneColor }}
          />
        </div>
      )}
    </div>
  );
};
