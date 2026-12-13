import React from 'react';
import { AlertTriangle, CloudRain, Coins, Moon, Sparkles, Sprout, Sun } from 'lucide-react';
import { SEASON_META } from '../../../shared/timeSystem';
import { useGameStore } from '../store/useGameStore';

export const DaySummaryModal: React.FC = () => {
  const report = useGameStore((s) => s.daySummaryReport);
  const dismiss = useGameStore((s) => s.dismissDaySummaryReport);

  if (!report) return null;

  const isPassout = report.reason === 'passout';
  const seasonMeta = SEASON_META[report.nextSeason] ?? SEASON_META.spring;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="sys-panel w-full max-w-md rounded-[16px] border border-[#d4a853]/55 p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-[10px] border ${
                isPassout
                  ? 'border-[#e5484d]/50 bg-[#e5484d]/15 text-[#f2a3a6]'
                  : 'border-[#d4a853]/50 bg-[#d4a853]/15 text-[#d4a853]'
              }`}
            >
              {isPassout ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#d4a853]">
                {isPassout ? 'Quá 02:00 ĐÊM · Ngất Xỉu' : 'Bình Minh Ngày Mới · 06:00 SA'}
              </div>
              <h2 className="text-base font-bold text-[#efe9de]">
                {isPassout ? 'Được Đội Cứu Hộ Đưa Về Thành' : 'Tổng Kết Qua Đêm'}
              </h2>
            </div>
          </div>
          <span
            className="rounded-[6px] border border-[rgba(239,233,222,0.14)] bg-[#262421] px-2.5 py-1 text-xs font-semibold"
            style={{ color: seasonMeta.accent }}
          >
            {seasonMeta.icon} Mùa {seasonMeta.name}
          </span>
        </div>

        <div className="rounded-[10px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] px-3.5 py-2.5 text-xs space-y-1">
          <div className="text-[#8a847a]">{report.prevLabel}</div>
          <div className="flex flex-wrap items-center gap-2 font-semibold text-[#efe9de]">
            <span>→ {report.nextLabel}</span>
            {report.seasonChanged && (
              <span className="rounded bg-[#4cc38a]/20 px-1.5 py-0.5 text-[10px] text-[#4cc38a]">
                Sang Mùa Mới!
              </span>
            )}
            {report.yearChanged && (
              <span className="rounded bg-[#d4a853]/20 px-1.5 py-0.5 text-[10px] text-[#fde68a]">
                Năm Mới!
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 pt-1 text-[11px] text-[#aaa398]">
            <CloudRain className="h-3.5 w-3.5 text-[#7dd3fc]" />
            <span>
              Thời tiết hôm nay: <strong className="text-[#efe9de]">{report.nextWeather}</strong>
            </span>
          </div>
        </div>

        {isPassout && (report.rescueFeeGold > 0 || report.returnedToHub) && (
          <div className="flex items-start gap-2 rounded-[10px] border border-[#e5484d]/40 bg-[#e5484d]/10 p-3 text-xs text-[#f2a3a6]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              Bạn thức quá 02:00 sáng ngoài hoang dã nên kiệt sức ngất xỉu. Đội tuần tra Thành Trì đã đưa bạn về an toàn
              {report.rescueFeeGold > 0 ? ` (Phí cứu hộ: -${report.rescueFeeGold.toLocaleString()} LT)` : ''}.
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-[10px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-3">
            <div className="text-[#8a847a]">Hồi Phục Sáng Sớm</div>
            <div className="font-mono-num mt-1 text-sm font-bold text-[#4cc38a]">
              HP/MP {report.hpRestoredPct}% · Thể Lực {report.staminaRestoredPct}%
            </div>
          </div>

          <div className="rounded-[10px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-3">
            <div className="inline-flex items-center gap-1 text-[#8a847a]">
              <Sprout className="h-3.5 w-3.5 text-[#4cc38a]" />
              <span>Linh Điền Qua Đêm</span>
            </div>
            <div className="font-mono-num mt-1 text-sm font-bold text-[#efe9de]">
              {report.cropsMatured > 0
                ? `${report.cropsMatured} cây đã chín`
                : report.cropsAutoWatered > 0
                  ? `${report.cropsAutoWatered} ô mưa tưới`
                  : 'Ổn định'}
            </div>
          </div>
        </div>

        {report.sleepCheatExp > 0 && (
          <div className="flex items-center justify-between rounded-[10px] border border-[#d4a853]/40 bg-[#d4a853]/10 px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#fde68a]">
              <Sparkles className="h-4 w-4 text-[#d4a853]" />
              Hệ Thống Ngủ Hack Cấp Qua Đêm
            </span>
            <span className="font-mono-num inline-flex items-center gap-2 font-bold text-[#d4a853]">
              <span>+{report.sleepCheatExp.toLocaleString()} EXP</span>
              <span className="inline-flex items-center gap-0.5 text-[#efe9de]">
                <Coins className="h-3.5 w-3.5 text-[#d4a853]" />+{report.sleepCheatGold.toLocaleString()} LT
              </span>
            </span>
          </div>
        )}

        <button
          onClick={dismiss}
          className="lg-btn-primary w-full inline-flex items-center justify-center gap-1.5 rounded-[10px] py-2.5 text-xs font-bold cursor-pointer"
        >
          <Sun className="h-4 w-4" />
          <span>Bắt Đầu Ngày Mới (06:00 SA)</span>
        </button>
      </div>
    </div>
  );
};
