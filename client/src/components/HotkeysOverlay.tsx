import React, { useEffect, useId } from 'react';
import { Keyboard, X } from 'lucide-react';
import { HOTKEY_GROUPS } from '../../../shared/controls';
import { useGameStore } from '../store/useGameStore';

function renderKeycaps(keysText: string) {
  const parts = keysText.split(/\s*\/\s*/).filter(Boolean);
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1 shrink-0">
      {parts.map((part, idx) => (
        <React.Fragment key={`${part}_${idx}`}>
          {idx > 0 && <span className="text-2xs text-ink-3">/</span>}
          <span className="sys-keycap tabular-nums">{part}</span>
        </React.Fragment>
      ))}
    </span>
  );
}

export const HotkeysOverlay: React.FC = () => {
  const titleId = useId();
  const show = useGameStore((s) => s.showHotkeysModal);
  const toggleHotkeysModal = useGameStore((s) => s.toggleHotkeysModal);

  useEffect(() => {
    if (!show) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        toggleHotkeysModal();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [show, toggleHotkeysModal]);

  if (!show) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm"
      onClick={toggleHotkeysModal}
    >
      <div
        className="sys-panel sys-unfold grimoire-frame relative flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-gold/40"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-panel px-5 py-4 sm:px-6">
          <div>
            <div className="text-xs font-medium text-ink-3">
              Bảng tra cứu điều khiển
            </div>
            <h2
              id={titleId}
              className="font-fantasy mt-0.5 flex items-center gap-2 text-xl font-semibold text-ink"
            >
              <Keyboard className="h-4 w-4 stroke-2 text-gold-ink" />
              <span>Phím tắt hệ thống</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={toggleHotkeysModal}
            title="Đóng bảng phím tắt [Esc]"
            aria-label="Đóng bảng phím tắt"
            className="lg-btn-ghost inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 cursor-pointer"
          >
            <X className="h-4 w-4 stroke-2" />
          </button>
        </div>

        <div className="grimoire-divider h-px w-full shrink-0 bg-gold-wash" />

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 md:grid-cols-3 text-xs">
          {HOTKEY_GROUPS.map((grp) => (
            <div key={grp.id} className="lg-card rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2 border-b border-line pb-2 text-xs font-medium text-ink">
                <span
                  className="h-1.5 w-1.5 shrink-0 rotate-45"
                  style={{ backgroundColor: grp.color }}
                />
                <span>{grp.title}</span>
              </div>
              <div className="space-y-2.5">
                {grp.items.map((it) => (
                  <div key={it.keys} className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-ink leading-snug">{it.label}</span>
                      {renderKeycaps(it.keys)}
                    </div>
                    <p className="text-2xs leading-snug text-ink-3">{it.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-well px-5 py-2.5 text-2xs text-ink-3">
          <div className="flex items-center gap-2">
            <span>Xem mô tả đầy đủ trong bảng:</span>
            <span className="sys-keycap">Giữ Shift</span>
            <span>hoặc</span>
            <span className="sys-keycap">Nhấn nhanh Shift</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span>Đóng bảng:</span>
            <span className="sys-keycap">Esc</span>
          </div>
        </div>
      </div>
    </div>
  );
};
