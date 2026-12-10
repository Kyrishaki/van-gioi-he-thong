import React, { useEffect, useState } from 'react';
import { createStaticItem, SEEDS, SEED_MAP } from '../../../shared/items';
import { sfx } from '../audio/sfx';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';

type SeedFilter = 'all' | 'trees' | 'herbs';

export const FarmPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const store = useGameStore();
  const showFull = useShowFullDetails();
  const [selectedSeed, setSelectedSeed] = useState(SEEDS[6]?.id ?? SEEDS[0].id);
  const [seedFilter, setSeedFilter] = useState<SeedFilter>('all');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  if (!char || !derived) return null;

  const visibleSeeds = SEEDS.filter((s) => {
    if (seedFilter === 'trees') return Boolean(s.isTree);
    if (seedFilter === 'herbs') return !s.isTree;
    return true;
  });

  const buySeedQuick = (seedId: string, price: number, name: string) => {
    if (!store.spendGold(price, `Mua ${name}`)) return;
    store.addItemToInventory(createStaticItem(seedId, 1));
    sfx.playTrade();
  };

  const woodCount = store.countTemplateInInventory('mat_linh_moc');

  return (
    <ModalShell
      title="Linh Điền Phì Nhiêu — Trồng Cây Cổ Thụ & Linh Thảo"
      subtitle={`Thời tiết: ${char.farm.weather} • Tốc độ x${derived.farmSpeedMult} • Đột Biến +${Math.round(derived.mutationBonus * 100)}% • Gỗ Linh Mộc: ${woodCount}`}
      accent="#4ade80"
    >
      {/* Top Seed Selector & Bulk Actions */}
      <div className="mb-4 space-y-2.5 rounded-xl border border-cyan-500/25 bg-slate-950/85 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `Tất Cả (${SEEDS.length})` },
              { id: 'trees', label: '🌳 Cây Cổ Thụ (Gỗ + Quả)' },
              { id: 'herbs', label: '🌿 Linh Thảo' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setSeedFilter(f.id as SeedFilter)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  seedFilter === f.id
                    ? 'bg-emerald-400 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => store.plantAllEmptyPlots(selectedSeed)}
              className="rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
            >
              🌱 Gieo Hết Ô Trống
            </button>
            <button
              onClick={store.waterAllPlots}
              className="rounded-xl border border-sky-400/50 bg-sky-500/20 px-3 py-1.5 text-xs font-extrabold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
            >
              💧 Tưới Tất Cả
            </button>
            <button
              onClick={store.harvestAllPlots}
              className="rounded-xl bg-gradient-to-r from-lime-400 to-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              🌾 Thu Hoạch Tất Cả
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {visibleSeeds.map((s) => {
            const count = store.countTemplateInInventory(s.id);
            const active = selectedSeed === s.id;
            return (
              <div
                key={s.id}
                onClick={() => setSelectedSeed(s.id)}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs cursor-pointer transition ${
                  active
                    ? 'border-lime-400 bg-lime-400/15 text-lime-100'
                    : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600'
                }`}
              >
                <span className="font-bold">
                  {s.icon} {s.cropName}
                  {s.isTree ? ` (+${s.woodDrop}🪵)` : ''} ({count})
                </span>
                <button
                  type="button"
                  title={`Mua nhanh 1 ${s.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    buySeedQuick(s.id, s.seedPrice, s.name);
                  }}
                  className="rounded bg-amber-400/20 border border-amber-400/40 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-200 hover:bg-amber-400/35 cursor-pointer"
                >
                  +{s.seedPrice} LT
                </button>
              </div>
            );
          })}
        </div>

        {showFull && SEED_MAP[selectedSeed] && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-2.5 text-[11px] text-slate-200 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-extrabold text-emerald-300">
                {SEED_MAP[selectedSeed].icon} {SEED_MAP[selectedSeed].name}
              </span>
              <span className="text-amber-300 font-bold">
                ⏱ {SEED_MAP[selectedSeed].growSec}s • Bán quả: {SEED_MAP[selectedSeed].cropPrice} LT
                {SEED_MAP[selectedSeed].isTree ? ` • +${SEED_MAP[selectedSeed].woodDrop} Gỗ Linh Mộc` : ''}
              </span>
            </div>
            <div className="text-slate-300">{SEED_MAP[selectedSeed].desc}</div>
            <div className="text-[10px] text-cyan-300">
              💧 Tưới: giảm 35% thời gian mọc • ✨ Bón phân (12 LT): tăng tỷ lệ Đột Biến x2 sản lượng!
            </div>
          </div>
        )}
        {!char.unlockedProfessions?.includes('botanist') && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] text-amber-200">
            <span>🌿 Hạt giống Hiếm (Rare → Mythic) yêu cầu nghề Linh Nông Thảo Sư (SPI ≥ 14 & VIT ≥ 14).</span>
            <button
              type="button"
              onClick={store.openProfessionsTab}
              className="lg-btn-ghost rounded-lg px-2.5 py-1 text-[10px] font-semibold cursor-pointer"
            >
              Kiểm tra Nghề →
            </button>
          </div>
        )}
      </div>

      {/* 16 Plots Grid */}
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
        {char.farm.plots.map((plot) => {
          const seed = plot.seedId ? SEED_MAP[plot.seedId] : null;
          const isDone = Boolean(plot.seedId && (plot.ready || now >= plot.plantedAt + plot.growDurationMs));
          const leftSec = plot.seedId
            ? Math.max(0, Math.ceil((plot.plantedAt + plot.growDurationMs - now) / 1000))
            : 0;
          const pct =
            plot.seedId && plot.growDurationMs > 0
              ? isDone
                ? 100
                : Math.min(99, Math.round(((now - plot.plantedAt) / plot.growDurationMs) * 100))
              : 0;

          return (
            <div
              key={plot.index}
              className={`rounded-2xl border p-3.5 text-xs flex flex-col justify-between ${
                !plot.unlocked
                  ? 'border-slate-800 bg-slate-950/40'
                  : isDone
                    ? 'border-amber-400 bg-amber-400/10'
                    : 'border-slate-700 bg-slate-950/90'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-400">Ô #{plot.index + 1}</span>
                  <div className="flex gap-1">
                    {seed?.isTree && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        +{seed.woodDrop}🪵
                      </span>
                    )}
                    {plot.mutated && (
                      <span className="rounded bg-fuchsia-500/25 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-300">
                        ✨ Đột Biến
                      </span>
                    )}
                  </div>
                </div>

                {!plot.unlocked ? (
                  <div className="mt-4 text-center">
                    <div className="text-slate-500 mb-2">Ô đất bị phong ấn</div>
                    <button
                      onClick={() => store.unlockFarmPlot(plot.index)}
                      className="rounded-lg bg-slate-800 px-3 py-1.5 font-bold text-amber-300 hover:bg-slate-700 cursor-pointer"
                    >
                      Mở Khóa (350 LT)
                    </button>
                  </div>
                ) : !seed ? (
                  <div className="mt-4 text-center">
                    <div className="text-slate-500 mb-2">Đất trống</div>
                    <button
                      onClick={() => store.plantSeed(plot.index, selectedSeed)}
                      className="w-full rounded-xl bg-emerald-500/20 border border-emerald-400/50 py-2 font-bold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                    >
                      Gieo {SEED_MAP[selectedSeed]?.cropName}
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 space-y-2">
                    <div className="text-base font-extrabold text-white">
                      {seed.icon} {seed.cropName}
                    </div>
                    {showFull && <div className="text-[10px] text-slate-400 leading-tight">{seed.desc}</div>}
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all ${isDone ? 'bg-amber-400' : 'bg-emerald-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-cyan-300">
                      {isDone
                        ? '✅ Đã chín! Thu hoạch ngay!'
                        : !plot.watered
                          ? '💧 Cần tưới nước để cây tiếp tục lớn!'
                          : `⏳ Còn ${leftSec}s (${pct}%)`}
                    </div>
                    <div className="flex gap-1.5">
                      {isDone ? (
                        <button
                          onClick={() => store.harvestPlot(plot.index)}
                          className="w-full rounded-xl bg-amber-400 py-2 font-extrabold text-slate-950 cursor-pointer"
                        >
                          Thu Hoạch
                        </button>
                      ) : (
                        <>
                          <button
                            disabled={plot.watered}
                            onClick={() => store.waterPlot(plot.index)}
                            className="flex-1 rounded-lg bg-sky-500/20 border border-sky-400/40 py-1.5 font-bold text-sky-200 disabled:opacity-35 cursor-pointer"
                          >
                            💧 Tưới
                          </button>
                          <button
                            disabled={plot.fertilized}
                            onClick={() => store.fertilizePlot(plot.index)}
                            className="flex-1 rounded-lg bg-purple-500/20 border border-purple-400/40 py-1.5 font-bold text-purple-200 disabled:opacity-35 cursor-pointer"
                          >
                            ✨ Bón (45 LT)
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};
