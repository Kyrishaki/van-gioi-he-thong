import React from 'react';
import { ArrowRight, Flag, Gift, Heart } from 'lucide-react';
import { getNextActiveMilestone, isFeatureUnlocked } from '../../../shared/milestones';
import { TUTORIAL_QUESTS } from '../../../shared/progression';
import type { CharacterState } from '../../../shared/types';
import type { ModalId } from '../store/useGameStore';

interface Props {
  char: CharacterState;
  maxHp: number;
  innFee: number;
  bypassGates: boolean;
  onNavigate: (modal: ModalId) => void;
  onRestInn: () => void;
  onRestField: () => void;
  onClaimTutorial: (id: string) => void;
  onClaimMilestone: (id: string) => void;
  onOpenGuide: () => void;
}

interface NextStep {
  tone: 'reward' | 'danger' | 'task';
  label: string;
  title: string;
  hint: string;
  progress?: { current: number; target: number };
  action?: { label: string; run: () => void };
}

function resolveNextStep(p: Props): NextStep | null {
  const { char } = p;

  if (char.hp < p.maxHp * 0.35) {
    const canPay = char.gold >= p.innFee;
    return {
      tone: 'danger',
      label: 'Máu thấp',
      title: 'Hồi phục trước khi đi tiếp',
      hint: canPay ? `Quán trọ hồi đầy HP, MP và thể lực với ${p.innFee} LT.` : 'Chưa đủ tiền vào quán trọ, nghỉ tạm hồi 25%.',
      action: canPay ? { label: 'Vào quán trọ', run: p.onRestInn } : { label: 'Nghỉ tạm', run: p.onRestField },
    };
  }

  const completed = new Set(char.tutorial?.completedIds ?? []);
  const claimed = new Set(char.tutorial?.claimedIds ?? []);
  const claimable = TUTORIAL_QUESTS.find((q) => completed.has(q.id) && !claimed.has(q.id));
  if (claimable) {
    return {
      tone: 'reward',
      label: `Xong bước tân thủ ${claimable.step}/${TUTORIAL_QUESTS.length}`,
      title: claimable.title,
      hint: 'Phần thưởng đang chờ bạn.',
      action: { label: 'Nhận thưởng', run: () => p.onClaimTutorial(claimable.id) },
    };
  }

  const milestone = getNextActiveMilestone(char, p.bypassGates);
  if (milestone?.status.ready) {
    return {
      tone: 'reward',
      label: `Đủ điều kiện mở ${milestone.def.featureLabel}`,
      title: milestone.def.title,
      hint: 'Nhận thưởng và mở khóa tính năng mới.',
      action: { label: 'Nhận và mở', run: () => p.onClaimMilestone(milestone.def.id) },
    };
  }

  const milestoneStep: NextStep | null = milestone
    ? {
        tone: 'task',
        label: `Mở khóa tiếp theo: ${milestone.def.featureLabel}`,
        title: milestone.def.title,
        hint: milestone.def.requirementLabel,
        progress: { current: milestone.status.current, target: milestone.status.target },
        action: { label: 'Xem lộ trình', run: () => p.onNavigate('progress') },
      }
    : null;

  const canLifeSkill =
    isFeatureUnlocked(char, 'fishing', p.bypassGates) || isFeatureUnlocked(char, 'farm', p.bypassGates);
  const quest = TUTORIAL_QUESTS.find(
    (q) => !completed.has(q.id) && !claimed.has(q.id) && (q.id !== 'tut_life_skill' || canLifeSkill)
  );

  if (quest && quest.id === 'tut_progression_c1' && milestoneStep) return milestoneStep;
  if (quest) {
    const step: NextStep = {
      tone: 'task',
      label: `Tân thủ ${quest.step}/${TUTORIAL_QUESTS.length}`,
      title: quest.title,
      hint: quest.guideHint,
    };
    if (quest.id === 'tut_treat_or_rest') {
      step.action = { label: 'Nghỉ tạm', run: p.onRestField };
    } else if (quest.id === 'tut_life_skill') {
      const fishing = isFeatureUnlocked(char, 'fishing', p.bypassGates);
      step.action = { label: fishing ? 'Đi câu cá' : 'Ra ruộng', run: () => p.onNavigate(fishing ? 'fishing' : 'farm') };
    } else if (quest.id === 'tut_rest_graduate') {
      step.progress = { current: Math.min(10, char.kills ?? 0), target: 10 };
    } else if (quest.quickModal) {
      const modal = quest.quickModal;
      step.action = { label: modal === 'inventory' ? 'Cộng điểm' : 'Mở ngay', run: () => p.onNavigate(modal) };
    }
    return step;
  }

  if (char.unspentStatPoints > 0) {
    return {
      tone: 'task',
      label: 'Điểm chưa dùng',
      title: `Còn ${char.unspentStatPoints} điểm thuộc tính`,
      hint: 'Cộng điểm để mạnh hơn trước trận kế tiếp.',
      action: { label: 'Cộng điểm', run: () => p.onNavigate('inventory') },
    };
  }
  return milestoneStep;
}

/** The single "what do I do now" prompt on the combat home. */
export const NextStepCard: React.FC<Props> = (props) => {
  const step = resolveNextStep(props);
  if (!step) return null;
  const Icon = step.tone === 'reward' ? Gift : step.tone === 'danger' ? Heart : Flag;
  const frame =
    step.tone === 'danger'
      ? 'border-[#e5484d]/45 bg-[#211416]'
      : step.tone === 'reward'
        ? 'border-[#d4a853]/60 bg-[#231e13]'
        : 'border-[#d4a853]/30 bg-[#1a1814]';
  const ink = step.tone === 'danger' ? 'text-[#f2a3a6]' : 'text-[#d4a853]';
  const isNew = (props.char.tutorial?.claimedIds.length ?? 0) === 0;

  return (
    <section data-tour="next-step" aria-label="Việc tiếp theo" className={`flex items-center gap-3 rounded-[10px] border px-3 py-2.5 ${frame}`}>
      <Icon className={`hidden h-5 w-5 shrink-0 stroke-[1.5] sm:block ${ink}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <div className={`text-[11px] font-medium ${ink}`}>{step.label}</div>
        <div className="text-[13px] font-semibold leading-snug text-[#f4f2ee]">{step.title}</div>
        <div className="text-[11px] leading-snug text-[#cfc9be]">
          {step.hint}
          {isNew && step.tone === 'task' && (
            <button
              type="button"
              onClick={props.onOpenGuide}
              className="ml-1.5 text-[#d4a853] underline-offset-2 hover:underline cursor-pointer"
            >
              Xem hướng dẫn
            </button>
          )}
        </div>
        {step.progress && (
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 max-w-[280px] flex-1 overflow-hidden rounded-[4px] bg-[#0f0f11]">
              <div
                className="h-full bg-[#d4a853]"
                style={{ width: `${Math.min(100, (step.progress.current / Math.max(1, step.progress.target)) * 100)}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px] text-[#cfc9be]">
              {step.progress.current}/{step.progress.target}
            </span>
          </div>
        )}
      </div>
      {step.action && (
        <button
          type="button"
          onClick={step.action.run}
          className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-[8px] px-3.5 text-xs font-semibold cursor-pointer ${
            step.tone === 'task'
              ? 'border border-[#d4a853]/45 bg-[#26211a] text-[#f0cb78] hover:bg-[#2f291f]'
              : 'bg-[#d4a853] text-[#12100e] hover:brightness-105'
          }`}
        >
          <span>{step.action.label}</span>
          <ArrowRight className="h-3.5 w-3.5 stroke-[1.75]" aria-hidden="true" />
        </button>
      )}
    </section>
  );
};
