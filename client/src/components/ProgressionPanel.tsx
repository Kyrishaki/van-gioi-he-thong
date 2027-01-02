import React, { useState } from 'react';
import { CheckCircle2, Compass, Lock, Sparkles, Unlock } from 'lucide-react';
import {
  getMilestoneStatus,
  PROGRESSION_MILESTONES,
} from '../../../shared/milestones';
import { useGameStore } from '../store/useGameStore';
import { ModalShell } from './ModalShell';

type ProgTab = 'chapters' | 'fates';

export const ProgressionPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const store = useGameStore();
  const [tab, setTab] = useState<ProgTab>('chapters');

  if (!char) return null;

  const isAdminBypass = Boolean(store.adminBypassGates && store.authUser?.role === 'admin');
  const unlockedCount = PROGRESSION_MILESTONES.filter(
    (m) => getMilestoneStatus(char, m.id, isAdminBypass).unlocked
  ).length;
  const discoveredFatesCount = PROGRESSION_MILESTONES.filter((m) =>
    Boolean(char.progression?.discoveredFateIds?.includes(m.fateId))
  ).length;
  const totalPct = Math.round((unlockedCount / PROGRESSION_MILESTONES.length) * 100);

  return (
    <ModalShell
      title="Tiến trình"
      subtitle={`Đã mở khóa ${unlockedCount}/${PROGRESSION_MILESTONES.length} tính năng · ${discoveredFatesCount}/${PROGRESSION_MILESTONES.length} Cơ duyên kỳ ngộ`}
      accent="#e3b04b"
    >
      {/* Overall Progress Summary */}
      <div className="rounded-[6px] border border-[rgba(227,176,75,0.24)] bg-[#24110e] px-3.5 py-2.5 space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-[#f4ead6]">
            Lộ trình khai mở Vạn Giới
            <span className="ml-2 font-normal text-[11px] text-[#bda68a]">
              · Mở qua Nhiệm vụ Chương hoặc Cơ duyên khi Dò tìm
            </span>
          </span>
          <span className="font-mono-num text-[#e3b04b] font-semibold">
            {unlockedCount}/{PROGRESSION_MILESTONES.length} ({totalPct}%)
          </span>
        </div>
        <div className="h-1.5 w-full rounded bg-[#1b0d0a] overflow-hidden border border-[rgba(244,234,214,0.08)]">
          <div
            className="h-full bg-[#e3b04b] transition-all"
            style={{ width: `${totalPct}%` }}
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-[4px] bg-[#1b0d0a] p-1 border border-[rgba(244,234,214,0.07)] gap-1">
        <button
          onClick={() => setTab('chapters')}
          className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'chapters' ? 'bg-[#4b2b22] text-[#f4ead6]' : 'text-[#bda68a] hover:text-[#f4ead6]'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Lộ trình 6 Chương ({PROGRESSION_MILESTONES.length} mốc)</span>
        </button>
        <button
          onClick={() => setTab('fates')}
          className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'fates' ? 'bg-[#4b2b22] text-[#e3b04b]' : 'text-[#bda68a] hover:text-[#f4ead6]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Cơ duyên kỳ ngộ ({discoveredFatesCount}/{PROGRESSION_MILESTONES.length})</span>
        </button>
      </div>

      {tab === 'chapters' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {PROGRESSION_MILESTONES.map((m) => {
            const st = getMilestoneStatus(char, m.id, isAdminBypass);
            return (
              <div
                key={m.id}
                className={`rounded-[6px] border p-2.5 text-xs transition-colors space-y-1.5 ${
                  st.ready
                    ? 'border-[#e3b04b]/65 bg-[#311914]'
                    : st.unlocked || st.claimed
                      ? 'border-[#62b894]/35 bg-[#1f3329]'
                      : 'border-[rgba(244,234,214,0.08)] bg-[#24110e]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#bda68a]">
                      <span className="font-medium text-[#e3b04b]">C{m.chapter}</span>
                      <span>· <b className="text-[#f4ead6]">{m.featureLabel}</b></span>
                    </div>
                    <h3 className="text-xs font-semibold text-[#f4ead6] leading-snug">{m.title}</h3>
                  </div>

                  {st.claimed ? (
                    <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#62b894]/40 bg-[#1f3329] px-1.5 py-0.5 text-[11px] font-medium text-[#8fd6b4] shrink-0">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Đã nhận</span>
                    </span>
                  ) : st.unlockedViaFate ? (
                    <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#e3b04b]/45 bg-[#311914] px-1.5 py-0.5 text-[11px] font-medium text-[#f0cb78] shrink-0">
                      <Sparkles className="h-3 w-3" />
                      <span>Cơ duyên</span>
                    </span>
                  ) : st.ready ? (
                    <button
                      onClick={() => store.claimProgressionMilestone(m.id)}
                      className="inline-flex items-center gap-1 rounded-[6px] bg-[#e3b04b] px-2.5 py-1 text-[11px] font-semibold text-[#24110e] cursor-pointer hover:brightness-105 shrink-0"
                    >
                      <Unlock className="h-3 w-3" />
                      <span>Nhận & Mở</span>
                    </button>
                  ) : st.unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#62b894]/40 bg-[#1f3329] px-1.5 py-0.5 text-[11px] font-medium text-[#8fd6b4] shrink-0">
                      <Unlock className="h-3 w-3" />
                      <span>Đã mở</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-[5px] border border-[rgba(244,234,214,0.1)] bg-[#311914] px-1.5 py-0.5 font-mono-num text-[11px] text-[#bda68a] shrink-0">
                      <Lock className="h-2.5 w-2.5" />
                      <span>{st.current}/{st.target}</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#cdb99c] truncate">{m.requirementLabel}</span>
                    <span className="font-mono-num text-[#bda68a] shrink-0">{st.percent}%</span>
                  </div>
                  <div className="h-1 w-full rounded bg-[#1b0d0a] overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${st.percent}%`,
                        backgroundColor: st.claimed || st.unlocked ? '#62b894' : '#e3b04b',
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1 text-[11px] font-mono-num">
                  <span className="rounded bg-[#311914] px-1.5 py-0.5 text-[#e3b04b]">+{m.rewardGold} LT</span>
                  <span className="rounded bg-[#311914] px-1.5 py-0.5 text-[#a9cbe2]">+{m.rewardExp} EXP</span>
                  {m.rewardItems.map((it) => (
                    <span key={it.templateId} className="rounded bg-[#311914] px-1.5 py-0.5 font-sans text-[#e3d3ba]">
                      +{it.count} {it.label}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PROGRESSION_MILESTONES.map((m) => {
            const found = Boolean(char.progression?.discoveredFateIds?.includes(m.fateId));
            return (
              <div
                key={m.fateId}
                className={`rounded-[6px] border p-3 text-xs space-y-1.5 ${
                  found
                    ? 'border-[#e3b04b]/50 bg-[#2b1511]'
                    : 'border-[rgba(244,234,214,0.08)] bg-[#24110e]'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className={`font-semibold leading-snug ${found ? 'text-[#f0cb78]' : 'text-[#bda68a]'}`}>
                    {found ? m.fateTitle : 'Chưa khám phá'}
                  </span>
                  <span className="rounded bg-[#311914] px-1.5 py-0.5 text-[11px] text-[#cdb99c] shrink-0">
                    {m.featureLabel.split(' ')[0]}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-[#cdb99c]">
                  {found ? m.fateStory : m.fateHint}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
};
