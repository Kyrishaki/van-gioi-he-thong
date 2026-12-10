import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { HOTKEY_GROUPS } from '../../../shared/controls';
import { useGameStore } from '../store/useGameStore';

export const HotkeysOverlay: React.FC = () => {
  const show = useGameStore((s) => s.showHotkeysModal);
  const toggleHotkeysModal = useGameStore((s) => s.toggleHotkeysModal);

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={toggleHotkeysModal}
    >
      <div
        className="sys-panel sys-unfold relative max-h-[88vh] w-full max-w-4xl overflow-hidden rounded-[16px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[rgba(239,233,222,0.08)] bg-[#1c1a18] px-6 py-4">
          <div>
            <div className="text-xs font-medium text-[#8a847a]">
              Bảng tra cứu điều khiển
            </div>
            <h2 className="font-display mt-0.5 text-lg font-medium text-[#efe9de] flex items-center gap-2">
              <Keyboard className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
              <span>Phím tắt hệ thống</span>
            </h2>
          </div>
          <button
            onClick={toggleHotkeysModal}
            className="lg-btn-ghost rounded-[8px] p-1.5 text-[#aaa398] hover:text-[#efe9de] cursor-pointer"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="grid gap-4 overflow-y-auto p-5 md:grid-cols-3 text-xs max-h-[75vh]">
          {HOTKEY_GROUPS.map((grp) => (
            <div key={grp.id} className="lg-card rounded-[12px] p-4 space-y-3">
              <div
                className="border-b border-[rgba(239,233,222,0.08)] pb-2 text-xs font-medium"
                style={{ color: grp.color }}
              >
                {grp.title}
              </div>
              <div className="space-y-2.5">
                {grp.items.map((it) => (
                  <div key={it.keys} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#efe9de]">{it.label}</span>
                      <span className="sys-keycap shrink-0">{it.keys}</span>
                    </div>
                    <p className="text-[11px] leading-snug text-[#8a847a]">{it.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
