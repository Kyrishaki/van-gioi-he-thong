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
  // Shared data still carries emoji icons; the tooltip shows words only
  const clean = JSON.parse(JSON.stringify(data).replace(/\p{Extended_Pictographic}\uFE0F?\u200D?\s*/gu, '')) as SystemTooltipData;
  currentSnapshot = { data: clean, x: clientX, y: clientY, sourceId };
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
  const [pos, setPos] = useState<{ left: number; top: number; ready: boolean }>({
    left: 12,
    top: 12,
    ready: false,
  });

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
    window.addEventListener('resize', onHide);
    return () => {
      listeners.delete(onSub);
      window.removeEventListener('blur', onHide);
      window.removeEventListener('mousedown', onHide);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onHide);
    };
  }, []);

  useLayoutEffect(() => {
    if (!snap.data || !boxRef.current) {
      setPos((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const rect = boxRef.current.getBoundingClientRect();
    const pad = 12;
    const offset = 16;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;

    let left = snap.x + offset;
    let top = snap.y + offset;

    if (left + rect.width > vw - pad) {
      left = snap.x - rect.width - offset;
    }
    if (top + rect.height > vh - pad) {
      top = snap.y - rect.height - offset;
    }

    const maxLeft = Math.max(pad, vw - rect.width - pad);
    const maxTop = Math.max(pad, vh - rect.height - pad);
    left = Math.min(Math.max(pad, left), maxLeft);
    top = Math.min(Math.max(pad, top), maxTop);

    setPos({ left, top, ready: true });
  }, [snap]);

  if (!snap.data) return null;
  const d = snap.data;
  const accent = d.accentColor ?? '#e3b04b';

  return (
    <div
      ref={boxRef}
      role="tooltip"
      className="fixed z-[9999] pointer-events-none w-[min(360px,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-hidden rounded-[6px] border bg-[#2b1511]/98 p-4 shadow-[0_16px_38px_-10px_rgba(0,0,0,0.82)] transition-opacity duration-75"
      style={{
        left: pos.left,
        top: pos.top,
        opacity: pos.ready ? 1 : 0,
        borderColor: 'rgba(227,176,75, 0.24)',
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2 border-b border-[rgba(244,234,214,0.08)] pb-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[#bda68a]">
          <span className="h-1.5 w-1.5 shrink-0 rotate-45" style={{ backgroundColor: accent }} />
          <span className="truncate">{d.category ? d.category : 'Thông tin hệ thống'}</span>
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

      <div className="font-fantasy text-base font-semibold leading-snug text-[#f4ead6]">
        {d.title}
      </div>
      {d.subtitle && (
        <div className="mt-0.5 text-xs font-medium leading-snug" style={{ color: accent }}>
          {d.subtitle}
        </div>
      )}

      <p className="mt-2 text-xs leading-relaxed text-[#cdb99c] whitespace-pre-line">{d.description}</p>

      {d.bullets && d.bullets.length > 0 && (
        <div className="mt-2.5 grid gap-1.5 border-t border-[rgba(244,234,214,0.08)] pt-2.5">
          {d.bullets.map((b, idx) => (
            <div key={idx} className="flex items-start justify-between gap-2 text-xs">
              <span className="text-[#bda68a] shrink-0">{b.label}</span>
              <span
                className="font-mono-num text-right font-medium leading-snug break-words"
                style={{ color: b.color ?? '#f4ead6' }}
              >
                {b.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {d.lore && (
        <div className="mt-2.5 rounded-[4px] border border-[rgba(244,234,214,0.08)] bg-[#24110e] px-3 py-2 text-xs leading-relaxed text-[#bda68a]">
          {d.lore}
        </div>
      )}

      {d.hint && (
        <div className="mt-2 border-t border-[rgba(244,234,214,0.08)] pt-2 text-[11px] font-medium text-[#e3b04b]">
          {d.hint}
        </div>
      )}
    </div>
  );
};
