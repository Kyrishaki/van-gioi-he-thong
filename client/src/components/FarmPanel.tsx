import React, { useEffect, useState } from 'react';
import { CloudSun, Droplets, Lock, ShoppingBag, Sparkles, Sprout } from 'lucide-react';
import { FERTILIZER_FEE, getFarmPlotUnlockFee } from '../../../shared/economyConfig';
import { evaluatePlantingSuitability, getPlotSoilKind, SEED_SOIL_RULES, SOIL_META } from '../../../shared/farming';
import { createStaticItem, SEEDS, SEED_MAP } from '../../../shared/items';
import { ZONES } from '../../../shared/zones';
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { ModalShell } from './ModalShell';

type SeedFilter = 'all' | 'trees' | 'herbs';

export const FarmPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const store = useGameStore();
  const [selectedSeed, setSelectedSeed] = useState(SEEDS[0].id);
  const [seedFilter, setSeedFilter] = useState<SeedFilter>('all');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  if (!char || !derived) return null;

  const hasHoe = store.countTemplateInInventory('tool_farm_hoe') > 0;
  const currentZoneName = ZONES[char.currentZone]?.name ?? 'Đại Lục Vạn Giới';
  const climateSeeds = SEEDS.filter((s) => SEED_SOIL_RULES[s.id]?.preferredZones.includes(char.currentZone));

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

  const buyHoe = () => {
    if (!store.spendGold(55, 'Mua Cuốc Linh Điền')) return;
    store.addItemToInventory(createStaticItem('tool_farm_hoe', 1));
    sfx.playTrade();
  };

  const woodCount = store.countTemplateInInventory('mat_linh_moc');

  return (
    <ModalShell
      title="Linh Điền"
      subtitle={`Thời tiết: ${char.farm.weather} · Tốc độ x${derived.farmSpeedMult} · Gỗ Linh Mộc: ${woodCount}`}
      accent="#3ea875"
    >
      {/* Climate, Tool & Bulk Actions Strip (single tight row) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <CloudSun className="h-3.5 w-3.5 text-[#d4a853] shrink-0" />
          <span className="text-[#b5b0a6]">
            <b className="text-[#f4f2ee]">{currentZoneName}</b>
          </span>
          {climateSeeds.length > 0 && (
            <span className="text-[10px] text-[#3ea875] hidden sm:inline">
              (+25% {climateSeeds.slice(0, 2).map((s) => s.cropName).join(', ')})
            </span>
          )}
          {hasHoe ? (
            <span className="rounded bg-[#122019] border border-[#3ea875]/35 px-1.5 py-0.5 text-[10px] text-[#3ea875]">
              Cuốc OK
            </span>
          ) : (
            <button
              onClick={buyHoe}
              className="inline-flex items-center gap-1 rounded bg-[#f4f2ee] px-2 py-0.5 text-[10px] font-semibold text-[#0f0f11] cursor-pointer"
            >
              <ShoppingBag className="h-3 w-3" />
              <span>Mua Cuốc (55)</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => store.plantAllEmptyPlots(selectedSeed)}
            className="inline-flex items-center gap-1 rounded-[7px] border border-[#3ea875]/45 bg-[#122019] px-2.5 py-1 text-[11px] font-medium text-[#3ea875] cursor-pointer"
          >
            <Sprout className="h-3 w-3" />
            <span>Gieo hết</span>
          </button>
          <button
            onClick={store.waterAllPlots}
            className="inline-flex items-center gap-1 rounded-[7px] border border-[#5b9bd5]/45 bg-[#121c26] px-2.5 py-1 text-[11px] font-medium text-[#7dd3fc] cursor-pointer"
          >
            <Droplets className="h-3 w-3" />
            <span>Tưới hết</span>
          </button>
          <button
            onClick={store.harvestAllPlots}
            className="rounded-[7px] bg-[#f4f2ee] px-2.5 py-1 text-[11px] font-semibold text-[#0f0f11] cursor-pointer"
          >
            Thu hoạch
          </button>
        </div>
      </div>

      {/* Compact Seed Pill Strip */}
      <div className="space-y-1.5 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-[6px] bg-[#0c0c0f] p-0.5 border border-[rgba(244,242,238,0.06)] mr-1">
            {[
              { id: 'all', label: `Tất cả` },
              { id: 'trees', label: 'Cổ thụ' },
              { id: 'herbs', label: 'Thảo' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setSeedFilter(f.id as SeedFilter)}
                className={`rounded-[5px] px-2 py-0.5 text-[10px] font-medium cursor-pointer ${
                  seedFilter === f.id ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {visibleSeeds.map((s) => {
            const count = store.countTemplateInInventory(s.id);
            const active = selectedSeed === s.id;
            const rule = SEED_SOIL_RULES[s.id];
            const prefSoilText = rule?.preferredSoils.map((k) => SOIL_META[k].short).join('/') ?? 'Mọi';
            return (
              <div
                key={s.id}
                onClick={() => setSelectedSeed(s.id)}
                className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2 py-1 text-[11px] cursor-pointer transition-colors ${
                  active
                    ? 'border-[#d4a853]/75 bg-[#201d17] text-[#f4f2ee]'
                    : 'border-[rgba(244,242,238,0.08)] bg-[#18181c] text-[#b5b0a6] hover:border-[rgba(244,242,238,0.2)]'
                }`}
              >
                <span className="font-medium">{s.cropName}</span>
                <span className={`font-mono-num text-[10px] ${count > 0 ? 'text-[#3ea875]' : 'text-[#f87171]'}`}>
                  x{count}
                </span>
                <span className="text-[9px] text-[#7c776e] hidden sm:inline">{prefSoilText}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    buySeedQuick(s.id, s.seedPrice, s.name);
                  }}
                  className="rounded bg-[#262116] border border-[#d4a853]/35 px-1 py-0.5 font-mono-num text-[9px] text-[#d4a853] hover:bg-[#332c1c] cursor-pointer"
                >
                  +{s.seedPrice}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 16 Plots Grid */}
      <div className="grid gap-2 grid-cols-2 sm:grid-cols-4">
        {char.farm.plots.map((plot) => {
          const soilKind = getPlotSoilKind(plot.index);
          const soilMeta = SOIL_META[soilKind];
          const unlockFee = getFarmPlotUnlockFee(plot.index);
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

          const suit = evaluatePlantingSuitability({
            seedId: selectedSeed,
            plotIndex: plot.index,
            currentZone: char.currentZone,
            hasSeedInBag: store.countTemplateInInventory(selectedSeed) > 0,
            hasHoe,
          });

          return (
            <div
              key={plot.index}
              className={`rounded-[9px] border p-2 text-[11px] flex flex-col justify-between space-y-1.5 ${
                !plot.unlocked
                  ? 'border-[rgba(244,242,238,0.06)] bg-[#101013]'
                  : isDone
                    ? 'border-[#d4a853]/70 bg-[#201d15]'
                    : 'border-[rgba(244,242,238,0.1)] bg-[#141418]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono-num text-[11px] text-[#7c776e]">Ô #{plot.index + 1}</span>
                <span
                  className="rounded-[5px] px-1.5 py-0.5 text-[10px] font-medium border"
                  style={{
                    color: soilMeta.color,
                    borderColor: `${soilMeta.color}44`,
                    backgroundColor: `${soilMeta.color}14`,
                  }}
                >
                  {soilMeta.label}
                </span>
              </div>

              {!plot.unlocked ? (
                <div className="py-2 text-center space-y-2">
                  <div className="inline-flex items-center gap-1 text-[11px] text-[#7c776e]">
                    <Lock className="h-3 w-3" />
                    <span>Chưa mở khóa</span>
                  </div>
                  <button
                    onClick={() => store.unlockFarmPlot(plot.index)}
                    className="w-full rounded-[7px] border border-[#d4a853]/40 bg-[#1e1a14] py-1.5 font-mono-num text-[11px] font-medium text-[#d4a853] hover:bg-[#282219] cursor-pointer"
                  >
                    Mở ({unlockFee} LT)
                  </button>
                </div>
              ) : !seed ? (
                <div className="space-y-2">
                  <div
                    className={`rounded-[6px] px-2 py-1 text-[10px] ${
                      suit.tier === 'ideal'
                        ? 'bg-[#122019] text-[#3ea875]'
                        : suit.tier === 'compatible'
                          ? 'bg-[#201d14] text-[#d4a853]'
                          : 'bg-[#201214] text-[#f87171]'
                    }`}
                  >
                    {suit.tier === 'ideal'
                      ? suit.climateMatched
                        ? 'Hợp đất + Khí hậu (+25%)'
                        : 'Hợp đất'
                      : suit.tier === 'compatible'
                        ? 'Trồng tạm (-18% tốc)'
                        : suit.reason}
                  </div>
                  <button
                    disabled={!suit.allowed}
                    onClick={() => store.plantSeed(plot.index, selectedSeed)}
                    className="w-full rounded-[6px] border border-[#3ea875]/45 bg-[#122019] py-1 text-[11px] font-medium text-[#3ea875] hover:bg-[#172b20] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed truncate px-1"
                  >
                    {suit.allowed ? `Gieo ${SEED_MAP[selectedSeed]?.cropName}` : 'Không thể gieo'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[#f4f2ee] truncate">{seed.cropName}</span>
                    {plot.mutated && <span className="text-[10px] text-[#d4a853]">Đột biến</span>}
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded bg-[#0c0c0f]">
                    <div
                      className={`h-full transition-all ${isDone ? 'bg-[#d4a853]' : 'bg-[#3ea875]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="font-mono-num text-[11px] text-[#9c968c]">
                    {isDone ? 'Đã chín' : !plot.watered ? 'Cần tưới nước' : `Còn ${leftSec}s (${pct}%)`}
                  </div>
                  <div className="flex gap-1.5">
                    {isDone ? (
                      <button
                        onClick={() => store.harvestPlot(plot.index)}
                        className="w-full rounded-[8px] bg-[#d4a853] py-1.5 text-xs font-semibold text-[#12100e] cursor-pointer"
                      >
                        Thu hoạch
                      </button>
                    ) : (
                      <>
                        <button
                          disabled={plot.watered}
                          onClick={() => store.waterPlot(plot.index)}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-[7px] border border-[#5b9bd5]/40 bg-[#121c26] py-1.5 text-[11px] font-medium text-[#7dd3fc] disabled:opacity-35 cursor-pointer"
                        >
                          <Droplets className="h-3 w-3" />
                          <span>Tưới</span>
                        </button>
                        <button
                          disabled={plot.fertilized}
                          onClick={() => store.fertilizePlot(plot.index)}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-[7px] border border-[#d4a853]/40 bg-[#201d17] py-1.5 text-[11px] font-medium text-[#d4a853] disabled:opacity-35 cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>Bón ({FERTILIZER_FEE})</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};
