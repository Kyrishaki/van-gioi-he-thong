import React, { useEffect, useRef, useState } from 'react';
import { Hourglass, Shield, Sparkles, Swords, Zap } from 'lucide-react';
import {
  buildDuelFighter,
  DUEL_MAX_ROUNDS,
  DUEL_MOVE_INFO,
  getDuelMoveBlock,
  judgeDuel,
  pickDuelAiMove,
  resolveDuelRound,
  type DuelEvent,
  type DuelFighter,
  type DuelMove,
} from '../../../shared/duel';
import type { CharacterAvatar } from '../../../shared/types';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { HeroSprite } from './BattleSprites';

const Side: React.FC<{ f: DuelFighter; avatar: CharacterAvatar; mirrored?: boolean; ready: boolean; hit: boolean; flashKey: number }> = ({
  f, avatar, mirrored, ready, hit, flashKey,
}) => (
  <div className={`min-w-0 ${mirrored ? 'text-right' : ''}`}>
    <svg viewBox="-70 -96 140 120" className="mx-auto h-28 w-full sm:h-40" aria-hidden="true">
      <ellipse cx="0" cy="18" rx="54" ry="5" fill="#140806" />
      <g transform={mirrored ? 'scale(-1,1)' : undefined}>
        <g key={flashKey} className={hit ? 'act-hit-shake' : ''}>
          <HeroSprite avatar={avatar} activePetsCount={0} stance={hit ? 'hit' : 'idle'} />
        </g>
      </g>
    </svg>
    <div className="truncate font-display text-lg text-[#f4ead6]">{f.name}</div>
    <div className="truncate text-xs text-[#cdb99c]">Cấp {f.level}, {f.playstyle.toLowerCase()}</div>
    {([['Máu', f.hp, f.maxHp, '#c53a24'], ['Năng lượng', f.mp, f.maxMp, '#6d9fc4']] as const).map(([label, cur, max, color]) => (
      <div key={label} className="mt-1.5">
        <div className="h-2.5 overflow-hidden rounded-[2px] bg-[#140806]" role="img" aria-label={`${label} ${Math.round(cur)} trên ${max}`}>
          <div
            className={`h-full transition-[width] duration-300 ${mirrored ? 'ml-auto' : ''}`}
            style={{ width: `${Math.max(0, (cur / Math.max(1, max)) * 100)}%`, backgroundColor: color }}
          />
        </div>
        <div className="font-mono-num text-[11px] text-[#e3d3ba]">{Math.round(cur)}/{max}</div>
      </div>
    ))}
    <div className={`mt-1 h-4 text-[11px] ${ready ? 'text-[#8fd6b4]' : 'text-[#cdb99c]'}`}>{ready ? 'Đã chọn' : 'Đang nghĩ'}</div>
  </div>
);

interface Practice {
  fighters: [DuelFighter, DuelFighter];
  round: number;
  events: DuelEvent[];
  history: DuelMove[];
}

/** One screen for both live duels (judged by the server) and practice duels (judged here). */
export const DuelScreen: React.FC = () => {
  const session = useGameStore((s) => s.activePvp);
  const char = useGameStore((s) => s.character);
  const live = useGameStore((s) => s.duelView);
  const result = useGameStore((s) => s.duelResult);
  const finishDuel = useGameStore((s) => s.finishDuel);
  const closeDuel = useGameStore((s) => s.closeDuel);
  const [practice, setPractice] = useState<Practice | null>(null);
  const [picked, setPicked] = useState<{ round: number; move: DuelMove } | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [now, setNow] = useState(Date.now());
  const shadow = session?.mode === 'shadow' ? session.shadowState : undefined;

  useEffect(() => {
    if (!shadow || !char) return;
    setPractice({
      fighters: [buildDuelFighter(char.id, char.name, char), buildDuelFighter(shadow.id, session!.opponentName, shadow)],
      round: 1, events: [], history: [],
    });
    // Built once per session; later character changes must not reset a running duel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shadow]);

  const isLive = session?.mode === 'live';
  useEffect(() => {
    if (!isLive || result) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [isLive, result]);

  const you: 0 | 1 = isLive ? live?.you ?? 0 : 0;
  const view = isLive ? live : practice;
  const lastRound = useRef(0);
  useEffect(() => {
    if (!view || view.events.length === 0 || lastRound.current === view.round) return;
    lastRound.current = view.round;
    sfx.playHit();
  }, [view]);

  if (!session || !char) return null;
  if (!view) {
    return (
      <section className="rounded-[6px] bg-[#311914] p-8 text-center text-sm text-[#e3d3ba]">
        Đang vào sàn đấu…
        <button type="button" onClick={closeDuel} className="mt-4 block w-full text-xs text-[#f0cb78] underline cursor-pointer">Rời sàn</button>
      </section>
    );
  }

  const me = view.fighters[you];
  const foe = view.fighters[1 - you];
  const myMove = picked?.round === view.round ? picked.move : null;
  const youReady = isLive ? Boolean(live?.youReady || myMove) : false;
  const secondsLeft = isLive && live ? Math.max(0, Math.ceil((live.endsAt - now) / 1000)) : null;
  const locked = Boolean(result) || youReady;

  const choose = (move: DuelMove) => {
    if (locked || getDuelMoveBlock(me, move)) return;
    if (isLive) {
      setPicked({ round: view.round, move });
      wsClient.send({ type: 'pvp:move', roomId: live!.roomId, round: live!.round, move });
      return;
    }
    const p = practice!;
    const res = resolveDuelRound(p.fighters, [move, pickDuelAiMove(p.fighters[1], p.history)]);
    const over = res.winner ?? (p.round >= DUEL_MAX_ROUNDS ? judgeDuel(res.fighters) : null);
    setPractice({ fighters: res.fighters, round: p.round + 1, events: res.events, history: [...p.history, move] });
    if (over !== null) {
      const gold = over === 0 ? 30 + foe.level * 4 : 0;
      finishDuel({ won: over === 0, reason: over === 0 ? `Bạn thắng ${foe.name}.` : `${foe.name} thắng trận này.`, gold, rating: 0 });
    }
  };

  const hitMe = view.events.some((e) => e.damage > 0 && e.actor !== you);
  const hitFoe = view.events.some((e) => e.damage > 0 && e.actor === you);
  const foeAvatar: CharacterAvatar = shadow?.avatar ?? { cloakColor: session.opponentCloakColor, trimColor: '#e3b04b', auraColor: '#f4ead6' };
  const basic = [
    { move: 'quick' as const, Icon: Swords },
    { move: 'charge' as const, Icon: Zap },
    { move: 'guard' as const, Icon: Shield },
  ];

  return (
    <section aria-label="Sàn đấu" className="mx-auto max-w-3xl overflow-hidden rounded-[6px] border border-[#e3b04b]/35 bg-[#311914]">
      <div className="lacquer-field relative grid grid-cols-[1fr_auto_1fr] items-start gap-2 p-3 sm:gap-6 sm:p-5">
        <Side f={me} avatar={char.avatar} ready={youReady} hit={hitMe} flashKey={view.round} />
        <div className="pt-8 text-center sm:pt-12">
          <div className="text-xs text-[#e3d3ba]">Lượt</div>
          <div className="font-display text-4xl leading-none text-[#e3b04b]">{Math.min(view.round, DUEL_MAX_ROUNDS)}</div>
          {secondsLeft !== null && !result && (
            <div className={`mt-3 inline-flex items-center gap-1 font-mono-num text-sm ${secondsLeft <= 5 ? 'text-[#ff9a80]' : 'text-[#f4ead6]'}`}>
              <Hourglass className="h-3.5 w-3.5" aria-hidden="true" />{secondsLeft}
            </div>
          )}
        </div>
        <Side f={foe} avatar={foeAvatar} mirrored ready={isLive ? Boolean(live?.foeReady) : true} hit={hitFoe} flashKey={view.round} />
      </div>

      <div aria-live="polite" className="min-h-[76px] border-y border-[rgba(244,234,214,0.12)] bg-[#24110e] px-4 py-3 text-sm leading-relaxed">
        {view.events.length === 0 ? (
          <p className="text-[#cdb99c]">Hai bên chọn cùng lúc, rồi ra đòn một lượt. Đoán đúng ý đối thủ là thắng thế.</p>
        ) : (
          view.events.map((e, i) => <p key={i} className={e.actor === you ? 'text-[#f4ead6]' : 'text-[#ffb7a3]'}>{e.text}</p>)
        )}
      </div>

      {result ? (
        <div className="space-y-4 p-5 text-center">
          <div className={`font-display text-4xl ${result.won ? 'text-[#e3b04b]' : 'text-[#ff9a80]'}`}>{result.won ? 'Thắng' : 'Thua'}</div>
          <p className="text-sm text-[#e3d3ba]">{result.reason}</p>
          <p className="font-mono-num text-sm text-[#f4ead6]">
            {result.gold > 0 && <span>+{result.gold} Linh Thạch</span>}
            {result.rating !== 0 && <span className="ml-3">{result.rating > 0 ? '+' : ''}{result.rating} Elo</span>}
            {!isLive && <span className="ml-3 text-[#cdb99c]">Đấu tập không tính Elo</span>}
          </p>
          <button type="button" onClick={closeDuel} className="min-h-12 rounded-[4px] bg-[#e3b04b] px-8 text-sm font-semibold text-[#24110e] hover:bg-[#efc163] cursor-pointer">
            Rời sàn
          </button>
        </div>
      ) : (
        <div className="space-y-2 p-3 sm:p-4">
          <div className="grid grid-cols-3 gap-2">
            {basic.map(({ move, Icon }) => (
              <button
                key={move}
                type="button"
                disabled={locked}
                onClick={() => choose(move)}
                className={`min-h-16 rounded-[4px] border p-2.5 text-left cursor-pointer disabled:cursor-default ${
                  myMove === move ? 'border-[#e3b04b] bg-[#e3b04b] text-[#24110e]' : 'border-[#e3b04b]/45 bg-[#40231c] text-[#f4ead6] hover:bg-[#4b2b22] disabled:opacity-50'
                }`}
              >
                <span className="flex items-center gap-1.5 text-sm font-semibold"><Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{DUEL_MOVE_INFO[move].name}</span>
                <span className="mt-0.5 block text-[11px] leading-snug opacity-85">{DUEL_MOVE_INFO[move].beats}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {me.skills.map((s) => {
              const block = getDuelMoveBlock(me, s.move);
              return (
                <button
                  key={s.move}
                  type="button"
                  disabled={locked || Boolean(block)}
                  onClick={() => choose(s.move)}
                  className={`min-h-14 min-w-0 rounded-[4px] border p-2.5 text-left cursor-pointer disabled:cursor-default ${
                    myMove === s.move ? 'border-[#e3b04b] bg-[#e3b04b] text-[#24110e]' : 'border-[rgba(244,234,214,0.14)] bg-[#24110e] text-[#f4ead6] hover:border-[#e3b04b]/70 disabled:opacity-50'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold">
                    {s.move === 'ultimate' && <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    <span className="truncate">{s.name}</span>
                  </span>
                  <span className="block text-[11px] opacity-85">{block ?? `${s.mpCost} MP, ${s.support ? 'hồi máu và khiên' : 'đòn mạnh'}`}</span>
                </button>
              );
            })}
          </div>
          <div className="flex min-h-10 items-center justify-between gap-3 text-xs text-[#cdb99c]">
            <span>{youReady ? 'Đã khóa lựa chọn, chờ đối thủ.' : 'Thua không mất nhân vật.'}</span>
            <button
              type="button"
              onClick={() => {
                if (!confirmQuit) return setConfirmQuit(true);
                setConfirmQuit(false);
                if (isLive) wsClient.send({ type: 'pvp:forfeit', roomId: live!.roomId });
                else finishDuel({ won: false, reason: 'Bạn đã bỏ cuộc.', gold: 0, rating: 0 });
              }}
              className="min-h-10 px-2 text-[#ff9a80] underline-offset-2 hover:underline cursor-pointer"
            >
              {confirmQuit ? 'Bấm lần nữa để bỏ cuộc' : 'Bỏ cuộc'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
