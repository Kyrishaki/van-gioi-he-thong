import { CloudLightning, Crown, Map as MapIcon } from 'lucide-react';
import type { CharacterState } from '../../../shared/types';
import { ZONES } from '../../../shared/zones';
import {
  getExpToNextForLevel,
  getJourneyStage,
  getNextRealm,
  getRealmName,
  getTribulationInsight,
  isAwaitingTribulation,
  JOURNEY_STAGE_STAT_POINTS,
  JOURNEY_STAGES,
  SPIRIT_ZONE_EXP_BONUS,
  TRIBULATION_FAIL_EXP_LOSS,
} from '../../../shared/leveling';

interface JourneyCardProps {
  char: CharacterState;
  onTribulation: () => void;
  onOpenMap: () => void;
}

/** Tiến trình dài hạn: thanh kinh nghiệm, cảnh giới, chặng hành trình và nút độ kiếp. */
export function JourneyCard({ char, onTribulation, onOpenMap }: JourneyCardProps) {
  const need = getExpToNextForLevel(char.level);
  const pct = Math.min(100, (char.exp / need) * 100);
  const stage = getJourneyStage(char.level);
  const zone = ZONES[stage.zoneId];
  const inSpiritZone = char.currentZone === stage.zoneId;
  const cleared = (char.journeyClears ?? []).includes(stage.id);
  const nextRealm = getNextRealm(char.level);
  const awaiting = isAwaitingTribulation(char.level, char.exp);
  const insight = getTribulationInsight(char.tribulationFails);

  return (
    <div className="space-y-2.5 rounded-md bg-well px-3.5 py-3">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
          <span className="font-semibold text-ink">
            Cấp {char.level.toLocaleString()}, {getRealmName(char.level)}
          </span>
          <span className="font-mono-num text-2xs text-ink-2">
            {Math.min(char.exp, need).toLocaleString()}/{need.toLocaleString()} EXP ({pct.toFixed(1)}%)
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Kinh nghiệm"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-1.5 h-2 overflow-hidden rounded-full bg-line-2"
        >
          <div className="h-full rounded-full bg-gold transition-[width] duration-200" style={{ width: `${pct}%` }} />
        </div>
        {nextRealm && !awaiting && (
          <p className="mt-1 text-2xs text-ink-3">
            Đột phá {nextRealm.name} khi đầy kinh nghiệm cấp {(nextRealm.startLevel - 1).toLocaleString()}.
          </p>
        )}
      </div>

      {awaiting && nextRealm && (
        <div className="flex flex-wrap items-center gap-2.5 rounded-md bg-gold-wash px-3 py-2.5">
          <p className="min-w-0 flex-1 basis-52 text-xs text-gold-ink">
            <b className="font-semibold">Đã chạm bình cảnh.</b> Vượt thiên kiếp để lên {nextRealm.name}. Thua không mất mạng nhưng mất{' '}
            {Math.round(TRIBULATION_FAIL_EXP_LOSS * 100)}% thanh kinh nghiệm
            {insight > 0 && <>; kiếp này đã yếu đi {Math.round(insight * 100)}%</>}.
          </p>
          <button type="button" onClick={onTribulation} className="btn-seal inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm cursor-pointer max-sm:w-full max-sm:justify-center">
            <CloudLightning className="h-4 w-4" aria-hidden="true" />
            Độ kiếp
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-2xs text-ink-2">
        <span>
          <b className="font-semibold text-ink">{stage.tier.name}</b>, chặng {stage.id}/{JOURNEY_STAGES.length} (cấp{' '}
          {stage.startLevel.toLocaleString()} tới {stage.endLevel.toLocaleString()}). {stage.tier.trait}.
        </span>
        {inSpiritZone ? (
          <span className="text-jade-ink">Đang ở vùng tụ linh, +{Math.round(SPIRIT_ZONE_EXP_BONUS * 100)}% EXP</span>
        ) : (
          <button type="button" onClick={onOpenMap} className="inline-flex items-center gap-1 text-azure-ink underline cursor-pointer">
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Vùng tụ linh: {zone.name}, +{Math.round(SPIRIT_ZONE_EXP_BONUS * 100)}% EXP
          </button>
        )}
        <span className={`inline-flex items-center gap-1 ${cleared ? 'text-jade-ink' : ''}`}>
          <Crown className="h-3.5 w-3.5" aria-hidden="true" />
          {cleared ? 'Đã hạ trùm trấn giới' : `Hạ Boss vùng tại ${zone.name}: +${JOURNEY_STAGE_STAT_POINTS} điểm chỉ số và một rương`}
        </span>
      </div>
    </div>
  );
}
