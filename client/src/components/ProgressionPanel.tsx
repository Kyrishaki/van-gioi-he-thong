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
      accent="#b57a00"
    >
      {/* Overall Progress Summary */}
      <div className="rounded-md border border-gold/40 bg-well px-3.5 py-2.5 space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium text-ink">
            Lộ trình khai mở Vạn Giới
            <span className="ml-2 font-normal text-2xs text-ink-3">
              · Mở qua Nhiệm vụ Chương hoặc Cơ duyên khi Dò tìm (1d100)
            </span>
          </span>
          <span className="font-mono-num text-gold-ink font-semibold">
            {unlockedCount}/{PROGRESSION_MILESTONES.length} ({totalPct}%)
          </span>
        </div>
        <div className="h-1.5 w-full rounded bg-well overflow-hidden border border-line">
          <div
            className="h-full bg-gold transition-all"
            style={{ width: `${totalPct}%` }}
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-md bg-well p-1 border border-line gap-1">
        <button
          onClick={() => setTab('chapters')}
          className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'chapters' ? 'bg-azure text-white' : 'text-ink-3 hover:text-ink'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Lộ trình 6 Chương ({PROGRESSION_MILESTONES.length} mốc)</span>
        </button>
        <button
          onClick={() => setTab('fates')}
          className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium cursor-pointer ${
            tab === 'fates' ? 'bg-azure text-white' : 'text-ink-3 hover:text-ink'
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
                className={`rounded-md border p-2.5 text-xs transition-colors space-y-1.5 ${
                  st.ready
                    ? 'border-gold/70 bg-well'
                    : st.unlocked || st.claimed
                      ? 'border-jade/40 bg-well'
                      : 'border-line bg-well'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-2xs text-ink-3">
                      <span className="font-medium text-gold-ink">C{m.chapter}</span>
                      <span>· <b className="text-ink">{m.featureLabel}</b></span>
                    </div>
                    <h3 className="text-xs font-semibold text-ink leading-snug">{m.title}</h3>
                  </div>

                  {st.claimed ? (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-jade/40 bg-jade-wash px-1.5 py-0.5 text-2xs font-medium text-jade-ink shrink-0">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Đã nhận</span>
                    </span>
                  ) : st.unlockedViaFate ? (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-gold/70 bg-gold-wash px-1.5 py-0.5 text-2xs font-medium text-gold-ink shrink-0">
                      <Sparkles className="h-3 w-3" />
                      <span>Cơ duyên</span>
                    </span>
                  ) : st.ready ? (
                    <button
                      onClick={() => store.claimProgressionMilestone(m.id)}
                      className="inline-flex items-center gap-1 rounded-sm bg-gold px-2.5 py-1 text-2xs font-semibold text-ink cursor-pointer hover:brightness-105 shrink-0"
                    >
                      <Unlock className="h-3 w-3" />
                      <span>Nhận & Mở</span>
                    </button>
                  ) : st.unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-jade/40 bg-jade-wash px-1.5 py-0.5 text-2xs font-medium text-jade-ink shrink-0">
                      <Unlock className="h-3 w-3" />
                      <span>Đã mở</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-line bg-well px-1.5 py-0.5 font-mono-num text-2xs text-ink-3 shrink-0">
                      <Lock className="h-2.5 w-2.5" />
                      <span>{st.current}/{st.target}</span>
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-2xs">
                    <span className="text-ink-3 truncate">{m.requirementLabel}</span>
                    <span className="font-mono-num text-ink-3 shrink-0">{st.percent}%</span>
                  </div>
                  <div className="h-1 w-full rounded bg-well overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${st.percent}%`,
                        backgroundColor: st.claimed || st.unlocked ? '#1a7d5c' : '#b57a00',
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1 text-2xs font-mono-num">
                  <span className="rounded bg-well px-1.5 py-0.5 text-gold-ink">+{m.rewardGold} LT</span>
                  <span className="rounded bg-well px-1.5 py-0.5 text-azure-ink">+{m.rewardExp} EXP</span>
                  {m.rewardItems.map((it) => (
                    <span key={it.templateId} className="rounded bg-well px-1.5 py-0.5 font-sans text-ink-2">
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
                className={`rounded-md border p-3 text-xs space-y-1.5 ${
                  found
                    ? 'border-gold/70 bg-gold-wash'
                    : 'border-line bg-well'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <span className={`font-semibold leading-snug ${found ? 'text-gold-ink' : 'text-ink-3'}`}>
                    {found ? m.fateTitle : 'Chưa khám phá'}
                  </span>
                  <span className="rounded bg-panel px-1.5 py-0.5 text-2xs text-ink-3 shrink-0">
                    {m.featureLabel.split(' ')[0]}
                  </span>
                </div>
                <p className="text-2xs leading-snug text-ink-3">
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
