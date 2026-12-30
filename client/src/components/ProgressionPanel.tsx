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
      <div className="rounded-[12px] border border-[rgba(212,168,83,0.24)] bg-[#141310] p-4 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-[#f4f2ee]">
            Lộ trình khai mở Vạn Giới
          </span>
          <span className="font-mono-num text-[#d4a853] font-semibold">
            {unlockedCount}/{PROGRESSION_MILESTONES.length} tính năng ({totalPct}%)
          </span>
        </div>
        <div className="h-2 w-full rounded bg-[#0c0c0f] overflow-hidden border border-[rgba(244,242,238,0.08)]">
          <div
            className="h-full bg-[#d4a853] transition-all"
            style={{ width: `${totalPct}%` }}
          />
        </div>
        <div className="text-[11px] text-[#9c968c]">
          Mỗi tính năng có thể mở theo 2 cách: hoàn thành <b className="text-[#f4f2ee]">Nhiệm vụ Chương</b> hoặc gặp <b className="text-[#d4a853]">Cơ duyên kỳ ngộ</b> khi nhấn Dò tìm (1d100).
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
          <span>Lộ trình 6 Chương</span>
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
        <div className="space-y-2.5">
          {PROGRESSION_MILESTONES.map((m) => {
            const st = getMilestoneStatus(char, m.id, isAdminBypass);
            return (
              <div
                key={m.id}
                className={`rounded-[12px] border p-4 text-xs transition-colors space-y-2.5 ${
                  st.ready
                    ? 'border-[#d4a853]/65 bg-[#201d15]'
                    : st.unlocked || st.claimed
                      ? 'border-[#3ea875]/35 bg-[#121916]'
                      : 'border-[rgba(244,242,238,0.08)] bg-[#121214]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#9c968c]">
                      <span className="font-medium text-[#d4a853]">Chương {m.chapter}</span>
                      <span>· Mở khóa: <b className="text-[#f4f2ee]">{m.featureLabel}</b></span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#f4f2ee]">{m.title}</h3>
                  </div>

                  {st.claimed ? (
                    <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#3ea875]/40 bg-[#122019] px-2 py-1 text-[11px] font-medium text-[#3ea875]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Đã nhận</span>
                    </span>
                  ) : st.unlockedViaFate ? (
                    <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#d4a853]/45 bg-[#241e12] px-2 py-1 text-[11px] font-medium text-[#f0cb78]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Mở qua Cơ duyên</span>
                    </span>
                  ) : st.ready ? (
                    <button
                      onClick={() => store.claimProgressionMilestone(m.id)}
                      className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#d4a853] px-3.5 py-1.5 text-xs font-semibold text-[#12100e] cursor-pointer hover:brightness-105"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Nhận thưởng & Mở khóa</span>
                    </button>
                  ) : st.unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#3ea875]/40 bg-[#122019] px-2 py-1 text-[11px] font-medium text-[#3ea875]">
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Đã mở</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#19191d] px-2 py-1 font-mono-num text-[11px] text-[#9c968c]">
                      <Lock className="h-3 w-3" />
                      <span>{st.current}/{st.target}</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#b5b0a6]">Điều kiện: {m.requirementLabel}</span>
                    <span className="font-mono-num text-[#7c776e]">{st.percent}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-[#0c0c0f] overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${st.percent}%`,
                        backgroundColor: st.claimed || st.unlocked ? '#3ea875' : '#d4a853',
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
                  <span className="rounded-[5px] bg-[#1a1a1e] px-2 py-0.5 text-[#d4a853]">+{m.rewardGold} LT</span>
                  <span className="rounded-[5px] bg-[#1a1a1e] px-2 py-0.5 text-[#7dd3fc]">+{m.rewardExp} EXP</span>
                  {m.rewardItems.map((it) => (
                    <span key={it.templateId} className="rounded-[5px] bg-[#1a1a1e] px-2 py-0.5 font-sans text-[#d6cfc3]">
                      +{it.count} {it.label}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {PROGRESSION_MILESTONES.map((m) => {
            const found = Boolean(char.progression?.discoveredFateIds?.includes(m.fateId));
            return (
              <div
                key={m.fateId}
                className={`rounded-[12px] border p-4 text-xs space-y-2 ${
                  found
                    ? 'border-[#d4a853]/50 bg-[#1e1a12]'
                    : 'border-[rgba(244,242,238,0.08)] bg-[#121214]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-semibold ${found ? 'text-[#f0cb78]' : 'text-[#9c968c]'}`}>
                    {found ? m.fateTitle : 'Cơ duyên chưa khám phá'}
                  </span>
                  <span className="rounded-[5px] bg-[#1b1b1f] px-1.5 py-0.5 text-[10px] text-[#b5b0a6]">
                    {m.featureLabel}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#b5b0a6]">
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
