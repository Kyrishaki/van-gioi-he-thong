import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Coins, Skull, Sparkles, X } from 'lucide-react';
import { getAllRngTierReports, getCoinFlipStats, type RngCategoryId } from '../../../shared/rngStats';
import { RANK_META } from '../../../shared/ranks';
import { RankBadge } from './RankBadge';

interface Props {
  open: boolean;
  onClose: () => void;
  initialTab?: 'all' | RngCategoryId | 'coins';
}

export const RngStatsModal: React.FC<Props> = ({ open, onClose, initialTab = 'all' }) => {
  const [tab, setTab] = useState<'all' | RngCategoryId | 'coins'>(initialTab);
  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);
  const reports = useMemo(() => getAllRngTierReports(), []);
  const coinStats = useMemo(() => getCoinFlipStats(), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const visibleReports =
    tab === 'all' ? reports : reports.filter((r) => r.id === tab);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="sys-panel sys-panel-gold sys-unfold relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[6px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-cyan-400/40 bg-cyan-500/15">
              <BarChart3 className="h-5 w-5 text-cyan-300" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#f4ead6]">
                Thống Kê Tỉ Lệ Tier (F → SSS)
              </h2>
              <p className="text-xs text-slate-400">
                Xác suất rơi từng hạng trong các mục ngẫu nhiên
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="lg-btn-ghost rounded-[4px] p-2 text-slate-300 hover:text-[#f4ead6] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
        {/* KPI Banner */}
        <div className="grid gap-2.5 sm:grid-cols-4 text-xs">
          <div className="lg-card rounded-[6px] p-3 border-slate-500/40">
            <div className="text-[11px] text-slate-400">Tier F (Phế Vật)</div>
            <div className="mt-1 text-xl font-extrabold text-slate-200 flex items-center gap-1.5">
              <Skull className="h-4 w-4 text-rose-400" /> 38.0%
            </div>
            <div className="text-[11px] text-slate-400">Mang bất lợi / chỉ số âm nhẹ</div>
          </div>
          <div className="lg-card rounded-[6px] p-3 border-emerald-500/30">
            <div className="text-[11px] text-slate-400">Nhóm Hạ Đẳng (F + D)</div>
            <div className="mt-1 text-xl font-extrabold text-emerald-300">65.0%</div>
            <div className="text-[11px] text-slate-400">Chiếm đa số lượt quay ngẫu nhiên</div>
          </div>
          <div className="lg-card rounded-[6px] p-3 border-amber-400/30">
            <div className="text-[11px] text-slate-400">Nhóm Trung - Cao (C · B · A)</div>
            <div className="mt-1 text-xl font-extrabold text-amber-300">32.5%</div>
            <div className="text-[11px] text-slate-400">C: 17% · B: 10% · A: 5.5%</div>
          </div>
          <div className="lg-card rounded-[6px] p-3 border-rose-400/40">
            <div className="text-[11px] text-slate-400">Siêu Hiếm (S + SSS)</div>
            <div className="mt-1 text-xl font-extrabold text-yellow-300 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-yellow-300" /> 2.5%
            </div>
            <div className="text-[11px] text-slate-400">S: ~2.0–2.2% · SSS: ~0.3–0.5%</div>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="lg-segmented flex flex-wrap gap-1.5 rounded-[6px] p-1.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`rounded-[4px] px-3 py-1.5 cursor-pointer transition ${
              tab === 'all' ? 'lg-btn-primary' : 'text-slate-300 hover:bg-white/[0.08]'
            }`}
          >
            Tất Cả (5 Mục)
          </button>
          {reports.map((rep) => (
            <button
              key={rep.id}
              type="button"
              onClick={() => setTab(rep.id)}
              className={`rounded-[4px] px-3 py-1.5 cursor-pointer transition ${
                tab === rep.id ? 'lg-btn-primary' : 'text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              {rep.icon} {rep.label} ({rep.totalCount})
            </button>
          ))}
          <button
            type="button"
            onClick={() => setTab('coins')}
            className={`rounded-[4px] px-3 py-1.5 cursor-pointer transition ${
              tab === 'coins' ? 'lg-btn-primary' : 'text-slate-300 hover:bg-white/[0.08]'
            }`}
          >
            80 Đồng Xu
          </button>
        </div>

        {/* Category Tables */}
        {tab !== 'coins' ? (
          <div className="space-y-4">
            {visibleReports.map((rep) => (
              <div key={rep.id} className="lg-card rounded-[6px] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-[#f4ead6] flex items-center gap-2">
                    <span>{rep.icon}</span>
                    <span>{rep.label}</span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-mono text-cyan-200">
                      {rep.totalCount} mục
                    </span>
                  </h3>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    <span className="rounded-[4px] border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-emerald-200">
                      F+D: {rep.lowTierPct}%
                    </span>
                    <span className="rounded-[4px] border border-yellow-400/50 bg-yellow-500/15 px-2.5 py-1 text-yellow-200">
                      S+SSS: {rep.highTierPct}%
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] text-slate-400">
                        <th className="py-2 pr-3">Hạng (Tier)</th>
                        <th className="py-2 pr-3 text-right">Số Lượng</th>
                        <th className="py-2 pr-3 text-right">Tỉ Lệ Cả Tier</th>
                        <th className="py-2 pr-3 text-right">Mỗi Mục</th>
                        <th className="py-2 pr-3 w-40">Thanh Phân Bổ</th>
                        <th className="py-2">Đại Diện Tiêu Biểu</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rep.tiers.map((row) => {
                        const meta = RANK_META[row.rank];
                        return (
                          <tr
                            key={row.rank}
                            className={`border-b border-white/[0.06] ${
                              row.isFlawedTier
                                ? 'bg-slate-900/50'
                                : row.isUltraRare
                                  ? 'bg-amber-950/20'
                                  : ''
                            }`}
                          >
                            <td className="py-2 pr-3">
                              <div className="flex items-center gap-1.5">
                                <RankBadge rank={row.rank} size="sm" />
                                {row.rank === 'F' && (
                                  <span className="text-[11px] font-semibold text-rose-300">Phế Vật</span>
                                )}
                                {row.rank === 'SSS' && (
                                  <span className="text-[11px] font-semibold text-yellow-300">Chí Tôn</span>
                                )}
                              </div>
                            </td>
                            <td className="py-2 pr-3 text-right font-mono font-bold text-[#f4ead6]">
                              {row.count}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono font-extrabold" style={{ color: meta.color }}>
                              {row.tierPct.toFixed(2)}%
                            </td>
                            <td className="py-2 pr-3 text-right font-mono text-slate-300">
                              {row.count > 0 ? `${row.perItemPct.toFixed(3)}%` : '—'}
                            </td>
                            <td className="py-2 pr-3">
                              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${Math.max(row.tierPct > 0 ? 3 : 0, Math.min(100, row.tierPct * 2.2))}%`,
                                    backgroundColor: meta.color,
                                  }}
                                />
                              </div>
                            </td>
                            <td className="py-2 text-[11px] text-slate-300">
                              {row.sampleNames.length > 0 ? row.sampleNames.slice(0, 3).join(' · ') : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="lg-card rounded-[6px] p-4 space-y-3">
            <div className="flex items-center gap-2 text-base font-extrabold text-[#f4ead6]">
              <Coins className="h-5 w-5 text-amber-300" />
              <span>Xác Suất Tung 80 Đồng Xu (10 Xu / Chỉ Số · 8 Chỉ Số)</span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {coinStats.map((c) => (
                <div key={c.face} className="rounded-[4px] border border-white/10 bg-slate-950/60 p-3 text-xs">
                  <div className="flex items-center justify-between font-bold text-[#f4ead6]">
                    <span>{c.label}</span>
                    <span className="font-mono text-amber-300">{c.pct}% / xu</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300">{c.effect}</p>
                </div>
              ))}
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
