import React, { useEffect, useId } from 'react';
import {
  Backpack,
  Building2,
  Compass,
  Fish,
  GitBranch,
  Hammer,
  PawPrint,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Sprout,
  Store,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { useGameStore, useShowFullDetails, type ModalId } from '../store/useGameStore';
import { canAccessModal } from '../../../shared/capabilities';
import { canAccessWorldService, PROXIMITY_GATED_MODALS } from '../../../shared/worldInteraction';
import type { WorldServiceId } from '../../../shared/types';

interface Props {
  title: string;
  subtitle?: string;
  accent?: string;
  children: React.ReactNode;
}

interface TabDef {
  id: Exclude<ModalId, null>;
  label: string;
  hotkey: string;
  group: 'core' | 'life' | 'social' | 'admin';
  icon: React.ReactNode;
}

const SYSTEM_TABS: TabDef[] = [
  { id: 'inventory', label: 'Kho & NV', hotkey: 'I', group: 'core', icon: <Backpack className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'system', label: 'Hệ thống', hotkey: 'H', group: 'core', icon: <Sparkles className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'guild', label: 'Nhiệm vụ', hotkey: 'J', group: 'core', icon: <ScrollText className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'market', label: 'Thương hội', hotkey: 'M', group: 'core', icon: <Store className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'rift', label: 'Bản đồ', hotkey: 'B', group: 'core', icon: <Compass className="h-4 w-4 stroke-[1.5]" /> },

  { id: 'pets', label: 'Linh thú', hotkey: 'P', group: 'life', icon: <PawPrint className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'farm', label: 'Linh điền', hotkey: 'G', group: 'life', icon: <Sprout className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'fishing', label: 'Câu cá', hotkey: 'N', group: 'life', icon: <Fish className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'craft', label: 'Chế tạo', hotkey: 'K', group: 'life', icon: <Hammer className="h-4 w-4 stroke-[1.5]" /> },

  { id: 'pvp', label: 'PvP', hotkey: 'V', group: 'social', icon: <Swords className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'faction', label: 'Bang & Thành', hotkey: 'U', group: 'social', icon: <Building2 className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'leaderboard', label: 'Bảng XH', hotkey: 'L', group: 'social', icon: <Trophy className="h-4 w-4 stroke-[1.5]" /> },
];

export const ModalShell: React.FC<Props> = ({ title, subtitle, accent = '#d4a853', children }) => {
  const titleId = useId();
  const authUser = useGameStore((s) => s.authUser);
  const adminGodMode = useGameStore((s) => s.adminGodMode);
  const nearbyInteraction = useGameStore((s) => s.nearbyInteraction);
  const char = useGameStore((s) => s.character);
  const openSkillTreeShortcut = useGameStore((s) => s.openSkillTreeShortcut);
  const toggleHotkeysModal = useGameStore((s) => s.toggleHotkeysModal);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const showFull = useShowFullDetails();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (useGameStore.getState().showHotkeysModal) return;
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          (activeEl as HTMLElement).isContentEditable)
      ) {
        (activeEl as HTMLElement).blur();
        return;
      }
      setActiveModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActiveModal]);

  const unlockedBaseTabs = char
    ? SYSTEM_TABS.filter((t) => {
        if (!canAccessModal(char, t.id, adminGodMode).allowed) return false;
        if (t.id === activeModal) return true;
        if (PROXIMITY_GATED_MODALS.has(t.id)) {
          return canAccessWorldService(t.id as WorldServiceId, nearbyInteraction, adminGodMode).allowed;
        }
        return true;
      })
    : SYSTEM_TABS;

  const visibleTabs: TabDef[] =
    authUser?.role === 'admin'
      ? [
          ...unlockedBaseTabs,
          { id: 'admin', label: 'Admin', hotkey: 'F9', group: 'admin', icon: <ShieldAlert className="h-4 w-4 stroke-[1.5]" /> },
        ]
      : unlockedBaseTabs;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-sm"
      onClick={() => setActiveModal(null)}
    >
      <div
        className="sys-panel sys-unfold grimoire-frame relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[16px] border border-[rgba(212,168,83,0.22)] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Grimoire Header */}
        <div className="relative z-10 flex items-start sm:items-center justify-between gap-3 bg-[#1b1815] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-[#9c958a]">
              <span
                className="inline-block h-1.5 w-1.5 shrink-0 rotate-45"
                style={{ backgroundColor: accent }}
              />
              <span className="truncate">Ký chủ {char?.name ?? 'Vô Danh'}</span>
            </div>
            <h2
              id={titleId}
              className="font-fantasy mt-0.5 text-xl sm:text-2xl font-semibold tracking-tight text-[#efe9de] leading-snug"
            >
              {title}
            </h2>
            {showFull && subtitle ? (
              <p className="mt-0.5 text-xs text-[#c4bdb2]">{subtitle}</p>
            ) : (
              <p className="mt-0.5 text-xs text-[#9c958a]">
                Rê chuột lên từng mục để xem chi tiết
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openSkillTreeShortcut}
              title="Mở nhanh Cây Kỹ Năng [O]"
              aria-label="Mở nhanh Cây Kỹ Năng"
              className="lg-btn-ghost hidden sm:inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-medium text-[#c4bdb2] hover:text-[#efe9de] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853]/60 cursor-pointer"
            >
              <GitBranch className="h-4 w-4 stroke-[1.5] text-[#9c958a]" />
              <span>Cây kỹ năng</span>
              <span className="sys-keycap">O</span>
            </button>
            <button
              type="button"
              onClick={toggleHotkeysModal}
              title="Xem phím tắt [F1]"
              aria-label="Mở bảng phím tắt"
              className="lg-btn-ghost rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#c4bdb2] hover:text-[#efe9de] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853]/60 cursor-pointer"
            >
              <span className="sys-keycap">F1</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              title="Đóng cửa sổ [Esc]"
              aria-label="Đóng cửa sổ"
              className="lg-btn-ghost inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[#c4bdb2] hover:text-[#efe9de] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853]/60 cursor-pointer"
            >
              <X className="h-4 w-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {/* Grimoire hairline divider (with fallback background when standalone) */}
        <div className="grimoire-divider relative z-10 h-px w-full shrink-0 bg-[rgba(212,168,83,0.2)]" />

        {/* Grouped Navigation Strip — smooth horizontal scroll on small viewports */}
        <div
          role="tablist"
          aria-label="Chuyển mục hệ thống"
          className="relative z-10 flex items-center gap-1 overflow-x-auto scroll-smooth border-b border-[rgba(239,233,222,0.08)] bg-[#12100e] px-3 py-2 sm:px-4"
        >
          {visibleTabs.map((t, idx) => {
            const active = activeModal === t.id;
            const prevGroup = idx > 0 ? visibleTabs[idx - 1].group : t.group;
            return (
              <React.Fragment key={t.id}>
                {idx > 0 && t.group !== prevGroup && (
                  <div className="mx-1.5 h-4 w-px shrink-0 bg-[rgba(239,233,222,0.12)]" />
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${t.label} (Phím ${t.hotkey})`}
                  onClick={() => setActiveModal(t.id)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border px-2.5 sm:px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4a853]/60 cursor-pointer ${
                    active
                      ? 'border-[rgba(212,168,83,0.35)] bg-[#25211c] text-[#efe9de] shadow-[inset_0_1px_0_rgba(239,233,222,0.1)]'
                      : 'border-transparent bg-transparent text-[#9c958a] hover:bg-[#1b1815] hover:text-[#efe9de]'
                  }`}
                >
                  <span className={active ? 'text-[#d4a853]' : 'text-[#9c958a]'}>{t.icon}</span>
                  <span>{t.label}</span>
                  <span className="sys-keycap">{t.hotkey}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
};
