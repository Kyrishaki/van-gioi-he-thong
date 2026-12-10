import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface SystemTooltipBullet {
  label: string;
  value: string;
  color?: string;
}

export interface SystemTooltipData {
  title: string;
  subtitle?: string;
  badge?: string;
  badgeColor?: string;
  accentColor?: string;
  category?: string;
  description: string;
  bullets?: SystemTooltipBullet[];
  lore?: string;
  hint?: string;
}

interface TooltipSnapshot {
  data: SystemTooltipData | null;
  x: number;
  y: number;
  sourceId: string;
}

let currentSnapshot: TooltipSnapshot = {
  data: null,
  x: 0,
  y: 0,
  sourceId: '',
};

const listeners = new Set<() => void>();

function notify() {
  for (const l of listeners) l();
}

export function showSystemTooltip(
  data: SystemTooltipData,
  clientX: number,
  clientY: number,
  sourceId = 'ui'
) {
  currentSnapshot = { data, x: clientX, y: clientY, sourceId };
  notify();
}

export function moveSystemTooltip(clientX: number, clientY: number) {
  if (!currentSnapshot.data) return;
  currentSnapshot = { ...currentSnapshot, x: clientX, y: clientY };
  notify();
}

export function hideSystemTooltip(sourceId?: string) {
  if (!currentSnapshot.data) return;
  if (sourceId && currentSnapshot.sourceId !== sourceId) return;
  currentSnapshot = { data: null, x: 0, y: 0, sourceId: '' };
  notify();
}

export function sysTipHandlers(data?: SystemTooltipData | null, sourceId = 'ui') {
  if (!data) return {};
  return {
    onMouseEnter: (e: React.MouseEvent) => showSystemTooltip(data, e.clientX, e.clientY, sourceId),
    onMouseMove: (e: React.MouseEvent) => moveSystemTooltip(e.clientX, e.clientY),
    onMouseLeave: () => hideSystemTooltip(sourceId),
  };
}

interface SysTipProps {
  data?: SystemTooltipData | null;
  sourceId?: string;
  className?: string;
  as?: 'div' | 'span';
  children: React.ReactNode;
}

export const SysTip: React.FC<SysTipProps> = ({
  data,
  sourceId = 'ui',
  className = '',
  as = 'div',
  children,
}) => {
  const uniqueRef = useRef(`${sourceId}_${Math.random().toString(36).slice(2, 7)}`);

  useEffect(() => {
    const id = uniqueRef.current;
    return () => hideSystemTooltip(id);
  }, []);

  if (!data) {
    return as === 'span' ? (
      <span className={className}>{children}</span>
    ) : (
      <div className={className}>{children}</div>
    );
  }

  const handlers = {
    onMouseEnter: (e: React.MouseEvent) => showSystemTooltip(data, e.clientX, e.clientY, uniqueRef.current),
    onMouseMove: (e: React.MouseEvent) => moveSystemTooltip(e.clientX, e.clientY),
    onMouseLeave: () => hideSystemTooltip(uniqueRef.current),
  };

  if (as === 'span') {
    return (
      <span className={className} {...handlers}>
        {children}
      </span>
    );
  }

  return (
    <div className={className} {...handlers}>
      {children}
    </div>
  );
};

export const SystemTooltipOverlay: React.FC = () => {
  const [snap, setSnap] = useState<TooltipSnapshot>(currentSnapshot);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: -9999, top: -9999 });

  useEffect(() => {
    const onSub = () => setSnap(currentSnapshot);
    listeners.add(onSub);
    const onHide = () => hideSystemTooltip();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hideSystemTooltip();
    };
    window.addEventListener('blur', onHide);
    window.addEventListener('mousedown', onHide);
    window.addEventListener('keydown', onKey);
    return () => {
      listeners.delete(onSub);
      window.removeEventListener('blur', onHide);
      window.removeEventListener('mousedown', onHide);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useLayoutEffect(() => {
    if (!snap.data || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const pad = 12;
    const offset = 16;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = snap.x + offset;
    let top = snap.y + offset;

    if (left + rect.width > vw - pad) {
      left = Math.max(pad, snap.x - rect.width - offset);
    }
    if (top + rect.height > vh - pad) {
      top = Math.max(pad, snap.y - rect.height - offset);
    }
    if (left < pad) left = pad;
    if (top < pad) top = pad;

    setPos({ left, top });
  }, [snap]);

  if (!snap.data) return null;
  const d = snap.data;
  const accent = d.accentColor ?? '#d4a853';

  return (
    <div
      ref={boxRef}
      role="tooltip"
      className="fixed z-[9999] pointer-events-none w-[min(365px,calc(100vw-24px))] rounded-[12px] border bg-[#1c1a18] p-4 shadow-[0_14px_34px_-10px_rgba(0,0,0,0.75)]"
      style={{
        left: pos.left,
        top: pos.top,
        borderColor: 'rgba(239, 233, 222, 0.14)',
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-[rgba(239,233,222,0.08)] pb-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8a847a]">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
          <span>{d.category ? d.category : 'Thông tin hệ thống'}</span>
        </span>
        {d.badge && (
          <span
            className="font-mono-num shrink-0 rounded-[4px] border px-2 py-0.5 text-[11px] font-medium"
            style={{
              color: d.badgeColor ?? accent,
              borderColor: `${d.badgeColor ?? accent}55`,
              backgroundColor: `${d.badgeColor ?? accent}14`,
            }}
          >
            {d.badge}
          </span>
        )}
      </div>

      <div className="font-display text-sm font-medium leading-snug text-[#efe9de]">
        {d.title}
      </div>
      {d.subtitle && (
        <div className="mt-0.5 text-xs font-medium leading-snug" style={{ color: accent }}>
          {d.subtitle}
        </div>
      )}

      <p className="mt-2 text-xs leading-relaxed text-[#aaa398] whitespace-pre-line">{d.description}</p>

      {d.bullets && d.bullets.length > 0 && (
        <div className="mt-2.5 grid gap-1.5 border-t border-[rgba(239,233,222,0.08)] pt-2.5">
          {d.bullets.map((b, idx) => (
            <div key={idx} className="flex items-start justify-between gap-2 text-xs">
              <span className="text-[#8a847a] shrink-0">{b.label}</span>
              <span
                className="font-mono-num text-right font-medium leading-snug"
                style={{ color: b.color ?? '#efe9de' }}
              >
                {b.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {d.lore && (
        <div className="mt-2.5 rounded-[8px] border border-[rgba(239,233,222,0.08)] bg-[#161513] px-3 py-2 text-xs leading-relaxed text-[#aaa398]">
          {d.lore}
        </div>
      )}

      {d.hint && (
        <div className="mt-2 border-t border-[rgba(239,233,222,0.08)] pt-2 text-[11px] font-medium text-[#d4a853]">
          {d.hint}
        </div>
      )}
    </div>
  );
};
