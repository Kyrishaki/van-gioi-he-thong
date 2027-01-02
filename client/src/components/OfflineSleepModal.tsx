import React from 'react';
import { Clock, Coins, Moon, Sparkles, Sun, TrendingUp, Trophy } from 'lucide-react';
import { STAT_META } from '../../../shared/stats';
import type { StatKey } from '../../../shared/types';
import { useGameStore } from '../store/useGameStore';

function formatSleepDuration(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h} giờ ${m} phút`;
  if (m > 0) return `${m} phút ${s} giây`;
  return `${s} giây`;
}

export const OfflineSleepModal: React.FC = () => {
  const report = useGameStore((s) => s.offlineSleepReport);
  const char = useGameStore((s) => s.character);
  const claim = useGameStore((s) => s.claimOfflineSleepReward);
  const dismiss = useGameStore((s) => s.dismissOfflineSleepReport);

  if (!report || !char) return null;

  const statEntries = Object.entries(report.statGains) as Array<[StatKey, number]>;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
      <div className="sys-panel grimoire-frame w-full max-w-md rounded-lg border border-gold/70 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-gold/70 bg-gold-wash text-gold-ink">
              {report.isSleepCheatSystem ? (
                <Sparkles className="h-5 w-5 stroke-2" />
              ) : (
                <Moon className="h-5 w-5 stroke-2" />
              )}
            </div>
            <div>
              <div className="text-xs font-medium text-gold-ink">
                {report.isSleepCheatSystem ? 'Nhật ký tu luyện lúc ngủ' : 'Nhật ký nghỉ ngơi ngoại tuyến'}
              </div>
              <h2 className="font-fantasy font-serif text-lg font-semibold text-ink">
                {report.cheatTitle}
              </h2>
            </div>
          </div>
          <span className="font-mono-num inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-raise px-2.5 py-1 text-xs font-medium text-ink">
            <Clock className="h-3.5 w-3.5 stroke-2 text-ink-3" />
            <span>{formatSleepDuration(report.elapsedSec)}</span>
          </span>
        </div>

        <div className="grimoire-divider h-px w-full bg-gold-wash" />

        <p className="text-xs leading-relaxed text-ink-2">
          {report.isSleepCheatSystem
            ? 'Trong thời gian bạn nghỉ ngơi, Hệ Thống vẫn tự động tu luyện, thu thập Linh Thạch và điều hòa kinh mạch thay cho bạn.'
            : 'Nhân vật đã được nghỉ ngơi trong thời gian rời game, hồi phục sinh lực và tích lũy một phần tu vi.'}
        </p>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-md border border-line bg-panel p-3 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-ink-3">
              <TrendingUp className="h-3.5 w-3.5 stroke-2 text-gold-ink" />
              <span>Kinh nghiệm (EXP)</span>
            </div>
            <div className="font-mono-num text-lg font-semibold text-gold-ink">
              +{report.expGain.toLocaleString()}
            </div>
            {report.levelsEstimated > 0 && (
              <div className="font-mono-num inline-flex items-center gap-1 text-2xs font-medium text-jade-ink">
                <Trophy className="h-3.5 w-3.5 stroke-2" />
                <span>Dự kiến +{report.levelsEstimated} cấp</span>
              </div>
            )}
          </div>

          <div className="rounded-md border border-line bg-panel p-3 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-ink-3">
              <Coins className="h-3.5 w-3.5 stroke-2 text-gold-ink" />
              <span>Linh thạch & Tu vi</span>
            </div>
            <div className="font-mono-num text-lg font-semibold text-ink">
              +{report.goldGain.toLocaleString()} LT
            </div>
            <div className="font-mono-num text-2xs text-ink-2">
              +{report.idlePointsGain.toLocaleString()} Điểm tu vi · Đầy HP/MP
            </div>
          </div>
        </div>

        {statEntries.length > 0 && (
          <div className="rounded-md border border-jade/40 bg-jade-wash p-3 space-y-2">
            <div className="text-xs font-medium text-jade-ink">
              Đột phá chỉ số vĩnh viễn khi ngủ
            </div>
            <div className="flex flex-wrap gap-1.5">
              {statEntries.map(([k, v]) => (
                <span
                  key={k}
                  className="font-mono-num rounded-sm border border-jade/40 bg-panel px-2 py-0.5 text-xs font-medium text-jade-ink"
                >
                  +{v} {STAT_META[k]?.short ?? k.toUpperCase()}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={claim}
            className="lg-btn-primary flex-1 inline-flex items-center justify-center gap-2 rounded-md py-2.5 text-xs font-semibold cursor-pointer"
          >
            <Sun className="h-4 w-4 stroke-2" />
            <span>Nhận toàn bộ EXP & thức dậy</span>
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="lg-btn-ghost rounded-md px-3.5 py-2.5 text-xs font-medium cursor-pointer"
          >
            Để sau
          </button>
        </div>
      </div>
    </div>
  );
};
