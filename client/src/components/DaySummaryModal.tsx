import React from 'react';
import { inkOf } from '../utils/tone';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CloudRain,
  Coins,
  Flower2,
  Leaf,
  Moon,
  Snowflake,
  Sparkles,
  Sprout,
  Sun,
} from 'lucide-react';
import { SEASON_META } from '../../../shared/timeSystem';
import type { SeasonId } from '../../../shared/types';
import { useGameStore } from '../store/useGameStore';

function SeasonGlyph({ season }: { season: SeasonId }) {
  switch (season) {
    case 'spring':
      return <Flower2 className="h-3.5 w-3.5 stroke-2" />;
    case 'summer':
      return <Sun className="h-3.5 w-3.5 stroke-2" />;
    case 'autumn':
      return <Leaf className="h-3.5 w-3.5 stroke-2" />;
    case 'winter':
      return <Snowflake className="h-3.5 w-3.5 stroke-2" />;
  }
}

export const DaySummaryModal: React.FC = () => {
  const report = useGameStore((s) => s.daySummaryReport);
  const dismiss = useGameStore((s) => s.dismissDaySummaryReport);

  if (!report) return null;

  const isPassout = report.reason === 'passout';
  const seasonMeta = SEASON_META[report.nextSeason] ?? SEASON_META.spring;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
      <div className="sys-panel grimoire-frame w-full max-w-md rounded-lg border border-gold/70 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border ${
                isPassout
                  ? 'border-cinnabar/70 bg-cinnabar-wash text-cinnabar-ink'
                  : 'border-gold/70 bg-gold-wash text-gold-ink'
              }`}
            >
              {isPassout ? <Moon className="h-5 w-5 stroke-2" /> : <Sun className="h-5 w-5 stroke-2" />}
            </div>
            <div>
              <div className="font-mono-num text-xs font-medium text-gold-ink">
                {isPassout ? 'Quá 02:00 đêm · Kiệt sức' : 'Bình minh ngày mới · 06:00 SA'}
              </div>
              <h2 className="font-fantasy font-serif text-lg font-semibold text-ink">
                {isPassout ? 'Được đội cứu hộ đưa về thành' : 'Nhật ký tổng kết qua đêm'}
              </h2>
            </div>
          </div>
          <span
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-line bg-raise px-2.5 py-1 text-xs font-medium"
            style={{ color: inkOf(seasonMeta.accent) }}
          >
            <SeasonGlyph season={report.nextSeason} />
            <span>Mùa {seasonMeta.name}</span>
          </span>
        </div>

        <div className="grimoire-divider h-px w-full bg-gold-wash" />

        {/* Calendar & Weather Ledger */}
        <div className="rounded-lg border border-line bg-panel px-4 py-3 text-xs space-y-2">
          <div className="flex items-center gap-1.5 text-ink-3">
            <Calendar className="h-3.5 w-3.5 stroke-2" />
            <span>{report.prevLabel}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-medium text-ink">
            <ArrowRight className="h-3.5 w-3.5 stroke-2 text-gold-ink" />
            <span>{report.nextLabel}</span>
            {report.seasonChanged && (
              <span className="rounded-sm border border-jade/40 bg-jade-wash px-1.5 py-0.5 text-2xs text-jade-ink">
                Sang mùa mới
              </span>
            )}
            {report.yearChanged && (
              <span className="rounded-sm border border-gold/40 bg-gold-wash px-1.5 py-0.5 text-2xs text-gold-ink">
                Năm mới
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 pt-0.5 text-xs text-ink-2">
            <CloudRain className="h-3.5 w-3.5 stroke-2 text-azure-ink" />
            <span>
              Thời tiết hôm nay: <strong className="font-medium text-ink">{report.nextWeather}</strong>
            </span>
          </div>
        </div>

        {isPassout && (report.rescueFeeGold > 0 || report.returnedToHub) && (
          <div className="flex items-start gap-2.5 rounded-md border border-cinnabar/40 bg-cinnabar-wash p-3 text-xs text-cinnabar-ink">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 stroke-2" />
            <div className="leading-relaxed">
              Bạn thức quá <span className="font-mono-num">02:00</span> sáng ngoài hoang dã nên kiệt sức ngất xỉu. Đội tuần tra Thành Trì đã đưa bạn về an toàn
              {report.rescueFeeGold > 0 ? (
                <>
                  {' '}
                  (<span className="font-mono-num">-{report.rescueFeeGold.toLocaleString()} LT</span> phí cứu hộ)
                </>
              ) : null}
              .
            </div>
          </div>
        )}

        {/* Recovery & Farm Metrics */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-md border border-line bg-panel p-3 space-y-1">
            <div className="text-ink-3">Hồi phục sáng sớm</div>
            <div className="font-mono-num text-sm font-semibold text-jade-ink">
              HP/MP {report.hpRestoredPct}%
            </div>
            <div className="font-mono-num text-xs text-ink-2">
              Thể lực {report.staminaRestoredPct}%
            </div>
          </div>

          <div className="rounded-md border border-line bg-panel p-3 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-ink-3">
              <Sprout className="h-3.5 w-3.5 stroke-2 text-jade-ink" />
              <span>Linh điền qua đêm</span>
            </div>
            <div className="font-mono-num text-sm font-semibold text-ink">
              {report.cropsMatured > 0
                ? `${report.cropsMatured} cây đã chín`
                : report.cropsAutoWatered > 0
                  ? `${report.cropsAutoWatered} ô mưa tưới`
                  : 'Ổn định'}
            </div>
          </div>
        </div>

        {report.sleepCheatExp > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gold/40 bg-gold-wash px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-gold-ink">
              <Sparkles className="h-4 w-4 stroke-2" />
              <span>Hệ thống cày cấp qua đêm</span>
            </span>
            <span className="font-mono-num inline-flex items-center gap-2.5 font-semibold text-gold-ink">
              <span>+{report.sleepCheatExp.toLocaleString()} EXP</span>
              <span className="inline-flex items-center gap-1 text-ink">
                <Coins className="h-3.5 w-3.5 stroke-2 text-gold-ink" />
                <span>+{report.sleepCheatGold.toLocaleString()} LT</span>
              </span>
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={dismiss}
          className="lg-btn-primary w-full inline-flex items-center justify-center gap-2 rounded-md py-2.5 text-xs font-semibold cursor-pointer"
        >
          <Sun className="h-4 w-4 stroke-2" />
          <span className="font-mono-num">Bắt đầu ngày mới · 06:00 SA</span>
        </button>
      </div>
    </div>
  );
};
