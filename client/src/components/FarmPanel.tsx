import React, { useEffect, useState } from 'react';
import { inkOf } from '../utils/tone';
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
      accent="#1a7d5c"
    >
      <div className="space-y-3">
        <ActivityIllustration
          kind="farming"
          ownedCount={unlockedPlots.length}
          readyCount={readyCount}
          label={`${char.farm.weather} · x${derived.farmSpeedMult}${climateSeeds.length ? ` · Hợp ${climateSeeds[0].cropName}` : ''}`}
        />

        {/* Minimal Manual Tools Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-well px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <CloudSun className="h-3.5 w-3.5 text-gold-ink" />
            {hasHoe ? (
              <span className="rounded bg-jade-wash border border-jade/40 px-1.5 py-0.5 text-2xs text-jade-ink">
                Cuốc OK
              </span>
            ) : (
              <button
                onClick={buyHoe}
                className="inline-flex items-center gap-1 rounded bg-azure px-2.5 py-1 text-2xs font-semibold text-white cursor-pointer"
              >
                <ShoppingBag className="h-3 w-3" />
                <span>Mua Cuốc (55 LT)</span>
              </button>
            )}
            <span className="text-2xs text-ink-3">Làm thủ công từng thửa ruộng</span>
          </div>

          <button
            onClick={() => store.setActiveModal('market')}
            className="inline-flex items-center gap-1 rounded-sm border border-gold/40 bg-well px-2.5 py-1 text-2xs font-medium text-gold-ink cursor-pointer"
          >
            <ShoppingBag className="h-3 w-3" />
            <span>Mua hạt tại Chợ</span>
          </button>
        </div>

        {/* Owned-Only Seeds Bar */}
        {ownedSeeds.length === 0 ? (
          <div className="rounded-md border border-dashed border-line bg-well px-3 py-2.5 text-center text-xs text-ink-3">
            Túi đồ chưa có hạt giống — ghé <b className="text-gold-ink">Chợ</b> để mua hạt trước khi gieo.
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-line bg-well p-2">
            <span className="text-2xs text-ink-3 px-1">Chọn hạt đang có:</span>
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
                  className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-2xs cursor-pointer transition-colors ${
                    active
                      ? 'border-gold/70 bg-well text-ink'
                      : 'border-line bg-well text-ink-3 hover:border-line-2'
                  }`}
                >
                  <Sprout className="h-3 w-3 text-jade-ink" />
                  <span className="font-medium">{s.cropName}</span>
                  <span className="font-mono-num text-2xs text-jade-ink">x{count}</span>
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
                className={`rounded-md border p-2.5 text-2xs flex flex-col justify-between space-y-2 ${
                  isDone ? 'border-gold/70 bg-well' : 'border-line bg-well'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono-num text-2xs text-ink-3">Thửa #{plot.index + 1}</span>
                  <span
                    className="rounded-sm px-1.5 py-0.5 text-2xs font-medium border"
                    style={{
                      color: inkOf(soilMeta.color),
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
                        className={`rounded-sm px-2 py-1 text-2xs ${
                          suit.tier === 'ideal'
                            ? 'bg-jade-wash text-jade-ink'
                            : suit.tier === 'compatible'
                              ? 'bg-gold-wash text-gold-ink'
                              : 'bg-cinnabar-wash text-cinnabar-ink'
                        }`}
                      >
                        {suit.tier === 'ideal' ? 'Hợp đất' : suit.tier === 'compatible' ? 'Trồng tạm' : suit.reason}
                      </div>
                    )}
                    <button
                      disabled={!effectiveSeed || !suit.allowed}
                      onClick={() => effectiveSeed && store.plantSeed(plot.index, effectiveSeed)}
                      className="w-full rounded-sm border border-jade/70 bg-jade-wash py-1.5 text-2xs font-medium text-jade-ink hover:bg-jade-wash cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed truncate px-1"
                    >
                      {effectiveSeed && suit.allowed ? `Gieo ${SEED_MAP[effectiveSeed]?.cropName}` : 'Chưa thể gieo'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-ink truncate">{seed.cropName}</span>
                      {plot.mutated && <span className="text-2xs text-gold-ink">Đột biến</span>}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded bg-well">
                      <div
                        className={`h-full transition-all ${isDone ? 'bg-gold' : 'bg-jade'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="font-mono-num text-2xs text-ink-3">
                      {isDone ? 'Đã chín' : !plot.watered ? 'Thiếu nước' : `${leftSec}s`}
                    </div>
                    <div className="flex gap-1">
                      {isDone ? (
                        <button
                          onClick={() => store.harvestPlot(plot.index)}
                          className="w-full rounded-sm bg-gold py-1 text-2xs font-semibold text-ink cursor-pointer"
                        >
                          Thu hoạch
                        </button>
                      ) : (
                        <>
                          <button
                            disabled={plot.watered}
                            onClick={() => store.waterPlot(plot.index)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-sm border border-azure/40 bg-azure-wash py-1 text-2xs font-medium text-azure-ink disabled:opacity-35 cursor-pointer"
                          >
                            <Droplets className="h-3 w-3" />
                            <span>Tưới</span>
                          </button>
                          <button
                            disabled={plot.fertilized}
                            onClick={() => store.fertilizePlot(plot.index)}
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-sm border border-gold/40 bg-well py-1 text-2xs font-medium text-gold-ink disabled:opacity-35 cursor-pointer"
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
              className={`rounded-md border border-dashed border-gold/70 bg-well p-4 flex flex-col items-center justify-center gap-1.5 text-center hover:bg-gold-wash cursor-pointer ${
                unlockedPlots.length === 0 ? 'col-span-full py-6' : 'min-h-[116px]'
              }`}
            >
              <Lock className="h-4 w-4 text-gold-ink" />
              <span className="text-xs font-semibold text-ink">
                {unlockedPlots.length === 0
                  ? 'Mua thửa ruộng đầu tiên để bắt đầu trồng trọt'
                  : `+ Mua thửa ruộng #${nextLockedPlot.index + 1}`}
              </span>
              <span className="font-mono-num text-2xs font-medium text-gold-ink">
                {getFarmPlotUnlockFee(nextLockedPlot.index)} LT · {SOIL_META[getPlotSoilKind(nextLockedPlot.index)].label}
              </span>
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
};
