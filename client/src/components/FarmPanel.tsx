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
      title="Linh Điền"
      subtitle={`${currentZoneName} · ${unlockedPlots.length}/16 thửa đã mua · Gỗ: ${woodCount}`}
      accent="#3ea875"
    >
      <div className="space-y-3">
        <ActivityIllustration
          kind="farming"
          ownedCount={unlockedPlots.length}
          readyCount={readyCount}
          label={`${char.farm.weather} · x${derived.farmSpeedMult}${climateSeeds.length ? ` · Hợp ${climateSeeds[0].cropName}` : ''}`}
        />

        {/* Minimal Manual Tools Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <CloudSun className="h-3.5 w-3.5 text-[#d4a853]" />
            {hasHoe ? (
              <span className="rounded bg-[#122019] border border-[#3ea875]/35 px-1.5 py-0.5 text-[10px] text-[#3ea875]">
                Cuốc OK
              </span>
            ) : (
              <button
                onClick={buyHoe}
                className="inline-flex items-center gap-1 rounded bg-[#f4f2ee] px-2.5 py-1 text-[10px] font-semibold text-[#0f0f11] cursor-pointer"
              >
                <ShoppingBag className="h-3 w-3" />
                <span>Mua Cuốc (55 LT)</span>
              </button>
            )}
            <span className="text-[11px] text-[#8d877e]">Làm thủ công từng thửa ruộng</span>
          </div>

          <button
            onClick={() => store.setActiveModal('market')}
            className="inline-flex items-center gap-1 rounded-[7px] border border-[#d4a853]/40 bg-[#201d17] px-2.5 py-1 text-[11px] font-medium text-[#d4a853] cursor-pointer"
          >
            <ShoppingBag className="h-3 w-3" />
            <span>Mua hạt tại Chợ</span>
          </button>
        </div>

        {/* Owned-Only Seeds Bar */}
        {ownedSeeds.length === 0 ? (
          <div className="rounded-[9px] border border-dashed border-[rgba(244,242,238,0.12)] bg-[#111114] px-3 py-2.5 text-center text-xs text-[#8d877e]">
            Túi đồ chưa có hạt giống — ghé <b className="text-[#d4a853]">Chợ</b> để mua hạt trước khi gieo.
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-2">
            <span className="text-[10px] text-[#7c776e] px-1">Chọn hạt đang có:</span>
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
                  className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2.5 py-1 text-[11px] cursor-pointer transition-colors ${
                    active
                      ? 'border-[#d4a853]/75 bg-[#201d17] text-[#f4f2ee]'
                      : 'border-[rgba(244,242,238,0.08)] bg-[#18181c] text-[#b5b0a6] hover:border-[rgba(244,242,238,0.2)]'
                  }`}
                >
                  <Sprout className="h-3 w-3 text-[#3ea875]" />
                  <span className="font-medium">{s.cropName}</span>
                  <span className="font-mono-num text-[10px] text-[#3ea875]">x{count}</span>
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
                className={`rounded-[10px] border p-2.5 text-[11px] flex flex-col justify-between space-y-2 ${
                  isDone ? 'border-[#d4a853]/70 bg-[#201d15]' : 'border-[rgba(244,242,238,0.1)] bg-[#141418]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-[11px] text-[#7c776e]">Thửa #{plot.index + 1}</span>
                  <span
                    className="rounded-[5px] px-1.5 py-0.5 text-[10px] font-medium border"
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
                        className={`rounded-[6px] px-2 py-1 text-[10px] ${
                          suit.tier === 'ideal'
                            ? 'bg-[#122019] text-[#3ea875]'
                            : suit.tier === 'compatible'
                              ? 'bg-[#201d14] text-[#d4a853]'
                              : 'bg-[#201214] text-[#f87171]'
                        }`}
                      >
                        {suit.tier === 'ideal' ? 'Hợp đất' : suit.tier === 'compatible' ? 'Trồng tạm' : suit.reason}
                      </div>
                    )}
                    <button
                      disabled={!effectiveSeed || !suit.allowed}
                      onClick={() => effectiveSeed && store.plantSeed(plot.index, effectiveSeed)}
                      className="w-full rounded-[6px] border border-[#3ea875]/45 bg-[#122019] py-1.5 text-[11px] font-medium text-[#3ea875] hover:bg-[#172b20] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed truncate px-1"
                    >
                      {effectiveSeed && suit.allowed ? `Gieo ${SEED_MAP[effectiveSeed]?.cropName}` : 'Chưa thể gieo'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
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
                    <div className="font-mono-num text-[10px] text-[#9c968c]">
                      {isDone ? 'Đã chín' : !plot.watered ? 'Thiếu nước' : `${leftSec}s`}
                    </div>
                    <div className="flex gap-1">
                      {isDone ? (
                        <button
                          onClick={() => store.harvestPlot(plot.index)}
                          className="w-full rounded-[7px] bg-[#d4a853] py-1 text-[11px] font-semibold text-[#12100e] cursor-pointer"
                        >
                          Thu hoạch
                        </button>
                      ) : (
                        <>
                          <button
                            disabled={plot.watered}
                            onClick={() => store.waterPlot(plot.index)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-[6px] border border-[#5b9bd5]/40 bg-[#121c26] py-1 text-[10px] font-medium text-[#7dd3fc] disabled:opacity-35 cursor-pointer"
                          >
                            <Droplets className="h-3 w-3" />
                            <span>Tưới</span>
                          </button>
                          <button
                            disabled={plot.fertilized}
                            onClick={() => store.fertilizePlot(plot.index)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-[6px] border border-[#d4a853]/40 bg-[#201d17] py-1 text-[10px] font-medium text-[#d4a853] disabled:opacity-35 cursor-pointer"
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
              className={`rounded-[10px] border border-dashed border-[#d4a853]/50 bg-[#191611] p-4 flex flex-col items-center justify-center gap-1.5 text-center hover:bg-[#221d15] cursor-pointer ${
                unlockedPlots.length === 0 ? 'col-span-full py-6' : 'min-h-[116px]'
              }`}
            >
              <Lock className="h-4 w-4 text-[#d4a853]" />
              <span className="text-xs font-semibold text-[#f4f2ee]">
                {unlockedPlots.length === 0
                  ? 'Mua thửa ruộng đầu tiên để bắt đầu trồng trọt'
                  : `+ Mua thửa ruộng #${nextLockedPlot.index + 1}`}
              </span>
              <span className="font-mono-num text-[11px] font-medium text-[#d4a853]">
                {getFarmPlotUnlockFee(nextLockedPlot.index)} LT · {SOIL_META[getPlotSoilKind(nextLockedPlot.index)].label}
              </span>
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
