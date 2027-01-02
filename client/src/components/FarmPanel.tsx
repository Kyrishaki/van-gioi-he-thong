import React, { useEffect, useState } from 'react';
import { CloudSun, Droplets, Lock, ShoppingBag, Sparkles, Sprout } from 'lucide-react';
import { FERTILIZER_FEE, getFarmPlotUnlockFee } from '../../../shared/economyConfig';
import { evaluatePlantingSuitability, getPlotSoilKind, SEED_SOIL_RULES, SOIL_META } from '../../../shared/farming';
import { createStaticItem, SEEDS, SEED_MAP } from '../../../shared/items';
import { ZONES } from '../../../shared/zones';
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { ActivityIllustration } from './ActivityIllustration';
import { ModalShell } from './ModalShell';
import { sysTipHandlers } from './SystemTooltip';

export const FarmPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const store = useGameStore();
  const [selectedSeed, setSelectedSeed] = useState<string>('');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

  if (!char || !derived) return null;

  const hasHoe = store.countTemplateInInventory('tool_farm_hoe') > 0;
  const currentZoneName = ZONES[char.currentZone]?.name ?? 'Đại Lục Vạn Giới';
  const climateSeeds = SEEDS.filter((s) => SEED_SOIL_RULES[s.id]?.preferredZones.includes(char.currentZone));
  // STRICT OWNED-ONLY: Only show seeds player actually owns!
  const ownedSeeds = SEEDS.filter((s) => store.countTemplateInInventory(s.id) > 0);
  const effectiveSeed = ownedSeeds.some((s) => s.id === selectedSeed)
    ? selectedSeed
    : ownedSeeds[0]?.id ?? '';

  const unlockedPlots = char.farm.plots.filter((p) => p.unlocked);
  const nextLockedPlot = char.farm.plots.find((p) => !p.unlocked) ?? null;
  const readyCount = unlockedPlots.filter(
    (p) => p.seedId && (p.ready || now >= p.plantedAt + p.growDurationMs)
  ).length;

  const buyHoe = () => {
    if (!store.spendGold(55, 'Mua Cuốc Linh Điền')) return;
    store.addItemToInventory(createStaticItem('tool_farm_hoe', 1));
    sfx.playTrade();
  };

  const woodCount = store.countTemplateInInventory('mat_linh_moc');

  return (
    <ModalShell
      title="Trồng trọt"
      subtitle={`${currentZoneName} · ${unlockedPlots.length}/16 thửa đã mua · Gỗ: ${woodCount}`}
      accent="#62b894"
    >
      <div className="space-y-3">
        <ActivityIllustration
          kind="farming"
          ownedCount={unlockedPlots.length}
          readyCount={readyCount}
          label={`${char.farm.weather} · x${derived.farmSpeedMult}${climateSeeds.length ? ` · Hợp ${climateSeeds[0].cropName}` : ''}`}
        />

        {/* Minimal Manual Tools Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-[rgba(244,234,214,0.08)] bg-[#24110e] px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <CloudSun className="h-3.5 w-3.5 text-[#e3b04b]" />
            {hasHoe ? (
              <span className="rounded bg-[#1f3329] border border-[#62b894]/35 px-1.5 py-0.5 text-[11px] text-[#8fd6b4]">
                Cuốc OK
              </span>
            ) : (
              <button
                onClick={buyHoe}
                className="inline-flex items-center gap-1 rounded bg-[#f4ead6] px-2.5 py-1 text-[11px] font-semibold text-[#1b0d0a] cursor-pointer"
              >
                <ShoppingBag className="h-3 w-3" />
                <span>Mua Cuốc (55 LT)</span>
              </button>
            )}
            <span className="text-[11px] text-[#bda68a]">Làm thủ công từng thửa ruộng</span>
          </div>

          <button
            onClick={() => store.setActiveModal('market')}
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#e3b04b]/40 bg-[#311914] px-2.5 py-1 text-[11px] font-medium text-[#e3b04b] cursor-pointer"
          >
            <ShoppingBag className="h-3 w-3" />
            <span>Mua hạt tại Chợ</span>
          </button>
        </div>

        {/* Owned-Only Seeds Bar */}
        {ownedSeeds.length === 0 ? (
          <div className="rounded-[4px] border border-dashed border-[rgba(244,234,214,0.12)] bg-[#24110e] px-3 py-2.5 text-center text-xs text-[#bda68a]">
            Túi đồ chưa có hạt giống — ghé <b className="text-[#e3b04b]">Chợ</b> để mua hạt trước khi gieo.
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 rounded-[6px] border border-[rgba(244,234,214,0.08)] bg-[#24110e] p-2">
            <span className="text-[11px] text-[#bda68a] px-1">Chọn hạt đang có:</span>
            {ownedSeeds.map((s) => {
              const count = store.countTemplateInInventory(s.id);
              const active = effectiveSeed === s.id;
              const rule = SEED_SOIL_RULES[s.id];
              const prefSoilText = rule?.preferredSoils.map((k) => SOIL_META[k].short).join('/') ?? 'Mọi';
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSeed(s.id)}
                  {...sysTipHandlers(
                    {
                      category: 'Hạt giống',
                      title: s.cropName,
                      description: `Đất hợp: ${prefSoilText}`,
                    },
                    `seed_tip_${s.id}`
                  )}
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[11px] cursor-pointer transition-colors ${
                    active
                      ? 'border-[#e3b04b]/75 bg-[#311914] text-[#f4ead6]'
                      : 'border-[rgba(244,234,214,0.08)] bg-[#311914] text-[#cdb99c] hover:border-[rgba(244,234,214,0.2)]'
                  }`}
                >
                  <Sprout className="h-3 w-3 text-[#8fd6b4]" />
                  <span className="font-medium">{s.cropName}</span>
                  <span className="font-mono-num text-[11px] text-[#8fd6b4]">x{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Only Owned Plots + 1 Clean "Buy Next Plot" Card */}
        <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {unlockedPlots.map((plot) => {
            const soilKind = getPlotSoilKind(plot.index);
            const soilMeta = SOIL_META[soilKind];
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

            const suit = effectiveSeed
              ? evaluatePlantingSuitability({
                  seedId: effectiveSeed,
                  plotIndex: plot.index,
                  currentZone: char.currentZone,
                  hasSeedInBag: true,
                  hasHoe,
                })
              : { allowed: false, tier: 'incompatible' as const, reason: 'Chưa có hạt giống', climateMatched: false };

            return (
              <div
                key={plot.index}
                className={`rounded-[6px] border p-2.5 text-[11px] flex flex-col justify-between space-y-2 ${
                  isDone ? 'border-[#e3b04b]/70 bg-[#311914]' : 'border-[rgba(244,234,214,0.1)] bg-[#2b1511]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-[11px] text-[#bda68a]">Thửa #{plot.index + 1}</span>
                  <span
                    className="rounded-[5px] px-1.5 py-0.5 text-[11px] font-medium border"
                    style={{
                      color: soilMeta.color,
                      borderColor: `${soilMeta.color}44`,
                      backgroundColor: `${soilMeta.color}14`,
                    }}
                  >
                    {soilMeta.short}
                  </span>
                </div>

                {!seed ? (
                  <div className="space-y-1.5">
                    {effectiveSeed && (
                      <div
                        className={`rounded-[6px] px-2 py-1 text-[11px] ${
                          suit.tier === 'ideal'
                            ? 'bg-[#1f3329] text-[#8fd6b4]'
                            : suit.tier === 'compatible'
                              ? 'bg-[#311914] text-[#e3b04b]'
                              : 'bg-[#4a1a12] text-[#ff8f72]'
                        }`}
                      >
                        {suit.tier === 'ideal' ? 'Hợp đất' : suit.tier === 'compatible' ? 'Trồng tạm' : suit.reason}
                      </div>
                    )}
                    <button
                      disabled={!effectiveSeed || !suit.allowed}
                      onClick={() => effectiveSeed && store.plantSeed(plot.index, effectiveSeed)}
                      className="w-full rounded-[6px] border border-[#62b894]/45 bg-[#1f3329] py-1.5 text-[11px] font-medium text-[#8fd6b4] hover:bg-[#1f3329] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed truncate px-1"
                    >
                      {effectiveSeed && suit.allowed ? `Gieo ${SEED_MAP[effectiveSeed]?.cropName}` : 'Chưa thể gieo'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-[#f4ead6] truncate">{seed.cropName}</span>
                      {plot.mutated && <span className="text-[11px] text-[#e3b04b]">Đột biến</span>}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded bg-[#1b0d0a]">
                      <div
                        className={`h-full transition-all ${isDone ? 'bg-[#e3b04b]' : 'bg-[#62b894]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="font-mono-num text-[11px] text-[#bda68a]">
                      {isDone ? 'Đã chín' : !plot.watered ? 'Thiếu nước' : `${leftSec}s`}
                    </div>
                    <div className="flex gap-1">
                      {isDone ? (
                        <button
                          onClick={() => store.harvestPlot(plot.index)}
                          className="w-full rounded-[4px] bg-[#e3b04b] py-1 text-[11px] font-semibold text-[#24110e] cursor-pointer"
                        >
                          Thu hoạch
                        </button>
                      ) : (
                        <>
                          <button
                            disabled={plot.watered}
                            onClick={() => store.waterPlot(plot.index)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-[6px] border border-[#6d9fc4]/40 bg-[#1c2f3b] py-1 text-[11px] font-medium text-[#a9cbe2] disabled:opacity-35 cursor-pointer"
                          >
                            <Droplets className="h-3 w-3" />
                            <span>Tưới</span>
                          </button>
                          <button
                            disabled={plot.fertilized}
                            onClick={() => store.fertilizePlot(plot.index)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-[6px] border border-[#e3b04b]/40 bg-[#311914] py-1 text-[11px] font-medium text-[#e3b04b] disabled:opacity-35 cursor-pointer"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>{FERTILIZER_FEE}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {nextLockedPlot && (
            <button
              onClick={() => store.unlockFarmPlot(nextLockedPlot.index)}
              className={`rounded-[6px] border border-dashed border-[#e3b04b]/50 bg-[#2b1511] p-4 flex flex-col items-center justify-center gap-1.5 text-center hover:bg-[#311914] cursor-pointer ${
                unlockedPlots.length === 0 ? 'col-span-full py-6' : 'min-h-[116px]'
              }`}
            >
              <Lock className="h-4 w-4 text-[#e3b04b]" />
              <span className="text-xs font-semibold text-[#f4ead6]">
                {unlockedPlots.length === 0
                  ? 'Mua thửa ruộng đầu tiên để bắt đầu trồng trọt'
                  : `+ Mua thửa ruộng #${nextLockedPlot.index + 1}`}
              </span>
              <span className="font-mono-num text-[11px] font-medium text-[#e3b04b]">
                {getFarmPlotUnlockFee(nextLockedPlot.index)} LT · {SOIL_META[getPlotSoilKind(nextLockedPlot.index)].label}
              </span>
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
