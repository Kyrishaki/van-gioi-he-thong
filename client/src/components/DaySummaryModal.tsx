import React from 'react';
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
      return <Flower2 className="h-3.5 w-3.5 stroke-[1.5]" />;
    case 'summer':
      return <Sun className="h-3.5 w-3.5 stroke-[1.5]" />;
    case 'autumn':
      return <Leaf className="h-3.5 w-3.5 stroke-[1.5]" />;
    case 'winter':
      return <Snowflake className="h-3.5 w-3.5 stroke-[1.5]" />;
  }
}

export const DaySummaryModal: React.FC = () => {
  const report = useGameStore((s) => s.daySummaryReport);
  const dismiss = useGameStore((s) => s.dismissDaySummaryReport);

  if (!report) return null;

  const isPassout = report.reason === 'passout';
  const seasonMeta = SEASON_META[report.nextSeason] ?? SEASON_META.spring;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="sys-panel grimoire-frame w-full max-w-md rounded-[16px] border border-[#d4a853]/45 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border ${
                isPassout
                  ? 'border-[#e5484d]/45 bg-[#e5484d]/10 text-[#f2a3a6]'
                  : 'border-[#d4a853]/45 bg-[#d4a853]/10 text-[#d4a853]'
              }`}
            >
              {isPassout ? <Moon className="h-5 w-5 stroke-[1.5]" /> : <Sun className="h-5 w-5 stroke-[1.5]" />}
            </div>
            <div>
              <div className="font-mono-num text-xs font-medium text-[#d4a853]">
                {isPassout ? 'Quá 02:00 đêm · Kiệt sức' : 'Bình minh ngày mới · 06:00 SA'}
              </div>
              <h2 className="font-fantasy font-serif text-lg font-semibold text-[#efe9de]">
                {isPassout ? 'Được đội cứu hộ đưa về thành' : 'Nhật ký tổng kết qua đêm'}
              </h2>
            </div>
          </div>
          <span
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-[rgba(239,233,222,0.14)] bg-[#262421] px-2.5 py-1 text-xs font-medium"
            style={{ color: seasonMeta.accent }}
          >
            <SeasonGlyph season={report.nextSeason} />
            <span>Mùa {seasonMeta.name}</span>
          </span>
        </div>

        <div className="grimoire-divider h-px w-full bg-[rgba(212,168,83,0.2)]" />

        {/* Calendar & Weather Ledger */}
        <div className="rounded-[12px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] px-4 py-3 text-xs space-y-2">
          <div className="flex items-center gap-1.5 text-[#9c958a]">
            <Calendar className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>{report.prevLabel}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-medium text-[#efe9de]">
            <ArrowRight className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
            <span>{report.nextLabel}</span>
            {report.seasonChanged && (
              <span className="rounded-[4px] border border-[#4cc38a]/35 bg-[#4cc38a]/15 px-1.5 py-0.5 text-[11px] text-[#4cc38a]">
                Sang mùa mới
              </span>
            )}
            {report.yearChanged && (
              <span className="rounded-[4px] border border-[#d4a853]/35 bg-[#d4a853]/15 px-1.5 py-0.5 text-[11px] text-[#d4a853]">
                Năm mới
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 pt-0.5 text-xs text-[#c4bdb2]">
            <CloudRain className="h-3.5 w-3.5 stroke-[1.5] text-[#5b9bd5]" />
            <span>
              Thời tiết hôm nay: <strong className="font-medium text-[#efe9de]">{report.nextWeather}</strong>
            </span>
          </div>
        </div>

        {isPassout && (report.rescueFeeGold > 0 || report.returnedToHub) && (
          <div className="flex items-start gap-2.5 rounded-[10px] border border-[#e5484d]/35 bg-[#e5484d]/10 p-3 text-xs text-[#f2a3a6]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.5]" />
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
          <div className="rounded-[10px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-3 space-y-1">
            <div className="text-[#9c958a]">Hồi phục sáng sớm</div>
            <div className="font-mono-num text-sm font-semibold text-[#4cc38a]">
              HP/MP {report.hpRestoredPct}%
            </div>
            <div className="font-mono-num text-xs text-[#c4bdb2]">
              Thể lực {report.staminaRestoredPct}%
            </div>
          </div>

          <div className="rounded-[10px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-3 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[#9c958a]">
              <Sprout className="h-3.5 w-3.5 stroke-[1.5] text-[#4cc38a]" />
              <span>Linh điền qua đêm</span>
            </div>
            <div className="font-mono-num text-sm font-semibold text-[#efe9de]">
              {report.cropsMatured > 0
                ? `${report.cropsMatured} cây đã chín`
                : report.cropsAutoWatered > 0
                  ? `${report.cropsAutoWatered} ô mưa tưới`
                  : 'Ổn định'}
            </div>
          </div>
        </div>

        {report.sleepCheatExp > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#d4a853]/35 bg-[#d4a853]/10 px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#d4a853]">
              <Sparkles className="h-4 w-4 stroke-[1.5]" />
              <span>Hệ thống cày cấp qua đêm</span>
            </span>
            <span className="font-mono-num inline-flex items-center gap-2.5 font-semibold text-[#d4a853]">
              <span>+{report.sleepCheatExp.toLocaleString()} EXP</span>
              <span className="inline-flex items-center gap-1 text-[#efe9de]">
                <Coins className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
                <span>+{report.sleepCheatGold.toLocaleString()} LT</span>
              </span>
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={dismiss}
          className="lg-btn-primary w-full inline-flex items-center justify-center gap-2 rounded-[10px] py-2.5 text-xs font-semibold cursor-pointer"
        >
          <Sun className="h-4 w-4 stroke-[1.5]" />
          <span className="font-mono-num">Bắt đầu ngày mới · 06:00 SA</span>
        </button>
      </div>
    </div>
  );
};
