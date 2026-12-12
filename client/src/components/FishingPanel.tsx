import React, { useEffect, useRef, useState } from 'react';
import { Anchor, ArrowUpCircle, Compass, Fish, MapPin, Sparkles, Trophy, Waves, Zap } from 'lucide-react';
import {
  FISH_SPECIES,
  FISHING_BAITS,
  FISHING_SPOTS,
  getNextFishingRod,
  getRodForRank,
} from '../../../shared/fishing';
import { createStaticItem } from '../../../shared/items';
import { getStrictCraftFee, getSystemSellAfterTax } from '../../../shared/economyConfig';
import { RANK_META } from '../../../shared/ranks';
import type { ItemInstance, RankTier } from '../../../shared/types';
import { sfx } from '../audio/sfx';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';

type FishPhase = 'idle' | 'waiting' | 'reeling';

interface CatchResult {
  fishItem: ItemInstance;
  fishName: string;
  rank: RankTier;
  weightKg: number;
  officialPrice: number;
  bonusText?: string;
}

export const FishingPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const fishingLocation = useGameStore((s) => s.fishingLocation);
  const store = useGameStore();
  const showFull = useShowFullDetails();

  const [spotId, setSpotId] = useState(FISHING_SPOTS[0].id);
  const [baitId, setBaitId] = useState<string>(FISHING_BAITS[0].templateId);
  const [phase, setPhase] = useState<FishPhase>('idle');
  const [lastCatch, setLastCatch] = useState<CatchResult | null>(null);

  useEffect(() => {
    if (fishingLocation.canFish && fishingLocation.allowedSpotIds.length > 0) {
      if (!fishingLocation.allowedSpotIds.includes(spotId)) {
        const bestAllowed = fishingLocation.allowedSpotIds[fishingLocation.allowedSpotIds.length - 1];
        setSpotId(bestAllowed);
      }
    } else if (phase !== 'idle') {
      if (waitTimerRef.current) clearTimeout(waitTimerRef.current);
      holdingRef.current = false;
      setPhase('idle');
    }
  }, [fishingLocation, spotId, phase]);

  // Real-time reeling minigame state (rendered smoothly via state updated inside rAF)
  const [barPos, setBarPos] = useState(0.5); // 0..1 center of green catch bar
  const [fishPos, setFishPos] = useState(0.5); // 0..1 fish position
  const [progress, setProgress] = useState(30); // 0..100

  const holdingRef = useRef(false);
  const simRef = useRef({
    barPos: 0.5,
    barVel: 0,
    fishPos: 0.5,
    fishTarget: 0.65,
    fishTimer: 0,
    progress: 35,
  });
  const waitTimerRef = useRef<number | null>(null);

  const curRodRank: RankTier = char?.fishing?.rodRank ?? 'F';
  const curRod = getRodForRank(curRodRank);
  const effectiveBarSize = Number(Math.max(0.14, curRod.barSize * 0.74).toFixed(3));
  const nextRod = getNextFishingRod(curRodRank);
  const selectedSpot = FISHING_SPOTS.find((s) => s.id === spotId) ?? FISHING_SPOTS[0];

  useEffect(() => {
    return () => {
      if (waitTimerRef.current) clearTimeout(waitTimerRef.current);
    };
  }, []);

  // Keyboard Space control for fishing minigame
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && phase === 'reeling') {
        e.preventDefault();
        holdingRef.current = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        holdingRef.current = false;
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [phase]);

  // Minigame simulation loop when reeling
  useEffect(() => {
    if (phase !== 'reeling') return;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = simRef.current;

      // Player net bar physics (hold = pull right/up, release = drift left/down)
      const accel = holdingRef.current ? 1.85 : -1.55;
      st.barVel = (st.barVel + accel * dt) * 0.92;
      st.barPos += st.barVel * dt;
      const halfBar = effectiveBarSize / 2;
      if (st.barPos < halfBar) {
        st.barPos = halfBar;
        st.barVel = 0;
      } else if (st.barPos > 1 - halfBar) {
        st.barPos = 1 - halfBar;
        st.barVel = 0;
      }

      // Fish movement (faster & harder in survival mode)
      st.fishTimer -= dt;
      if (st.fishTimer <= 0) {
        st.fishTimer = Math.max(0.24, 0.88 - selectedSpot.difficulty * 0.14);
        st.fishTarget = 0.08 + Math.random() * 0.84;
      }
      const fishSpd = 0.56 + selectedSpot.difficulty * 0.21;
      const diff = st.fishTarget - st.fishPos;
      st.fishPos += Math.sign(diff) * Math.min(Math.abs(diff), fishSpd * dt);

      // Overlap check
      const inside = Math.abs(st.fishPos - st.barPos) <= halfBar + 0.025;
      st.progress += (inside ? 24 : -26) * dt;
      st.progress = Math.max(0, Math.min(100, st.progress));

      setBarPos(st.barPos);
      setFishPos(st.fishPos);
      setProgress(st.progress);

      if (st.progress >= 100) {
        holdingRef.current = false;
        setPhase('idle');
        const activeBait = baitId && store.countTemplateInInventory(baitId) > 0 ? baitId : null;
        const caught = store.completeFishingCatch(spotId, activeBait, true);
        if (caught) setLastCatch(caught);
        return;
      }

      if (st.progress <= 0) {
        holdingRef.current = false;
        setPhase('idle');
        sfx.playHit();
        store.pushToast('Cá Giật Đứt Dây!', 'Hãy giữ Space hoặc chuột để giữ thanh xanh theo sát cá!', 'warn');
        return;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase, spotId, baitId, effectiveBarSize, selectedSpot.difficulty]);

  if (!char) return null;

  const startCast = () => {
    if (!fishingLocation.canFish || !fishingLocation.allowedSpotIds.includes(selectedSpot.id)) {
      store.pushToast(
        '🚫 Không Thể Thả Cần Trên Đất Liền!',
        fishingLocation.reason ?? 'Hãy di chuyển ra bờ Hồ hoặc tới Biển Sâu (Long Cung)!',
        'warn'
      );
      return;
    }
    if (char.stamina < 15) {
      store.pushToast('😮‍💨 Hết Thể Lực!', 'Cần tối thiểu 15 Thể Lực để quăng cần câu.', 'warn');
      return;
    }
    if (char.level < selectedSpot.minLevel || phase !== 'idle') return;
    setLastCatch(null);
    setPhase('waiting');
    sfx.playCaptureThrow();

    const waitMs = 800 + Math.floor(Math.random() * 850);
    waitTimerRef.current = window.setTimeout(() => {
      simRef.current = {
        barPos: 0.5,
        barVel: 0,
        fishPos: 0.5,
        fishTarget: 0.25 + Math.random() * 0.5,
        fishTimer: 0.4,
        progress: 38,
      };
      setBarPos(0.5);
      setFishPos(0.5);
      setProgress(38);
      setPhase('reeling');
      sfx.playSystemDing();
    }, waitMs);
  };

  const quickCatch = () => {
    if (!fishingLocation.canFish || !fishingLocation.allowedSpotIds.includes(selectedSpot.id)) {
      store.pushToast(
        '🚫 Không Thể Câu Trên Đất Liền!',
        fishingLocation.reason ?? 'Hãy di chuyển ra bờ Hồ hoặc tới Biển Sâu (Long Cung)!',
        'warn'
      );
      return;
    }
    if (char.level < selectedSpot.minLevel || phase !== 'idle') return;
    const activeBait = baitId && store.countTemplateInInventory(baitId) > 0 ? baitId : null;
    const caught = store.completeFishingCatch(spotId, activeBait, false);
    if (caught) setLastCatch(caught);
  };

  const spotAllowedByWater =
    fishingLocation.canFish && fishingLocation.allowedSpotIds.includes(selectedSpot.id);
  const canFishNow = spotAllowedByWater && char.level >= selectedSpot.minLevel;

  const buyQuickBait = (bId: string, price: number, name: string) => {
    if (!store.spendGold(price, `Mua ${name}`)) return;
    store.addItemToInventory(createStaticItem(bId, 1));
    sfx.playTrade();
  };

  const caughtSpecies = char.fishing?.caughtSpecies ?? [];
  const fishInBag = char.inventory.filter((i) => i.category === 'fish');

  return (
    <ModalShell
      title="Hồ Câu Vạn Giới — Câu Cá & Thủy Tộc (F → SSS)"
      subtitle={`Đã câu ${char.fishing?.totalCatches ?? 0} con • Bộ sưu tập ${caughtSpecies.length}/${FISH_SPECIES.length} loài • Bán Hệ Thống hoặc tuồn Chợ Đen kiếm lời!`}
      accent="#38bdf8"
    >
      <div className="grid gap-4 lg:grid-cols-12">
        {/* LEFT COLUMN: SPOTS, ROD & BAIT */}
        <div className="lg:col-span-5 space-y-3">
          {/* Rod Card */}
          <div
            className="rounded-xl border p-3 text-xs"
            style={{ borderColor: RANK_META[curRod.rank].border, background: RANK_META[curRod.rank].bg }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{curRod.icon}</span>
                <div>
                  <div className="flex items-center gap-1.5 font-extrabold text-white">
                    <RankBadge rank={curRod.rank} />
                    <span>{curRod.name}</span>
                  </div>
                  <div className="text-[11px] text-cyan-200">
                    +{curRod.luckBonus} May Mắn • Thanh kéo {Math.round(curRod.barSize * 100)}%
                  </div>
                </div>
              </div>
            </div>

            {nextRod ? (
              <div className="mt-2.5 rounded-lg border border-slate-800 bg-slate-950/80 p-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-amber-300">Lên [{nextRod.rank}] {nextRod.name}</span>
                  <span className="font-bold text-yellow-300">{getStrictCraftFee(nextRod.upgradeGold)} LT</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-2 text-[10px]">
                  {nextRod.upgradeMaterials.map((m) => {
                    const have = store.countTemplateInInventory(m.templateId);
                    return (
                      <span key={m.templateId} className={have >= m.count ? 'text-emerald-300' : 'text-rose-300'}>
                        {m.name}: {have}/{m.count}
                      </span>
                    );
                  })}
                </div>
                <button
                  onClick={store.upgradeFishingRod}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 py-1.5 text-[11px] font-extrabold text-slate-950 cursor-pointer hover:brightness-110"
                >
                  <ArrowUpCircle className="h-3.5 w-3.5" /> Nâng Cấp Cần Câu
                </button>
              </div>
            ) : (
              <div className="mt-2 text-[11px] font-bold text-amber-300">👑 Cần câu đã đạt cực hạn Hồng Mông SSS!</div>
            )}
          </div>

          {/* Fishing Spots */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3 text-xs space-y-1.5">
            <div className="font-extrabold uppercase text-[10px] tracking-wider text-cyan-300">
              Chọn Bãi Câu ({FISHING_SPOTS.length} khu — Phải đứng đúng Hồ / Biển)
            </div>
            {FISHING_SPOTS.map((sp) => {
              const levelLocked = char.level < sp.minLevel;
              const waterLocked = !fishingLocation.canFish || !fishingLocation.allowedSpotIds.includes(sp.id);
              const locked = levelLocked || waterLocked;
              const active = spotId === sp.id;
              return (
                <button
                  key={sp.id}
                  disabled={locked || phase !== 'idle'}
                  onClick={() => setSpotId(sp.id)}
                  className={`w-full rounded-xl border p-2 text-left transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    active && !waterLocked
                      ? 'border-cyan-400 bg-cyan-500/15'
                      : 'border-slate-800 bg-slate-900/70 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">
                      {sp.icon} {sp.name}
                    </span>
                    <span className="text-[10px] font-bold" style={{ color: sp.color }}>
                      {sp.ranks.join('–')} • Lv.{sp.minLevel}+
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10px]">
                    <span className="text-slate-400">Yêu cầu: {sp.requiredWaterLabel}</span>
                    {waterLocked && <span className="text-rose-300 font-semibold">Chưa tới nơi</span>}
                  </div>
                  {showFull && <div className="text-[10px] text-slate-400 mt-0.5">{sp.desc}</div>}
                </button>
              );
            })}
          </div>

          {/* Baits */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3 text-xs">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-extrabold uppercase text-[10px] tracking-wider text-emerald-300">
                Chọn Mồi Câu
              </span>
              {showFull && <span className="text-[10px] text-slate-400">Tăng bậc cá & cân nặng</span>}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {FISHING_BAITS.map((b) => {
                const count = store.countTemplateInInventory(b.templateId);
                const selected = baitId === b.templateId;
                return (
                  <div
                    key={b.templateId}
                    onClick={() => setBaitId(b.templateId)}
                    className={`rounded-xl border p-2 cursor-pointer transition ${
                      selected ? 'border-emerald-400 bg-emerald-500/15' : 'border-slate-800 bg-slate-900/70'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-white">
                      <span className="truncate">
                        {b.icon} {b.name.split(' ').slice(1, 3).join(' ')}
                      </span>
                      <span className={count > 0 ? 'text-emerald-300' : 'text-rose-400'}>x{count}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                      <span>+{b.luckBonus} LUK</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          buyQuickBait(b.templateId, b.price, b.name);
                        }}
                        className="rounded bg-amber-400/20 px-1.5 py-0.5 font-bold text-amber-200 hover:bg-amber-400/35 cursor-pointer"
                      >
                        +{b.price} LT
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: REAL-TIME MINIGAME + LAST CATCH + COLLECTION */}
        <div className="lg:col-span-7 space-y-3">
          {/* Water Proximity Gate Banner */}
          <div
            className={`rounded-2xl border p-3.5 text-xs ${
              fishingLocation.canFish
                ? 'border-emerald-400/50 bg-emerald-950/35 text-emerald-100'
                : 'border-rose-500/50 bg-rose-950/40 text-rose-100'
            }`}
          >
            {fishingLocation.canFish ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-emerald-200">
                  <Waves className="h-4 w-4 text-cyan-300" />
                  <span>Đang đứng tại: {fishingLocation.locationLabel}</span>
                </div>
                <span className="text-[11px] text-emerald-300 font-semibold">✓ Đủ điều kiện thả cần!</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 font-extrabold text-rose-200">
                  <Compass className="h-4 w-4 text-rose-300" />
                  <span>Không Thể Câu Cá Trên Đất Liền!</span>
                </div>
                <p className="text-[11px] text-rose-200/90 leading-snug">{fishingLocation.reason}</p>
                {fishingLocation.nearestWaterDistM !== undefined && (
                  <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>
                      {fishingLocation.nearestWaterLabel ?? 'Hồ nước gần nhất'} • Cách ~{fishingLocation.nearestWaterDistM}m
                      {fishingLocation.nearestWaterX !== undefined && fishingLocation.nearestWaterY !== undefined
                        ? ` (${Math.round(fishingLocation.nearestWaterX)}, ${Math.round(fishingLocation.nearestWaterY)})`
                        : ''}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Interactive Lake Stage */}
          <div className="rounded-2xl border border-cyan-500/40 bg-gradient-to-b from-slate-950 via-sky-950/40 to-cyan-950/60 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <div className="text-sm font-extrabold" style={{ color: selectedSpot.color }}>
                  {selectedSpot.icon} {selectedSpot.name}
                </div>
                <div className="text-[11px] text-slate-300">
                  Cá trong túi: <b className="text-cyan-300">{fishInBag.length}</b> con • Kỷ lục:{' '}
                  <b className="text-amber-300">
                    {char.fishing?.biggestFishKg ? `${char.fishing.biggestFishName} (${char.fishing.biggestFishKg}kg)` : 'Chưa có'}
                  </b>
                </div>
              </div>
              <button
                onClick={() => store.setActiveModal('market')}
                className="rounded-xl border border-yellow-400/50 bg-yellow-400/15 px-3 py-1.5 font-extrabold text-yellow-200 hover:bg-yellow-400/25 cursor-pointer"
              >
                💰 Bán Cá (Hệ Thống / Chợ Đen)
              </button>
            </div>

            {/* Visual Water Stage */}
            <div className="relative rounded-xl border border-cyan-400/30 bg-slate-950/80 p-4 overflow-hidden">
              {phase === 'idle' && (
                <div className="py-5 text-center space-y-3">
                  <div className="text-3xl">🎣</div>
                  <div className="text-slate-200 font-semibold">
                    {showFull
                      ? 'Thả cần để chơi Minigame giữ [Space] hoặc chuột (+14 May Mắn & cơ hội cá khổng lồ x1.45) hoặc Câu Nhanh Auto!'
                      : 'Chọn chế độ câu:'}
                  </div>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <button
                      onClick={startCast}
                      disabled={!canFishNow}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Anchor className="h-4 w-4" /> Thả Cần Câu Tay (+LUK)
                    </button>
                    <button
                      onClick={quickCatch}
                      disabled={!canFishNow}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-2.5 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Zap className="h-4 w-4" /> Câu Nhanh (35% • 25 TL)
                    </button>
                  </div>
                </div>
              )}

              {phase === 'waiting' && (
                <div className="py-7 text-center space-y-2">
                  <div className="text-4xl animate-bounce">🔴</div>
                  <div className="text-sm font-extrabold text-cyan-300">Phao đang nhấp nhô... Chờ cá cắn câu!</div>
                </div>
              )}

              {phase === 'reeling' && (
                <div className="space-y-3 py-2">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="text-amber-300 animate-pulse">🐟 CÁ ĐANG CẮN CÂU!</span>
                    <span className="text-cyan-300">Tiến độ: {Math.round(progress)}%</span>
                  </div>

                  {/* Progress bar */}
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-900 border border-slate-700">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-75"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  {/* Water Tension Track */}
                  <div
                    onMouseDown={() => (holdingRef.current = true)}
                    onMouseUp={() => (holdingRef.current = false)}
                    onMouseLeave={() => (holdingRef.current = false)}
                    className="relative h-12 w-full rounded-xl border-2 border-cyan-400/60 bg-sky-950/70 select-none cursor-pointer overflow-hidden"
                  >
                    {/* Player Green Catch Zone */}
                    <div
                      className="absolute top-1 bottom-1 rounded-lg border-2 border-emerald-300 bg-emerald-400/30"
                      style={{
                        width: `${effectiveBarSize * 100}%`,
                        left: `${Math.max(0, Math.min(1 - effectiveBarSize, barPos - effectiveBarSize / 2)) * 100}%`,
                      }}
                    />
                    {/* Swimming Fish */}
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-2xl transition-none"
                      style={{ left: `${fishPos * 100}%` }}
                    >
                      🐟
                    </div>
                  </div>

                  <button
                    onMouseDown={() => (holdingRef.current = true)}
                    onMouseUp={() => (holdingRef.current = false)}
                    onMouseLeave={() => (holdingRef.current = false)}
                    onTouchStart={() => (holdingRef.current = true)}
                    onTouchEnd={() => (holdingRef.current = false)}
                    className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-3 text-sm font-black text-slate-950 shadow-lg active:scale-[0.99] cursor-pointer select-none"
                  >
                    GIỮ CHUỘT HOẶC PHÍM [SPACE] ĐỂ KÉO LƯỚI BẮT CÁ!
                  </button>
                </div>
              )}
            </div>

            {/* Last Catch Result Card */}
            {lastCatch && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/60 bg-slate-950/90 p-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{lastCatch.fishItem.icon}</span>
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                      <RankBadge rank={lastCatch.rank} />
                      <span>{lastCatch.fishName}</span>
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Sau thuế Thương Hội 15%: <b className="text-emerald-300">{getSystemSellAfterTax(lastCatch.officialPrice).net} LT</b> (Niêm yết {lastCatch.officialPrice} LT) • Chợ Đen ước tính:{' '}
                      <b className="text-fuchsia-300">~{Math.round(lastCatch.officialPrice * 1.9)} LT</b>
                      {lastCatch.bonusText && <span className="ml-2 text-amber-300 font-bold">{lastCatch.bonusText}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex gap-1.5">
                  <button
                    onClick={() => store.sellToSystemFixed(lastCatch.fishItem.uid, 1)}
                    className="rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 cursor-pointer"
                  >
                    Bán Niêm Yết (+{getSystemSellAfterTax(lastCatch.officialPrice).net} LT)
                  </button>
                  <button
                    onClick={() => store.setActiveModal('market')}
                    className="rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/50 px-2.5 py-1.5 text-[11px] font-bold text-fuchsia-200 cursor-pointer"
                  >
                    Qua Chợ Đen
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Fish Collection Encyclopedia (16 species) */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-3 text-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-300">
                <Trophy className="h-3.5 w-3.5" /> Đồ Giám Thủy Tộc ({caughtSpecies.length}/{FISH_SPECIES.length})
              </span>
              {showFull && (
                <span className="inline-flex items-center gap-1 text-[10px] text-cyan-300">
                  <Fish className="h-3 w-3" /> <Sparkles className="h-3 w-3" /> Cá bậc B–SSS có thể rơi Vảy Long Ngư & Rương Báu
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto pr-1">
              {FISH_SPECIES.map((f) => {
                const caught = caughtSpecies.includes(f.id);
                return (
                  <div
                    key={f.id}
                    className={`rounded-lg border p-2 ${
                      caught ? 'border-slate-700 bg-slate-900' : 'border-slate-800/60 bg-slate-950 opacity-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>{f.icon}</span>
                      <RankBadge rank={f.rank} />
                    </div>
                    <div className="mt-1 font-bold text-[11px] text-white truncate">{f.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {f.minKg}–{f.maxKg}kg • {f.basePrice} LT
                    </div>
                    {showFull && <div className="mt-1 text-[10px] leading-tight text-slate-300">{f.desc}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
