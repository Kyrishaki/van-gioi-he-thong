import React, { useEffect, useMemo, useState } from 'react';
import { inkOf } from '../utils/tone';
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-well backdrop-blur-md p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="sys-panel sys-panel-gold sys-unfold relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-azure/40 bg-azure-wash">
              <BarChart3 className="h-5 w-5 text-azure-ink" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-ink">
                Thống Kê Tỉ Lệ Tier (F → SSS)
              </h2>
              <p className="text-xs text-ink-3">
                Xác suất rơi từng hạng trong các mục ngẫu nhiên
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="lg-btn-ghost rounded-lg p-2 text-ink-2 hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
        {/* KPI Banner */}
        <div className="grid gap-2.5 sm:grid-cols-4 text-xs">
          <div className="lg-card rounded-lg p-3 border-line-2">
            <div className="text-2xs text-ink-3">Tier F (Phế Vật)</div>
            <div className="mt-1 text-xl font-semibold text-ink flex items-center gap-1.5">
              <Skull className="h-4 w-4 text-cinnabar-ink" /> 38.0%
            </div>
            <div className="text-2xs text-ink-3">Mang bất lợi / chỉ số âm nhẹ</div>
          </div>
          <div className="lg-card rounded-lg p-3 border-jade/40">
            <div className="text-2xs text-ink-3">Nhóm Hạ Đẳng (F + D)</div>
            <div className="mt-1 text-xl font-semibold text-jade-ink">65.0%</div>
            <div className="text-2xs text-ink-3">Chiếm đa số lượt quay ngẫu nhiên</div>
          </div>
          <div className="lg-card rounded-lg p-3 border-gold/40">
            <div className="text-2xs text-ink-3">Nhóm Trung - Cao (C · B · A)</div>
            <div className="mt-1 text-xl font-semibold text-gold-ink">32.5%</div>
            <div className="text-2xs text-ink-3">C: 17% · B: 10% · A: 5.5%</div>
          </div>
          <div className="lg-card rounded-lg p-3 border-cinnabar/40">
            <div className="text-2xs text-ink-3">Siêu Hiếm (S + SSS)</div>
            <div className="mt-1 text-xl font-semibold text-gold-ink flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-gold-ink" /> 2.5%
            </div>
            <div className="text-2xs text-ink-3">S: ~2.0–2.2% · SSS: ~0.3–0.5%</div>
          </div>
        </div>

        {/* Category Tabs */}
        <div className="lg-segmented flex flex-wrap gap-1.5 rounded-lg p-1.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`rounded-lg px-3 py-1.5 cursor-pointer transition ${
              tab === 'all' ? 'lg-btn-primary' : 'text-ink-2 hover:bg-well'
            }`}
          >
            Tất Cả (5 Mục)
          </button>
          {reports.map((rep) => (
            <button
              key={rep.id}
              type="button"
              onClick={() => setTab(rep.id)}
              className={`rounded-lg px-3 py-1.5 cursor-pointer transition ${
                tab === rep.id ? 'lg-btn-primary' : 'text-ink-2 hover:bg-well'
              }`}
            >
              {rep.icon} {rep.label} ({rep.totalCount})
            </button>
          ))}
          <button
            type="button"
            onClick={() => setTab('coins')}
            className={`rounded-lg px-3 py-1.5 cursor-pointer transition ${
              tab === 'coins' ? 'lg-btn-primary' : 'text-ink-2 hover:bg-well'
            }`}
          >
            80 Đồng Xu
          </button>
        </div>

        {/* Category Tables */}
        {tab !== 'coins' ? (
          <div className="space-y-4">
            {visibleReports.map((rep) => (
              <div key={rep.id} className="lg-card rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-ink flex items-center gap-2">
                    <span>{rep.icon}</span>
                    <span>{rep.label}</span>
                    <span className="rounded-full bg-well px-2 py-0.5 text-2xs font-mono text-azure-ink">
                      {rep.totalCount} mục
                    </span>
                  </h3>
                  <div className="flex flex-wrap gap-1.5 text-2xs font-semibold">
                    <span className="rounded-lg border border-jade/40 bg-jade-wash px-2.5 py-1 text-jade-ink">
                      F+D: {rep.lowTierPct}%
                    </span>
                    <span className="rounded-lg border border-gold/70 bg-gold-wash px-2.5 py-1 text-gold-ink">
                      S+SSS: {rep.highTierPct}%
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-line text-2xs text-ink-3">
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
                            className={`border-b border-line ${
                              row.isFlawedTier
                                ? 'bg-well'
                                : row.isUltraRare
                                  ? 'bg-gold-wash'
                                  : ''
                            }`}
                          >
                            <td className="py-2 pr-3">
                              <div className="flex items-center gap-1.5">
                                <RankBadge rank={row.rank} size="sm" />
                                {row.rank === 'F' && (
                                  <span className="text-2xs font-semibold text-cinnabar-ink">Phế Vật</span>
                                )}
                                {row.rank === 'SSS' && (
                                  <span className="text-2xs font-semibold text-gold-ink">Chí Tôn</span>
                                )}
                              </div>
                            </td>
                            <td className="py-2 pr-3 text-right font-mono font-semibold text-ink">
                              {row.count}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono font-semibold" style={{ color: inkOf(meta.color) }}>
                              {row.tierPct.toFixed(2)}%
                            </td>
                            <td className="py-2 pr-3 text-right font-mono text-ink-2">
                              {row.count > 0 ? `${row.perItemPct.toFixed(3)}%` : '—'}
                            </td>
                            <td className="py-2 pr-3">
                              <div className="h-2 w-full rounded-full bg-well overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${Math.max(row.tierPct > 0 ? 3 : 0, Math.min(100, row.tierPct * 2.2))}%`,
                                    backgroundColor: meta.color,
                                  }}
                                />
                              </div>
                            </td>
                            <td className="py-2 text-2xs text-ink-2">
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
          <div className="lg-card rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2 text-base font-semibold text-ink">
              <Coins className="h-5 w-5 text-gold-ink" />
              <span>Xác Suất Tung 80 Đồng Xu (10 Xu / Chỉ Số · 8 Chỉ Số)</span>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {coinStats.map((c) => (
                <div key={c.face} className="rounded-lg border border-line bg-well p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-ink">
                    <span>{c.label}</span>
                    <span className="font-mono text-gold-ink">{c.pct}% / xu</span>
                  </div>
                  <p className="mt-1 text-2xs text-ink-2">{c.effect}</p>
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
