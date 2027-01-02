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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140806]/85 p-4 backdrop-blur-sm">
      <div className="sys-panel grimoire-frame w-full max-w-md rounded-[6px] border border-[#e3b04b]/45 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border border-[#e3b04b]/45 bg-[#e3b04b]/10 text-[#e3b04b]">
              {report.isSleepCheatSystem ? (
                <Sparkles className="h-5 w-5 stroke-[1.5]" />
              ) : (
                <Moon className="h-5 w-5 stroke-[1.5]" />
              )}
            </div>
            <div>
              <div className="text-xs font-medium text-[#e3b04b]">
                {report.isSleepCheatSystem ? 'Nhật ký tu luyện lúc ngủ' : 'Nhật ký nghỉ ngơi ngoại tuyến'}
              </div>
              <h2 className="font-fantasy font-serif text-lg font-semibold text-[#f4ead6]">
                {report.cheatTitle}
              </h2>
            </div>
          </div>
          <span className="font-mono-num inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border border-[rgba(244,234,214,0.12)] bg-[#40231c] px-2.5 py-1 text-xs font-medium text-[#f4ead6]">
            <Clock className="h-3.5 w-3.5 stroke-[1.5] text-[#bda68a]" />
            <span>{formatSleepDuration(report.elapsedSec)}</span>
          </span>
        </div>

        <div className="grimoire-divider h-px w-full bg-[rgba(227,176,75,0.2)]" />

        <p className="text-xs leading-relaxed text-[#cdb99c]">
          {report.isSleepCheatSystem
            ? 'Trong thời gian bạn nghỉ ngơi, Hệ Thống vẫn tự động tu luyện, thu thập Linh Thạch và điều hòa kinh mạch thay cho bạn.'
            : 'Nhân vật đã được nghỉ ngơi trong thời gian rời game, hồi phục sinh lực và tích lũy một phần tu vi.'}
        </p>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-[6px] border border-[rgba(244,234,214,0.1)] bg-[#311914] p-3 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[#bda68a]">
              <TrendingUp className="h-3.5 w-3.5 stroke-[1.5] text-[#e3b04b]" />
              <span>Kinh nghiệm (EXP)</span>
            </div>
            <div className="font-mono-num text-lg font-semibold text-[#e3b04b]">
              +{report.expGain.toLocaleString()}
            </div>
            {report.levelsEstimated > 0 && (
              <div className="font-mono-num inline-flex items-center gap-1 text-[11px] font-medium text-[#8fd6b4]">
                <Trophy className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Dự kiến +{report.levelsEstimated} cấp</span>
              </div>
            )}
          </div>

          <div className="rounded-[6px] border border-[rgba(244,234,214,0.1)] bg-[#311914] p-3 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[#bda68a]">
              <Coins className="h-3.5 w-3.5 stroke-[1.5] text-[#e3b04b]" />
              <span>Linh thạch & Tu vi</span>
            </div>
            <div className="font-mono-num text-lg font-semibold text-[#f4ead6]">
              +{report.goldGain.toLocaleString()} LT
            </div>
            <div className="font-mono-num text-[11px] text-[#cdb99c]">
              +{report.idlePointsGain.toLocaleString()} Điểm tu vi · Đầy HP/MP
            </div>
          </div>
        </div>

        {statEntries.length > 0 && (
          <div className="rounded-[6px] border border-[#62b894]/35 bg-[#62b894]/10 p-3 space-y-2">
            <div className="text-xs font-medium text-[#8fd6b4]">
              Đột phá chỉ số vĩnh viễn khi ngủ
            </div>
            <div className="flex flex-wrap gap-1.5">
              {statEntries.map(([k, v]) => (
                <span
                  key={k}
                  className="font-mono-num rounded-[6px] border border-[#62b894]/35 bg-[#2b1511] px-2 py-0.5 text-xs font-medium text-[#8fd6b4]"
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
            className="lg-btn-primary flex-1 inline-flex items-center justify-center gap-2 rounded-[6px] py-2.5 text-xs font-semibold cursor-pointer"
          >
            <Sun className="h-4 w-4 stroke-[1.5]" />
            <span>Nhận toàn bộ EXP & thức dậy</span>
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="lg-btn-ghost rounded-[6px] px-3.5 py-2.5 text-xs font-medium cursor-pointer"
          >
            Để sau
          </button>
        </div>
      </div>
    </div>
  );
};
