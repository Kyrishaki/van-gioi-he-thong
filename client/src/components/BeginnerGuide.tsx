import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
} from 'lucide-react';
import { BEGINNER_GUIDE_STEPS } from '../../../shared/guideSteps';
import type { ModalId } from '../store/useGameStore';

interface BeginnerGuideProps {
  open: boolean;
  onClose: (markCompleted?: boolean) => void;
  /** Replays the hands-on tour; omitted while it cannot start (in battle). */
  onStartTour?: () => void;
  onJumpModal: (modal: Exclude<ModalId, null>) => void;
  initialStep?: number;
  recommendedAction?: {
    label: string;
    hint: string;
    modal: ModalId;
  } | null;
}

export const BeginnerGuide: React.FC<BeginnerGuideProps> = ({
  open,
  onClose,
  onJumpModal,
  onStartTour,
  initialStep = 0,
  recommendedAction = null,
}) => {
  const [stepIdx, setStepIdx] = useState(initialStep);

  useEffect(() => {
    if (open) {
      setStepIdx(Math.max(0, Math.min(BEGINNER_GUIDE_STEPS.length - 1, initialStep)));
    }
  }, [open, initialStep]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose(true);
      } else if (e.key === 'ArrowRight') {
        setStepIdx((i) => Math.min(BEGINNER_GUIDE_STEPS.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const total = BEGINNER_GUIDE_STEPS.length;
  const step = BEGINNER_GUIDE_STEPS[stepIdx] ?? BEGINNER_GUIDE_STEPS[0];
  const progressPct = ((stepIdx + 1) / total) * 100;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === total - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#140806]/85 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hướng dẫn tân thủ"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[6px] border border-[rgba(227,176,75,0.3)] bg-[#2b1511] shadow-2xl">
        {/* Header */}
        <div className="shrink-0 border-b border-[rgba(244,234,214,0.08)] px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#e3b04b]/35 bg-[#311914] text-[#e3b04b]">
                <BookOpen className="h-4 w-4 stroke-[1.7]" />
              </span>
              <div className="min-w-0">
                <div className="font-mono-num text-[11px] font-medium text-[#e3b04b]">
                  Sổ tay · Phần {step.part}/{total}
                </div>
                <h2 className="truncate text-sm font-semibold text-[#f4ead6] sm:text-base">
                  {step.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onClose(true)}
              aria-label="Đóng hướng dẫn"
              className="rounded-[4px] border border-[rgba(244,234,214,0.1)] bg-[#311914] p-1.5 text-[#bda68a] hover:text-[#f4ead6] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1b0d0a]">
            <div
              className="h-full rounded-full bg-[#e3b04b] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Step Pill Navigation */}
        <div className="shrink-0 border-b border-[rgba(244,234,214,0.06)] bg-[#24110e] px-4 py-2 sm:px-5">
          <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
            {BEGINNER_GUIDE_STEPS.map((item, idx) => {
              const active = idx === stepIdx;
              const visited = idx < stepIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  title={`Phần ${item.part}: ${item.title}`}
                  className={`flex items-center justify-center gap-1 rounded-[4px] border py-1.5 text-[11px] font-mono-num font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[#e3b04b] bg-[#311914] text-[#f0cb78]'
                      : visited
                        ? 'border-[#62b894]/40 bg-[#1f3329] text-[#8fd6b4]'
                        : 'border-[rgba(244,234,214,0.08)] bg-[#311914] text-[#bda68a] hover:text-[#f4ead6]'
                  }`}
                >
                  <span>{item.part}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5 sm:px-5">
          {recommendedAction && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[#62b894]/40 bg-[#1f3329] px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#8fd6b4]">Việc nên làm ngay bây giờ</div>
                <div className="text-[#e3d3ba]">{recommendedAction.hint}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose(true);
                  if (recommendedAction.modal !== null) {
                    onJumpModal(recommendedAction.modal);
                  }
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-[4px] bg-[#62b894] px-3 py-1.5 font-semibold text-[#12241b] hover:brightness-105 cursor-pointer"
              >
                <span>{recommendedAction.label}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
          <div>
            <div className="text-xs font-medium text-[#bda68a]">{step.subtitle}</div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#f4ead6]">{step.summary}</p>
          </div>

          <ul className="space-y-2 rounded-[6px] border border-[rgba(244,234,214,0.08)] bg-[#24110e] p-3.5">
            {step.bullets.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed text-[#e3d3ba]">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#e3b04b]/35 bg-[#311914] font-mono-num text-[11px] font-semibold text-[#e3b04b]">
                  {i + 1}
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-start gap-2.5 rounded-[6px] border border-[#e3b04b]/30 bg-[#2b1511] px-3.5 py-2.5 text-xs text-[#f0cb78]">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e3b04b]" />
            <div>
              <span className="font-semibold text-[#f0cb78]">Mẹo nhanh: </span>
              <span>{step.tip}</span>
            </div>
          </div>

          {step.actionModal && step.actionLabel && (
            <div>
              <button
                type="button"
                onClick={() => {
                  onClose(true);
                  onJumpModal(step.actionModal!);
                }}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#e3b04b]/45 bg-[#311914] px-3 py-1.5 text-xs font-medium text-[#e3b04b] hover:bg-[#40231c] cursor-pointer"
              >
                <span>Mở mục {step.actionLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(244,234,214,0.08)] bg-[#24110e] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => (onStartTour ? onStartTour() : onClose(true))}
            className="min-h-9 text-xs font-medium text-[#e3b04b] hover:underline cursor-pointer"
          >
            {onStartTour ? 'Chơi lại hướng dẫn từng bước' : 'Đóng'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-[4px] border border-[rgba(244,234,214,0.12)] bg-[#311914] px-3 py-1.5 text-xs font-medium text-[#e3d3ba] hover:bg-[#40231c] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Phần trước</span>
            </button>

            {isLast ? (
              <button
                type="button"
                onClick={() => onClose(true)}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#62b894] px-4 py-1.5 text-xs font-semibold text-[#12241b] hover:bg-[#62b894] cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Đóng sổ tay</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(total - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-[4px] bg-[#e3b04b] px-4 py-1.5 text-xs font-semibold text-[#24110e] hover:brightness-105 cursor-pointer"
              >
                <span>Tiếp theo</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
