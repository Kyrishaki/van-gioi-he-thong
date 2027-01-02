import React, { useEffect, useId } from 'react';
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
      className="overflow-hidden rounded-lg bg-panel"
    >
      <header className="px-4 pt-4 sm:px-6 sm:pt-5">
        <h1 id={titleId} className="font-display text-2xl text-azure-deep sm:text-[1.75rem]">
          {title}
        </h1>
        {showFull && subtitle && <p className="mt-1 text-xs text-ink-3">{subtitle}</p>}
      </header>

      <div className="space-y-3 p-4 sm:px-6 sm:pb-6">
        {children}
      </div>
    </section>
  );
};
