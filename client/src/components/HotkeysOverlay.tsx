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
          {idx > 0 && <span className="text-[10px] text-[#8a847a]">/</span>}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={toggleHotkeysModal}
    >
      <div
        className="sys-panel sys-unfold grimoire-frame relative flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[16px] border border-[rgba(212,168,83,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#1b1815] px-5 py-4 sm:px-6">
          <div>
            <div className="text-xs font-medium text-[#9c958a]">
              Bảng tra cứu điều khiển
            </div>
            <h2
              id={titleId}
              className="font-fantasy mt-0.5 flex items-center gap-2 text-xl font-semibold text-[#efe9de]"
            >
              <Keyboard className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
              <span>Phím tắt hệ thống</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={toggleHotkeysModal}
            title="Đóng bảng phím tắt [Esc]"
            aria-label="Đóng bảng phím tắt"
            className="lg-btn-ghost inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[#c4bdb2] hover:text-[#efe9de] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853]/60 cursor-pointer"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="grimoire-divider h-px w-full shrink-0 bg-[rgba(212,168,83,0.2)]" />

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 md:grid-cols-3 text-xs">
          {HOTKEY_GROUPS.map((grp) => (
            <div key={grp.id} className="lg-card rounded-[12px] p-4 space-y-3">
              <div className="flex items-center gap-2 border-b border-[rgba(239,233,222,0.08)] pb-2 text-xs font-medium text-[#efe9de]">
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
                      <span className="font-medium text-[#efe9de] leading-snug">{it.label}</span>
                      {renderKeycaps(it.keys)}
                    </div>
                    <p className="text-[11px] leading-snug text-[#9c958a]">{it.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(239,233,222,0.08)] bg-[#12100e] px-5 py-2.5 text-[11px] text-[#9c958a]">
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
