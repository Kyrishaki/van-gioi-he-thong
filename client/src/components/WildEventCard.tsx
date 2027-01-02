import React from 'react';
import { ArrowRight, Swords } from 'lucide-react';
import {
  describeKarma,
  getChoiceBlock,
  getChoiceChance,
  getStaticItemName,
  getWildStory,
  type WildChoice,
  type WildChoiceResult,
  type WildEventDef,
} from '../../../shared/wildEvents';
import type { CharacterState, StatKey } from '../../../shared/types';

const STAT_LABEL: Partial<Record<StatKey, string>> = {
  atk: 'Sức mạnh', vit: 'Thể chất', int: 'Trí tuệ', agi: 'Nhanh nhẹn', luk: 'May mắn', cha: 'Sức hút', def: 'Phòng thủ',
};

interface Props {
  char: CharacterState;
  event: WildEventDef;
  result: WildChoiceResult | null;
  onChoose: (choice: WildChoice) => void;
  onContinue: () => void;
}

function describeGains(r: WildChoiceResult): Array<{ text: string; good: boolean }> {
  const o = r.outcome;
  const out: Array<{ text: string; good: boolean }> = [];
  const signed = (v: number | undefined, unit: string) => {
    if (v) out.push({ text: `${v > 0 ? '+' : ''}${v}% ${unit}`, good: v > 0 });
  };
  if (r.gold) out.push({ text: `${r.gold > 0 ? '+' : ''}${r.gold} Linh Thạch`, good: r.gold > 0 });
  signed(o.expPct, 'kinh nghiệm');
  signed(o.hpPct, 'máu');
  signed(o.mpPct, 'năng lượng');
  signed(o.staminaPct, 'thể lực');
  if (o.statPoints) out.push({ text: `+${o.statPoints} điểm thuộc tính`, good: true });
  r.items.forEach((i) => out.push({ text: `${i.quantity} ${i.name}`, good: true }));
  if (o.karma) out.push({ text: o.karma > 0 ? 'Tiếng thơm lan xa' : 'Mang thêm tiếng xấu', good: o.karma > 0 });
  return out;
}

/** A road encounter: read it, pick one way through, live with the result. */
export const WildEventCard: React.FC<Props> = ({ char, event, result, onChoose, onContinue }) => {
  const story = getWildStory(char);
  return (
    <section aria-label="Sự kiện trên đường" aria-live="polite" className="rounded-[6px] border border-[#e3b04b]/35 bg-[#311914] p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="font-display text-xl text-[#f4ead6]">{event.title}</h2>
        <span className="text-[11px] text-[#cdb99c]">Danh tiếng: {describeKarma(story.karma)}</span>
      </div>
      <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[#e3d3ba]">{result ? result.outcome.text : event.text}</p>

      {result ? (
        <div className="mt-4 space-y-4">
          {result.chance !== null && (
            <p className="text-xs text-[#cdb99c]">
              Gieo được {result.rolled}, cần từ {result.chance} trở xuống:{' '}
              <b className={result.success ? 'text-[#8fd6b4]' : 'text-[#ff9a80]'}>{result.success ? 'thành công' : 'thất bại'}</b>
            </p>
          )}
          {describeGains(result).length > 0 && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {describeGains(result).map((g) => (
                <li key={g.text} className={g.good ? 'text-[#8fd6b4]' : 'text-[#ff9a80]'}>{g.text}</li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={onContinue}
            className={`inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[4px] px-6 text-sm font-semibold cursor-pointer sm:w-auto ${
              result.outcome.fight ? 'bg-[#c53a24] text-[#fff6e6] hover:bg-[#d54a33]' : 'bg-[#e3b04b] text-[#24110e] hover:bg-[#efc163]'
            }`}
          >
            {result.outcome.fight ? <Swords className="h-4 w-4" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
            {result.outcome.fight ? 'Vào trận' : 'Đi tiếp'}
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {event.choices.map((c) => {
            const chance = getChoiceChance(char, c);
            const block = getChoiceBlock(char, c);
            const cost = [
              c.costGold ? `${c.costGold} Linh Thạch` : '',
              c.costItem ? `${c.costItem[1]} ${getStaticItemName(c.costItem[0])}` : '',
            ].filter(Boolean).join(' và ');
            return (
              <button
                key={c.id}
                type="button"
                disabled={Boolean(block)}
                onClick={() => onChoose(c)}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[4px] border border-[rgba(244,234,214,0.14)] bg-[#24110e] px-4 py-2.5 text-left hover:border-[#e3b04b]/70 disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-[#f4ead6]">{c.label}</span>
                  {(block || cost) && (
                    <span className={`block text-xs ${block ? 'text-[#ff9a80]' : 'text-[#cdb99c]'}`}>{block ?? `Mất ${cost}`}</span>
                  )}
                </span>
                {chance !== null && (
                  <span className="shrink-0 text-right">
                    <span className={`font-mono-num block text-sm font-semibold ${chance >= 65 ? 'text-[#8fd6b4]' : chance >= 40 ? 'text-[#f0cb78]' : 'text-[#ff9a80]'}`}>
                      {chance}%
                    </span>
                    {c.stat && <span className="block text-[11px] text-[#cdb99c]">{STAT_LABEL[c.stat] ?? c.stat}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
