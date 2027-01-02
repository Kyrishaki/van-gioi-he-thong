import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { CharacterState } from '../../../shared/types';
import type { ModalId } from '../store/useGameStore';

export interface TourContext {
  char: CharacterState;
  activeModal: ModalId;
  inBattle: boolean;
  turnNumber: number;
}

interface TourStep {
  id: string;
  /** data-tour value of the element to light up; omitted for centered cards. */
  target?: string;
  title: string;
  body: string;
  /** Action steps advance by themselves once the player has really done it. */
  done?: (c: TourContext) => boolean;
  /** Info steps advance with this button. */
  next?: string;
  battle?: boolean;
}

const tutorialDone = (c: TourContext, id: string) => (c.char.tutorial?.completedIds ?? []).includes(id);
const hasClaimable = (c: TourContext) =>
  (c.char.tutorial?.completedIds ?? []).some((id) => !(c.char.tutorial?.claimedIds ?? []).includes(id));

const STEPS: TourStep[] = [
  {
    id: 'welcome',
    title: 'Chào mừng đến Vạn Giới',
    body: 'Cùng chơi thử trận đầu tiên, khoảng 2 phút. Chỗ nào sáng lên thì bấm vào đó. Nhân vật chỉ có một mạng, nên hãy để ý thanh máu.',
    next: 'Bắt đầu',
  },
  {
    id: 'vitals',
    target: 'vitals',
    title: 'Ba thanh sinh tồn',
    body: 'HP là máu, về 0 là gục ngã. MP dùng để tung chiêu. TL là thể lực, dùng khi câu cá. Hai bình bên cạnh hồi nhanh HP và MP.',
    next: 'Đã hiểu',
  },
  {
    id: 'open-character',
    target: 'nav-inventory',
    title: 'Mở Nhân vật',
    body: 'Bạn có sẵn điểm thuộc tính chưa dùng. Bấm vào đây để cộng.',
    done: (c) => c.activeModal === 'inventory' || tutorialDone(c, 'tut_move_ui'),
  },
  {
    id: 'add-stat',
    target: 'stats',
    title: 'Cộng một điểm',
    body: 'Bấm +1 ở chỉ số bạn thích. ATK đánh mạnh hơn, VIT nhiều máu hơn. Chưa biết chọn gì thì cộng ATK.',
    done: (c) => tutorialDone(c, 'tut_move_ui') || c.char.unspentStatPoints <= 0,
  },
  {
    id: 'back-home',
    target: 'nav-home',
    title: 'Về màn Chiến đấu',
    body: 'Đây là màn chính. Mọi chuyến săn đều bắt đầu từ đây.',
    done: (c) => c.activeModal === null,
  },
  {
    id: 'claim',
    target: 'next-step',
    title: 'Nhận thưởng',
    body: 'Ô này luôn cho biết việc nên làm tiếp theo. Bạn vừa xong một bước, bấm Nhận thưởng đi.',
    done: (c) => !hasClaimable(c),
  },
  {
    id: 'explore',
    target: 'explore',
    title: 'Đi săn',
    body: 'Bấm Dò tìm để ra ngoài thành. Trận đầu là một con quái yếu.',
    done: (c) => c.inBattle,
  },
  {
    id: 'enemy',
    target: 'enemy',
    title: 'Xem quái định làm gì',
    body: 'Chữ vàng ở góc dưới là đòn kế tiếp của quái. Nếu nó sắp tung trọng kích, bấm Thủ để đỡ và phản kích.',
    next: 'Đánh thôi',
    battle: true,
  },
  {
    id: 'attack',
    target: 'attack',
    title: 'Đánh thường',
    body: 'Không tốn MP. Con số trên nút là sát thương dự kiến. Bấm Đánh.',
    done: (c) => c.turnNumber > 1,
    battle: true,
  },
  {
    id: 'skill',
    target: 'skills',
    title: 'Tung chiêu',
    body: 'Chiêu mạnh hơn nhưng tốn MP và cần vài lượt để hồi. Chọn một chiêu bất kỳ.',
    done: (c) => tutorialDone(c, 'tut_use_skill'),
    battle: true,
  },
  {
    id: 'finish',
    target: 'combat',
    title: 'Hạ gục nó',
    body: 'Đánh tiếp đến khi quái hết máu. Nếu máu bạn xuống thấp, uống bình HP hoặc bấm Chạy.',
    done: (c) => !c.inBattle,
    battle: true,
  },
  {
    id: 'rest',
    target: 'rest',
    title: 'Hồi sức sau trận',
    body: 'Nghỉ tạm hồi 25%. Muốn hồi đầy, vào Thành trì rồi chọn Quán trọ.',
    done: (c) => tutorialDone(c, 'tut_treat_or_rest'),
  },
  {
    id: 'finale',
    target: 'next-step',
    title: 'Bạn đã biết cách chơi',
    body: 'Săn quái, nhận thưởng, về thành hồi phục, rồi đi xa hơn. Câu cá, thú cưng, bản đồ sẽ mở dần khi bạn mạnh lên. Không biết làm gì thì nhìn ô này.',
    next: 'Vào chơi',
  },
];

const EXPLORE_IDX = STEPS.findIndex((s) => s.id === 'explore');
const REST_IDX = STEPS.findIndex((s) => s.id === 'rest');
const PAD = 6;
const GAP = 12;

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findTarget(name: string): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return all.find((el) => el.getBoundingClientRect().width > 0) ?? null;
}

interface Props extends TourContext {
  onFinish: (completed: boolean) => void;
}

/** Hands-on first session: lights up one real control at a time and waits for the player to use it. */
export const OnboardingTour: React.FC<Props> = ({ char, activeModal, inBattle, turnNumber, onFinish }) => {
  const [idx, setIdx] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardH, setCardH] = useState(160);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const step = STEPS[idx];

  const ctx: TourContext = { char, activeModal, inBattle, turnNumber };
  const isDone = Boolean(step.done?.(ctx));
  // A battle can end early (one-hit kill) or be fled from; pick the step that matches.
  const battleEnded = Boolean(step.battle) && !inBattle;
  useEffect(() => {
    if (battleEnded) setIdx((char.kills ?? 0) > 0 ? REST_IDX : EXPLORE_IDX);
    else if (isDone) setIdx((i) => Math.min(STEPS.length - 1, i + 1));
  }, [battleEnded, isDone, idx, char.kills]);

  // Follow the target: panels load lazily and the page can scroll or resize.
  useEffect(() => {
    setRect(null);
    if (!step.target) return;
    const target = step.target;
    let scrolled = false;
    let raf = 0;
    const tick = () => {
      const el = findTarget(target);
      if (el) {
        if (!scrolled) {
          scrolled = true;
          el.scrollIntoView({ block: 'center' });
        }
        const r = el.getBoundingClientRect();
        setRect((prev) =>
          prev && prev.top === r.top && prev.left === r.left && prev.width === r.width && prev.height === r.height
            ? prev
            : { top: r.top, left: r.left, width: r.width, height: r.height }
        );
      } else {
        setRect((prev) => (prev ? null : prev));
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [step.target, idx]);

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
  }, [idx, rect?.width]);

  useEffect(() => {
    if (step.next) nextRef.current?.focus({ preventScroll: true });
  }, [step.next, idx]);

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(340, vw - 24);
  const hole = rect
    ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }
    : null;

  let cardTop = (vh - cardH) / 2;
  let cardLeft = (vw - cardW) / 2;
  if (hole) {
    const below = hole.top + hole.height + GAP;
    const above = hole.top - GAP - cardH;
    const right = hole.left + hole.width + GAP;
    cardLeft = Math.max(12, Math.min(vw - cardW - 12, hole.left + hole.width / 2 - cardW / 2));
    if (right + cardW < vw - 12 && hole.width < vw * 0.4) {
      cardLeft = right;
      cardTop = Math.max(12, Math.min(vh - cardH - 12, hole.top));
    } else if (below + cardH < vh - 12) cardTop = below;
    else if (above > 12) cardTop = above;
    else cardTop = 12;
  }

  const block = (style: React.CSSProperties, key: string) => (
    <div key={key} className="pointer-events-auto absolute" style={style} />
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-[55]">
      {hole ? (
        <>
          {block({ top: 0, left: 0, right: 0, height: Math.max(0, hole.top) }, 't')}
          {block({ top: hole.top + hole.height, left: 0, right: 0, bottom: 0 }, 'b')}
          {block({ top: hole.top, left: 0, width: Math.max(0, hole.left), height: hole.height }, 'l')}
          {block({ top: hole.top, left: hole.left + hole.width, right: 0, height: hole.height }, 'r')}
          <div
            className={`absolute rounded-[12px] border-2 border-[#d4a853] ${step.next ? 'pointer-events-auto' : ''}`}
            style={{ ...hole, boxShadow: '0 0 0 9999px rgba(8,8,10,0.74)' }}
          />
        </>
      ) : (
        !step.target && <div className="pointer-events-auto absolute inset-0 bg-[#08080a]/80" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-label="Hướng dẫn chơi"
        aria-live="polite"
        className="pointer-events-auto absolute rounded-[12px] border border-[#d4a853]/50 bg-[#1b1815] p-4"
        style={{ top: cardTop, left: cardLeft, width: cardW }}
      >
        <div className="flex items-center justify-between gap-3 text-[11px] text-[#b0a89b]">
          <span className="font-mono-num">
            {idx + 1}/{STEPS.length}
          </span>
          {idx < STEPS.length - 1 && (
            <button
              type="button"
              onClick={() => onFinish(false)}
              className="-m-2 p-2 underline-offset-2 hover:text-[#f4f2ee] hover:underline cursor-pointer"
            >
              Bỏ qua hướng dẫn
            </button>
          )}
        </div>
        <h2 className="mt-1 text-base font-semibold text-[#f4f2ee]">{step.title}</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-[#d6cfc3]">{step.body}</p>
        {step.next && (
          <button
            ref={nextRef}
            type="button"
            onClick={() => (idx === STEPS.length - 1 ? onFinish(true) : setIdx(idx + 1))}
            className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-[8px] bg-[#d4a853] px-4 text-sm font-semibold text-[#12100e] hover:brightness-105 cursor-pointer"
          >
            <span>{step.next}</span>
            <ArrowRight className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
