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
      title="Tiến Trình & Cơ Duyên"
      subtitle={`Đã mở khóa ${unlockedCount}/${PROGRESSION_MILESTONES.length} tính năng · ${discoveredFatesCount}/${PROGRESSION_MILESTONES.length} Cơ duyên kỳ ngộ`}
      accent="#d4a853"
    >
      {/* Overall Progress Summary */}
      <div className="rounded-[10px] border border-[rgba(212,168,83,0.24)] bg-[#141310] px-3.5 py-2.5 space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-[#f4f2ee]">
            Lộ trình khai mở Vạn Giới
            <span className="ml-2 font-normal text-[11px] text-[#9c968c]">
              · Mở qua Nhiệm vụ Chương hoặc Cơ duyên khi Dò tìm (1d100)
            </span>
          </span>
          <span className="font-mono-num text-[#d4a853] font-semibold">
            {unlockedCount}/{PROGRESSION_MILESTONES.length} ({totalPct}%)
          </span>
        </div>
        <div className="h-1.5 w-full rounded bg-[#0c0c0f] overflow-hidden border border-[rgba(244,242,238,0.08)]">
          <div
            className="h-full bg-[#d4a853] transition-all"
            style={{ width: `${totalPct}%` }}
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-[8px] bg-[#0f0f11] p-1 border border-[rgba(244,242,238,0.07)] gap-1">
        <button
          onClick={() => setTab('chapters')}
          className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'chapters' ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Lộ trình 6 Chương ({PROGRESSION_MILESTONES.length} mốc)</span>
        </button>
        <button
          onClick={() => setTab('fates')}
          className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'fates' ? 'bg-[#26262b] text-[#d4a853]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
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
                className={`rounded-[10px] border p-2.5 text-xs transition-colors space-y-1.5 ${
                  st.ready
                    ? 'border-[#d4a853]/65 bg-[#201d15]'
                    : st.unlocked || st.claimed
                      ? 'border-[#3ea875]/35 bg-[#121916]'
                      : 'border-[rgba(244,242,238,0.08)] bg-[#121214]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#9c968c]">
                      <span className="font-medium text-[#d4a853]">C{m.chapter}</span>
                      <span>· <b className="text-[#f4f2ee]">{m.featureLabel}</b></span>
                    </div>
                    <h3 className="text-xs font-semibold text-[#f4f2ee] leading-snug">{m.title}</h3>
                  </div>

                  {st.claimed ? (
                    <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#3ea875]/40 bg-[#122019] px-1.5 py-0.5 text-[10px] font-medium text-[#3ea875] shrink-0">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Đã nhận</span>
                    </span>
                  ) : st.unlockedViaFate ? (
                    <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#d4a853]/45 bg-[#241e12] px-1.5 py-0.5 text-[10px] font-medium text-[#f0cb78] shrink-0">
                      <Sparkles className="h-3 w-3" />
                      <span>Cơ duyên</span>
                    </span>
                  ) : st.ready ? (
                    <button
                      onClick={() => store.claimProgressionMilestone(m.id)}
                      className="inline-flex items-center gap-1 rounded-[6px] bg-[#d4a853] px-2.5 py-1 text-[11px] font-semibold text-[#12100e] cursor-pointer hover:brightness-105 shrink-0"
                    >
                      <Unlock className="h-3 w-3" />
                      <span>Nhận & Mở</span>
                    </button>
                  ) : st.unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#3ea875]/40 bg-[#122019] px-1.5 py-0.5 text-[10px] font-medium text-[#3ea875] shrink-0">
                      <Unlock className="h-3 w-3" />
                      <span>Đã mở</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-[5px] border border-[rgba(244,242,238,0.1)] bg-[#19191d] px-1.5 py-0.5 font-mono-num text-[10px] text-[#9c968c] shrink-0">
                      <Lock className="h-2.5 w-2.5" />
                      <span>{st.current}/{st.target}</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="text-[#b5b0a6] truncate">{m.requirementLabel}</span>
                    <span className="font-mono-num text-[#7c776e] shrink-0">{st.percent}%</span>
                  </div>
                  <div className="h-1 w-full rounded bg-[#0c0c0f] overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${st.percent}%`,
                        backgroundColor: st.claimed || st.unlocked ? '#3ea875' : '#d4a853',
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono-num">
                  <span className="rounded bg-[#1a1a1e] px-1.5 py-0.5 text-[#d4a853]">+{m.rewardGold} LT</span>
                  <span className="rounded bg-[#1a1a1e] px-1.5 py-0.5 text-[#7dd3fc]">+{m.rewardExp} EXP</span>
                  {m.rewardItems.map((it) => (
                    <span key={it.templateId} className="rounded bg-[#1a1a1e] px-1.5 py-0.5 font-sans text-[#d6cfc3]">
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
                className={`rounded-[10px] border p-3 text-xs space-y-1.5 ${
                  found
                    ? 'border-[#d4a853]/50 bg-[#1e1a12]'
                    : 'border-[rgba(244,242,238,0.08)] bg-[#121214]'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className={`font-semibold leading-snug ${found ? 'text-[#f0cb78]' : 'text-[#9c968c]'}`}>
                    {found ? m.fateTitle : 'Chưa khám phá'}
                  </span>
                  <span className="rounded bg-[#1b1b1f] px-1.5 py-0.5 text-[10px] text-[#b5b0a6] shrink-0">
                    {m.featureLabel.split(' ')[0]}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-[#b5b0a6]">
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
