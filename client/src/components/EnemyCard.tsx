import React from 'react';
import { Droplets, FlaskConical, Footprints, Shield, Swords, Zap } from 'lucide-react';
import { ENEMY_INTENT_META, type NumericEnemy, type NumericEnemyStatus } from '../../../shared/numericCombat';
import { BOSS_KITS } from '../../../shared/playstyles';
import { RankBadge } from './RankBadge';

const STATUS_META: Record<NumericEnemyStatus['kind'], { label: string; cls: string; tip: string }> = {
  burn: { label: 'Cháy', cls: 'text-[#ffb08a]', tip: 'Mất máu mỗi lượt. Gặp độc sẽ phát nổ.' },
  poison: { label: 'Độc', cls: 'text-[#b9d98a]', tip: 'Mất máu mỗi lượt. Gặp lửa sẽ phát nổ.' },
  bleed: { label: 'Chảy máu', cls: 'text-[#ff9a80]', tip: 'Đánh thường gây thêm 25%.' },
  stun: { label: 'Choáng', cls: 'text-[#f0cb78]', tip: 'Mất lượt và chịu thêm 20% sát thương.' },
  slow: { label: 'Chậm', cls: 'text-[#a9cbe2]', tip: 'Đòn kế tiếp chắc chắn bạo kích. Địch đánh yếu đi 25%.' },
};

const IntentIcon: React.FC<{ kind: string }> = ({ kind }) => {
  const cls = 'h-3.5 w-3.5 shrink-0 stroke-[1.6]';
  switch (kind) {
    case 'heavy': return <Zap className={cls} aria-hidden="true" />;
    case 'bleed_claw': return <Droplets className={cls} aria-hidden="true" />;
    case 'poison_spit': return <FlaskConical className={cls} aria-hidden="true" />;
    case 'guard': return <Shield className={cls} aria-hidden="true" />;
    case 'charge': return <Footprints className={cls} aria-hidden="true" />;
    default: return <Swords className={cls} aria-hidden="true" />;
  }
};

/** True when guarding this turn clearly pays off. */
export function shouldGuardAgainst(e: NumericEnemy): boolean {
  return e.hp > 0 && (e.intent === 'heavy' || e.intent === 'charge' || Boolean(e.judgementArmed) || e.chargeTurns === 1);
}

export const EnemyCard: React.FC<{ enemy: NumericEnemy; selected: boolean; onSelect: () => void }> = ({ enemy: e, selected, onSelect }) => {
  const hpPct = Math.max(0, Math.min(100, (e.hp / Math.max(1, e.maxHp)) * 100));
  const kit = e.bossKit ? BOSS_KITS[e.bossKit] : null;
  const warn = e.judgementArmed
    ? 'Sét sắp giáng xuống bạn. Hãy Thủ!'
    : e.chargeTurns
      ? `Tụ hỏa, còn ${e.chargeTurns} lượt. Phá lá chắn để ngắt!`
      : null;
  const strong = shouldGuardAgainst(e);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full rounded-[4px] border p-3 text-left cursor-pointer ${
        selected ? 'border-[#e3b04b] bg-[#40231c]' : 'border-[rgba(244,234,214,0.12)] bg-[#24110e] hover:border-[rgba(244,234,214,0.3)]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 text-sm font-semibold leading-snug text-[#f4ead6]">
          {e.name} <span className="font-mono-num text-xs font-normal text-[#cdb99c]">cấp {e.level}</span>
        </span>
        <RankBadge rank={e.rank} size="sm" />
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div className="h-2.5 flex-1 overflow-hidden rounded-[2px] bg-[#140806]">
          <div className="h-full bg-[#c53a24] transition-[width] duration-200" style={{ width: `${hpPct}%` }} />
        </div>
        <span className="font-mono-num text-[11px] text-[#e3d3ba]">{Math.round(e.hp).toLocaleString()}</span>
      </div>
      {Boolean(e.barrier && e.barrierMax) && (
        <div className="mt-1 h-1.5 overflow-hidden rounded-[2px] bg-[#140806]" title={`Lá chắn ${Math.round(e.barrier!)}`}>
          <div className="h-full bg-[#6d9fc4]" style={{ width: `${(e.barrier! / e.barrierMax!) * 100}%` }} />
        </div>
      )}

      <div className={`mt-2 flex items-center gap-1.5 text-xs ${strong ? 'font-semibold text-[#ff9a80]' : 'text-[#f0cb78]'}`}>
        <IntentIcon kind={e.intent} />
        <span>{ENEMY_INTENT_META[e.intent].label}</span>
      </div>

      {(e.statuses.length > 0 || Boolean(e.armorPlates)) && (
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
          {e.statuses.map((s) => (
            <span key={s.kind} className={STATUS_META[s.kind].cls} title={STATUS_META[s.kind].tip}>
              {STATUS_META[s.kind].label} {s.turns} lượt
            </span>
          ))}
          {Boolean(e.armorPlates) && <span className="text-[#cdb99c]">Còn {e.armorPlates} lớp giáp</span>}
        </div>
      )}
      {warn && <div className="mt-2 rounded-[3px] bg-[#c53a24] px-2 py-1 text-xs font-semibold text-[#fff6e6]">{warn}</div>}
      {kit && !warn && (
        <div className="mt-1.5 text-[11px] leading-snug text-[#cdb99c]">
          <b className="text-[#f0cb78]">{kit.name}.</b> {kit.hint}
        </div>
      )}
    </button>
  );
};
