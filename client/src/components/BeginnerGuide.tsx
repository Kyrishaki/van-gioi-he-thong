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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hướng dẫn tân thủ"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[14px] border border-[rgba(212,168,83,0.3)] bg-[#141417] shadow-2xl">
        {/* Header */}
        <div className="shrink-0 border-b border-[rgba(244,242,238,0.08)] px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-[#d4a853]/35 bg-[#201d17] text-[#d4a853]">
                <BookOpen className="h-4 w-4 stroke-[1.7]" />
              </span>
              <div className="min-w-0">
                <div className="font-mono-num text-[11px] font-medium text-[#d4a853]">
                  Sổ tay · Phần {step.part}/{total}
                </div>
                <h2 className="truncate text-sm font-semibold text-[#f4f2ee] sm:text-base">
                  {step.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onClose(true)}
              aria-label="Đóng hướng dẫn"
              className="rounded-[7px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] p-1.5 text-[#9c968c] hover:text-[#f4f2ee] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0f0f11]">
            <div
              className="h-full rounded-full bg-[#d4a853] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Step Pill Navigation */}
        <div className="shrink-0 border-b border-[rgba(244,242,238,0.06)] bg-[#111114] px-4 py-2 sm:px-5">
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
                  className={`flex items-center justify-center gap-1 rounded-[7px] border py-1.5 text-[11px] font-mono-num font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[#d4a853] bg-[#241f15] text-[#f0cb78]'
                      : visited
                        ? 'border-[#3ea875]/40 bg-[#121c17] text-[#3ea875]'
                        : 'border-[rgba(244,242,238,0.08)] bg-[#18181c] text-[#a39d93] hover:text-[#f4f2ee]'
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
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#3ea875]/40 bg-[#121e18] px-3.5 py-2.5 text-xs">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#3ea875]">Việc nên làm ngay bây giờ</div>
                <div className="text-[#d6cfc3]">{recommendedAction.hint}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose(true);
                  if (recommendedAction.modal !== null) {
                    onJumpModal(recommendedAction.modal);
                  }
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-[7px] bg-[#3ea875] px-3 py-1.5 font-semibold text-[#0b120e] hover:brightness-105 cursor-pointer"
              >
                <span>{recommendedAction.label}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
          <div>
            <div className="text-xs font-medium text-[#9c968c]">{step.subtitle}</div>
            <p className="mt-1.5 text-sm leading-relaxed text-[#e8e3da]">{step.summary}</p>
          </div>

          <ul className="space-y-2 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#111114] p-3.5">
            {step.bullets.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed text-[#cfc9be]">
                <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#d4a853]/35 bg-[#201d17] font-mono-num text-[11px] font-semibold text-[#d4a853]">
                  {i + 1}
                </span>
                <span>{line}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-start gap-2.5 rounded-[10px] border border-[#d4a853]/30 bg-[#1f1b13] px-3.5 py-2.5 text-xs text-[#e9cb87]">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d4a853]" />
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
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#d4a853]/45 bg-[#201d17] px-3 py-1.5 text-xs font-medium text-[#d4a853] hover:bg-[#2a251c] cursor-pointer"
              >
                <span>Mở mục {step.actionLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-[rgba(244,242,238,0.08)] bg-[#111114] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => (onStartTour ? onStartTour() : onClose(true))}
            className="min-h-9 text-xs font-medium text-[#d4a853] hover:underline cursor-pointer"
          >
            {onStartTour ? 'Chơi lại hướng dẫn từng bước' : 'Đóng'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] px-3 py-1.5 text-xs font-medium text-[#e0dbd2] hover:bg-[#24242a] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Phần trước</span>
            </button>

            {isLast ? (
              <button
                type="button"
                onClick={() => onClose(true)}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#3ea875] px-4 py-1.5 text-xs font-semibold text-[#0b120e] hover:bg-[#4ec088] cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Đóng sổ tay</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(total - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-[8px] bg-[#d4a853] px-4 py-1.5 text-xs font-semibold text-[#12100e] hover:brightness-105 cursor-pointer"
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
