import React from 'react';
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
  { id: 'rift', label: 'Thế giới', hotkey: 'B', group: 'core', icon: <Compass className="h-4 w-4 stroke-[1.5]" /> },

  { id: 'pets', label: 'Linh thú', hotkey: 'P', group: 'life', icon: <PawPrint className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'farm', label: 'Linh điền', hotkey: 'G', group: 'life', icon: <Sprout className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'fishing', label: 'Câu cá', hotkey: 'N', group: 'life', icon: <Fish className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'craft', label: 'Chế tạo', hotkey: 'K', group: 'life', icon: <Hammer className="h-4 w-4 stroke-[1.5]" /> },

  { id: 'pvp', label: 'PvP', hotkey: 'V', group: 'social', icon: <Swords className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'faction', label: 'Bang & Thành', hotkey: 'U', group: 'social', icon: <Building2 className="h-4 w-4 stroke-[1.5]" /> },
  { id: 'leaderboard', label: 'Bảng XH', hotkey: 'L', group: 'social', icon: <Trophy className="h-4 w-4 stroke-[1.5]" /> },
];

export const ModalShell: React.FC<Props> = ({ title, subtitle, accent = '#d4a853', children }) => {
  const authUser = useGameStore((s) => s.authUser);
  const adminGodMode = useGameStore((s) => s.adminGodMode);
  const nearbyInteraction = useGameStore((s) => s.nearbyInteraction);
  const char = useGameStore((s) => s.character);
  const openSkillTreeShortcut = useGameStore((s) => s.openSkillTreeShortcut);
  const toggleHotkeysModal = useGameStore((s) => s.toggleHotkeysModal);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const showFull = useShowFullDetails();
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm"
      onClick={() => setActiveModal(null)}
    >
      <div
        className="sys-panel sys-unfold relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[16px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative z-10 flex items-center justify-between border-b border-[rgba(239,233,222,0.08)] bg-[#1c1a18] px-6 py-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#8a847a]">
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: accent }}
              />
              <span>Ký chủ {char?.name ?? 'Vô Danh'}</span>
            </div>
            <h2 className="font-display mt-0.5 text-xl font-medium tracking-tight text-[#efe9de]">
              {title}
            </h2>
            {showFull && subtitle ? (
              <p className="mt-0.5 text-xs text-[#aaa398]">{subtitle}</p>
            ) : (
              <p className="mt-0.5 text-xs text-[#8a847a]">
                Rê chuột lên từng mục để xem chi tiết
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openSkillTreeShortcut}
              title="Mở nhanh Cây Kỹ Năng [O]"
              className="lg-btn-ghost hidden sm:inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-medium text-[#aaa398] cursor-pointer"
            >
              <GitBranch className="h-3.5 w-3.5 stroke-[1.5] text-[#8a847a]" />
              <span>Cây kỹ năng</span>
              <span className="sys-keycap">O</span>
            </button>
            <button
              type="button"
              onClick={toggleHotkeysModal}
              title="Xem phím tắt [F1]"
              className="lg-btn-ghost rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#aaa398] cursor-pointer"
            >
              <span className="sys-keycap">F1</span>
            </button>
            <button
              onClick={() => setActiveModal(null)}
              className="lg-btn-ghost rounded-[8px] p-1.5 text-[#aaa398] hover:text-[#efe9de] cursor-pointer"
            >
              <X className="h-4 w-4 stroke-[1.5]" />
            </button>
          </div>
        </div>

        {/* Grouped Navigation Strip */}
        <div className="relative z-10 flex items-center gap-1 overflow-x-auto border-b border-[rgba(239,233,222,0.08)] bg-[#12110f] px-4 py-2">
          {visibleTabs.map((t, idx) => {
            const active = activeModal === t.id;
            const prevGroup = idx > 0 ? visibleTabs[idx - 1].group : t.group;
            return (
              <React.Fragment key={t.id}>
                {idx > 0 && t.group !== prevGroup && (
                  <div className="mx-1.5 h-4 w-px shrink-0 bg-[rgba(239,233,222,0.12)]" />
                )}
                <button
                  onClick={() => setActiveModal(t.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[rgba(239,233,222,0.14)] bg-[#262421] text-[#efe9de] shadow-[inset_0_1px_0_rgba(239,233,222,0.12)]'
                      : 'border-transparent bg-transparent text-[#8a847a] hover:bg-[#1c1a18] hover:text-[#efe9de]'
                  }`}
                >
                  <span className={active ? 'text-[#d4a853]' : 'text-[#8a847a]'}>{t.icon}</span>
                  <span>{t.label}</span>
                  <span className="sys-keycap">{t.hotkey}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="relative z-10 flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
};
