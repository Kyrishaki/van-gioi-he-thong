import React, { useEffect, useId } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';

interface Props {
  title: string;
  subtitle?: string;
  accent?: string;
  children: React.ReactNode;
}

export const ModalShell: React.FC<Props> = ({ title, subtitle, children }) => {
  const titleId = useId();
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

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(244,242,238,0.08)] px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h1 id={titleId} className="text-base font-semibold text-[#f4f2ee] leading-snug">
            {title}
          </h1>
          {showFull && subtitle && (
            <p className="mt-0.5 text-xs text-[#7c776e] leading-snug">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setActiveModal(null)}
          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] px-3 py-1.5 text-xs font-medium text-[#b5b0a6] hover:text-[#f4f2ee] hover:border-[#d4a853]/50 cursor-pointer shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
          <span>Chiến đấu</span>
        </button>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {children}
      </div>
    </section>
  );
};
