import React from 'react';
import { Moon, Sparkles, Sun, Trophy } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="sys-panel w-full max-w-md rounded-[16px] border border-[#d4a853]/55 p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#d4a853]/50 bg-[#d4a853]/15 text-[#d4a853]">
              {report.isSleepCheatSystem ? <Sparkles className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </div>
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#d4a853]">
                {report.isSleepCheatSystem ? 'Báo Cáo Cheat Đi Ngủ Offline' : 'Báo Cáo Nghỉ Ngơi Offline'}
              </div>
              <h2 className="text-base font-bold text-[#efe9de]">{report.cheatTitle}</h2>
            </div>
          </div>
          <span className="font-mono-num rounded-[6px] border border-[rgba(239,233,222,0.12)] bg-[#262421] px-2.5 py-1 text-xs font-medium text-[#efe9de]">
            {formatSleepDuration(report.elapsedSec)}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[#aaa398]">
          {report.isSleepCheatSystem
            ? 'Trong lúc bạn rời máy đi ngủ, Hệ Thống vẫn âm thầm cày cấp, thu thập Linh Thạch và đột phá kinh mạch thay cho bạn!'
            : 'Nhân vật của bạn đã được nghỉ ngơi trong thời gian rời game, hồi phục sinh lực và tích lũy một phần tu vi.'}
        </p>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-[10px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-3">
            <div className="text-[#8a847a]">Kinh nghiệm (EXP)</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-[#d4a853]">
              +{report.expGain.toLocaleString()}
            </div>
            {report.levelsEstimated > 0 && (
              <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#4cc38a]">
                <Trophy className="h-3 w-3" /> Dự kiến +{report.levelsEstimated} Cấp!
              </div>
            )}
          </div>

          <div className="rounded-[10px] border border-[rgba(239,233,222,0.1)] bg-[#1c1a18] p-3">
            <div className="text-[#8a847a]">Linh Thạch & Điểm</div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-[#efe9de]">
              +{report.goldGain.toLocaleString()} LT
            </div>
            <div className="mt-0.5 text-[11px] text-[#aaa398]">
              +{report.idlePointsGain} Điểm Tu Vi • Full HP/MP
            </div>
          </div>
        </div>

        {statEntries.length > 0 && (
          <div className="rounded-[10px] border border-[#4cc38a]/35 bg-[#4cc38a]/10 p-3">
            <div className="mb-1.5 text-[11px] font-semibold text-[#4cc38a]">
              Đột Phá Chỉ Số Vĩnh Viễn Khi Ngủ:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {statEntries.map(([k, v]) => (
                <span
                  key={k}
                  className="font-mono-num rounded-[6px] border border-[#4cc38a]/40 bg-[#12110f]/80 px-2 py-0.5 text-xs font-bold text-[#4cc38a]"
                >
                  +{v} {STAT_META[k]?.short ?? k.toUpperCase()}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={claim}
            className="lg-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-[10px] py-2.5 text-xs font-bold cursor-pointer"
          >
            <Sun className="h-4 w-4" />
            <span>Nhận Toàn Bộ EXP & Thức Dậy</span>
          </button>
          <button
            onClick={dismiss}
            className="lg-btn-ghost rounded-[10px] px-3 py-2.5 text-xs font-medium cursor-pointer"
          >
            Để sau
          </button>
        </div>
      </div>
    </div>
  );
};
