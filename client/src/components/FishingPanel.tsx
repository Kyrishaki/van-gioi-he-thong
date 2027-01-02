import React, { useEffect, useRef, useState } from 'react';
import { inkOf } from '../utils/tone';
import { Anchor, ArrowUpCircle, Compass, Fish, Heart, MapPin, ShieldAlert, ShoppingBag, Waves, Zap } from 'lucide-react';
import {
  FISH_SPECIES,
  FISHING_BAITS,
  FISHING_LURES,
  FISHING_SPOTS,
  getDailyAutoFishStatus,
  getFishingLocationForZone,
  getNextFishingRod,
  getRodForRank,
  MAX_DAILY_AUTO_FISH,
  validateFishingCast,
} from '../../../shared/fishing';
import { createStaticItem } from '../../../shared/items';
import { getStrictCraftFee, getSystemSellAfterTax } from '../../../shared/economyConfig';
import type { RngRollRecord } from '../../../shared/numericCombat';
import { RANK_META } from '../../../shared/ranks';
import type { ItemInstance, RankTier } from '../../../shared/types';
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { ActivityIllustration } from './ActivityIllustration';
import { DiceRollSpinner } from './DiceRollSpinner';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';

type FishPhase = 'idle' | 'waiting' | 'reeling';
type FishingMode = 'bait' | 'lure';

interface CatchResult {
  fishItem: ItemInstance;
  fishName: string;
  rank: RankTier;
  weightKg: number;
  officialPrice: number;
  bonusText?: string;
  lureRemaining?: number;
}

export const FishingPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);

  const [mode, setMode] = useState<FishingMode>('bait');
  const [spotId, setSpotId] = useState(FISHING_SPOTS[0].id);
  const [baitId, setBaitId] = useState<string>(FISHING_BAITS[0].templateId);
  const [lureId, setLureId] = useState<string>(FISHING_LURES[0].templateId);
  const [phase, setPhase] = useState<FishPhase>('idle');
  const [lastCatch, setLastCatch] = useState<CatchResult | null>(null);
  const [failNotice, setFailNotice] = useState<string | null>(null);
  const [lastFishRoll, setLastFishRoll] = useState<RngRollRecord | null>(null);
  const [fishRollSeq, setFishRollSeq] = useState(0);
  const [showBuySupplies, setShowBuySupplies] = useState(false);

  // Direct DOM refs — zero React re-renders during the entire reeling loop
  const holdingRef = useRef(false);
  const moveLeftRef = useRef(false);
  const moveRightRef = useRef(false);
  const trackTargetRef = useRef<number | null>(null);
  const trackElRef = useRef<HTMLDivElement | null>(null);
  const barElRef = useRef<HTMLDivElement | null>(null);
  const fishElRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const progressPctRef = useRef<HTMLSpanElement | null>(null);
  const reelStateRef = useRef<HTMLSpanElement | null>(null);
  const holdBtnRef = useRef<HTMLButtonElement | null>(null);

  const simRef = useRef({
    barPos: 0.5,
    barVel: 0,
    fishPos: 0.5,
    fishVel: 0,
    fishTarget: 0.65,
    fishTimer: 0,
    progress: 45,
    lastPctInt: -1,
    lastInside: false,
    lastHoldingUi: false,
  });
  const waitTimerRef = useRef<number | null>(null);

  const fishingLocation = char ? getFishingLocationForZone(char.currentZone) : null;

  useEffect(() => {
    if (!fishingLocation) return;
    if (fishingLocation.canFish && fishingLocation.allowedSpotIds.length > 0) {
      if (!fishingLocation.allowedSpotIds.includes(spotId)) {
        setSpotId(fishingLocation.allowedSpotIds[fishingLocation.allowedSpotIds.length - 1]);
      }
    } else if (phase !== 'idle') {
      if (waitTimerRef.current) clearTimeout(waitTimerRef.current);
      holdingRef.current = false;
      setPhase('idle');
    }
  }, [fishingLocation?.canFish, fishingLocation?.allowedSpotIds.join(','), spotId, phase]);

  const curRodRank: RankTier = char?.fishing?.rodRank ?? 'F';
  const curRod = getRodForRank(curRodRank);
  const effectiveBarSize = Number(Math.max(0.24, curRod.barSize * 0.95).toFixed(3));
  const nextRod = getNextFishingRod(curRodRank);
  const selectedSpot = FISHING_SPOTS.find((s) => s.id === spotId) ?? FISHING_SPOTS[0];
  const selectedBait = FISHING_BAITS.find((b) => b.templateId === baitId) ?? FISHING_BAITS[0];
  const selectedLure = FISHING_LURES.find((l) => l.templateId === lureId) ?? FISHING_LURES[0];

  useEffect(() => {
    return () => {
      if (waitTimerRef.current) clearTimeout(waitTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (phase !== 'reeling') return;
      if (e.code === 'Space') {
        e.preventDefault();
        holdingRef.current = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        moveRightRef.current = true;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        moveLeftRef.current = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') holdingRef.current = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') moveRightRef.current = false;
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveLeftRef.current = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'reeling') {
      holdingRef.current = false;
      moveLeftRef.current = false;
      moveRightRef.current = false;
      trackTargetRef.current = null;
      return;
    }

    const releaseAll = () => {
      holdingRef.current = false;
      trackTargetRef.current = null;
    };
    const releaseBlur = () => {
      releaseAll();
      moveLeftRef.current = false;
      moveRightRef.current = false;
    };
    window.addEventListener('pointerup', releaseAll);
    window.addEventListener('mouseup', releaseAll);
    window.addEventListener('pointercancel', releaseAll);
    window.addEventListener('blur', releaseBlur);

    let rafId = 0;
    let last = performance.now();
    const halfBar = effectiveBarSize / 2;

    const paint = (st: typeof simRef.current, inside: boolean) => {
      const trackW = trackElRef.current?.clientWidth ?? 0;
      if (barElRef.current && trackW > 0) {
        const xPx = Math.max(0, Math.min(1 - effectiveBarSize, st.barPos - halfBar)) * trackW;
        barElRef.current.style.transform = `translate3d(${xPx.toFixed(1)}px, 0, 0)`;
        if (inside !== st.lastInside) {
          st.lastInside = inside;
          barElRef.current.style.borderColor = inside ? '#4ade80' : '#1a7d5c';
          barElRef.current.style.backgroundColor = inside ? 'rgba(62,168,117,0.38)' : 'rgba(62,168,117,0.18)';
        }
      }
      if (fishElRef.current && trackW > 0) {
        const fxPx = st.fishPos * trackW;
        fishElRef.current.style.transform = `translate3d(${fxPx.toFixed(1)}px, -50%, 0) translateX(-50%)`;
      }
      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${(st.progress / 100).toFixed(4)})`;
      }
      const pctInt = Math.round(st.progress);
      if (progressPctRef.current && pctInt !== st.lastPctInt) {
        st.lastPctInt = pctInt;
        progressPctRef.current.textContent = `${pctInt}%`;
      }
      const isActiveHold = holdingRef.current || moveRightRef.current || moveLeftRef.current || trackTargetRef.current !== null;
      if (reelStateRef.current) {
        reelStateRef.current.textContent = inside
          ? 'Cá đang cắn câu · Đang bám cá!'
          : isActiveHold
            ? 'Cá đang cắn câu · Đang kéo'
            : 'Cá đang cắn câu · Đang thả';
      }
      if (holdBtnRef.current && isActiveHold !== st.lastHoldingUi) {
        st.lastHoldingUi = isActiveHold;
        holdBtnRef.current.style.backgroundColor = isActiveHold ? '#1a7d5c' : '#f0b429';
        holdBtnRef.current.style.color = isActiveHold ? '#ffffff' : '#12303a';
      }
    };

    paint(simRef.current, Math.abs(simRef.current.fishPos - simRef.current.barPos) <= halfBar + 0.045);

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const st = simRef.current;

      if (trackTargetRef.current !== null) {
        const clampedT = Math.max(halfBar, Math.min(1 - halfBar, trackTargetRef.current));
        const alpha = 1 - Math.exp(-18 * dt);
        st.barPos += (clampedT - st.barPos) * alpha;
        st.barVel = 0;
      } else {
        const pushDir =
          moveLeftRef.current && !moveRightRef.current
            ? -1
            : moveRightRef.current || holdingRef.current
              ? 1
              : 0;
        const accel = pushDir === 1 ? 4.2 : pushDir === -1 ? -4.2 : -2.5;
        const drag = Math.exp(-4.8 * dt);
        st.barVel = Math.max(-1.45, Math.min(1.45, (st.barVel + accel * dt) * drag));
        st.barPos += st.barVel * dt;
      }
      if (st.barPos < halfBar) {
        st.barPos = halfBar;
        st.barVel = 0;
      } else if (st.barPos > 1 - halfBar) {
        st.barPos = 1 - halfBar;
        st.barVel = 0;
      }

      st.fishTimer -= dt;
      if (st.fishTimer <= 0) {
        st.fishTimer = Math.max(0.45, 1.15 - selectedSpot.difficulty * 0.12);
        st.fishTarget = 0.1 + Math.random() * 0.8;
      }
      const maxFishSpd = 0.4 + selectedSpot.difficulty * 0.13;
      const diff = st.fishTarget - st.fishPos;
      const desiredVel = Math.max(-maxFishSpd, Math.min(maxFishSpd, diff * 2.6));
      st.fishVel += (desiredVel - st.fishVel) * (1 - Math.exp(-5.5 * dt));
      st.fishPos = Math.max(0.05, Math.min(0.95, st.fishPos + st.fishVel * dt));

      const inside = Math.abs(st.fishPos - st.barPos) <= halfBar + 0.045;
      st.progress += (inside ? 38 : -11) * dt;
      st.progress = Math.max(0, Math.min(100, st.progress));

      paint(st, inside);

      if (st.progress >= 100) {
        releaseBlur();
        setPhase('idle');
        setFailNotice(null);
        const rolled = 1 + Math.floor(Math.random() * 100);
        const caught = useGameStore.getState().completeFishingCatch({
          spotId,
          mode,
          baitId: mode === 'bait' ? baitId : null,
          lureId: mode === 'lure' ? lureId : null,
          manualBonus: true,
        });
        setLastFishRoll({
          label: 'Quay phẩm cá (kéo tay)',
          formula: '1d100 ≤ 100%',
          rolled,
          target: 100,
          success: Boolean(caught),
        });
        setFishRollSeq((n) => n + 1);
        if (caught) setLastCatch(caught);
        return;
      }

      if (st.progress <= 0) {
        releaseBlur();
        setPhase('idle');
        sfx.playHit();
        useGameStore.getState().consumeFishingFailResources(mode, baitId, lureId);
        const msg =
          mode === 'bait'
            ? 'Cá đã giật đứt dây! Đã mất 1 mồi tươi. Bấm/kéo trực tiếp trên thanh nước hoặc giữ [Space] / [←][→].'
            : 'Cá đã thoát! Mồi Lure bị hao 3 độ bền.';
        setFailNotice(msg);
        useGameStore.getState().pushToast('Cá giật đứt dây!', msg, 'warn');
        return;
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointerup', releaseAll);
      window.removeEventListener('mouseup', releaseAll);
      window.removeEventListener('pointercancel', releaseAll);
      window.removeEventListener('blur', releaseBlur);
    };
  }, [phase, spotId, mode, baitId, lureId, effectiveBarSize, selectedSpot.difficulty]);

  if (!char || !fishingLocation) return null;

  const store = useGameStore.getState();

  const hasRod = store.countTemplateInInventory('tool_fishing_rod') > 0 || curRodRank !== 'F';
  const baitCount = store.countTemplateInInventory(baitId);
  const lureCount = store.countTemplateInInventory(lureId);

  const castValidation = validateFishingCast({
    hasRod,
    mode,
    baitCount,
    lureCount,
    location: fishingLocation,
    spotId: selectedSpot.id,
    charLevel: char.level,
    spotMinLevel: selectedSpot.minLevel,
    quickMode: false,
  });

  const quickValidation = validateFishingCast({
    hasRod,
    mode,
    baitCount,
    lureCount,
    location: fishingLocation,
    spotId: selectedSpot.id,
    charLevel: char.level,
    spotMinLevel: selectedSpot.minLevel,
    quickMode: true,
  });

  const startCast = () => {
    if (!castValidation.ok) {
      store.pushToast('Chưa đủ điều kiện câu', castValidation.reason ?? 'Kiểm tra cần câu, mồi và vùng nước.', 'warn');
      return;
    }
    if (char.stamina < 10) {
      store.pushToast('Hết thể lực', 'Cần tối thiểu 10 thể lực để quăng cần.', 'warn');
      return;
    }
    if (phase !== 'idle') return;
    setLastCatch(null);
    setFailNotice(null);
    setPhase('waiting');
    sfx.playCaptureThrow();

    const waitMs = mode === 'lure' ? 400 + Math.floor(Math.random() * 300) : 450 + Math.floor(Math.random() * 350);
    waitTimerRef.current = window.setTimeout(() => {
      simRef.current = {
        barPos: 0.5,
        barVel: 0,
        fishPos: 0.5,
        fishVel: 0,
        fishTarget: 0.25 + Math.random() * 0.5,
        fishTimer: 0.5,
        progress: 45,
        lastPctInt: -1,
        lastInside: false,
        lastHoldingUi: false,
      };
      setPhase('reeling');
      sfx.playSystemDing();
    }, waitMs);
  };

  const quickCatch = () => {
    const autoSt = getDailyAutoFishStatus(char.fishing);
    if (autoSt.remaining <= 0) {
      store.pushToast('Hết lượt tự động câu', `Đã dùng hết ${MAX_DAILY_AUTO_FISH}/${MAX_DAILY_AUTO_FISH} lượt hôm nay.`, 'warn');
      return;
    }
    if (!quickValidation.ok || phase !== 'idle') {
      store.pushToast('Không thể câu nhanh', quickValidation.reason ?? 'Kiểm tra điều kiện câu.', 'warn');
      return;
    }
    const caught = store.completeFishingCatch({
      spotId,
      mode: 'bait',
      baitId,
      lureId: null,
      manualBonus: false,
    });
    const rolled = caught ? 1 + Math.floor(Math.random() * 70) : 71 + Math.floor(Math.random() * 30);
    setLastFishRoll({
      label: 'Câu nhanh / Tự động (1d100)',
      formula: '1d100 ≤ 70%',
      rolled,
      target: 70,
      success: Boolean(caught),
    });
    setFishRollSeq((n) => n + 1);
    if (caught) setLastCatch(caught);
  };

  const handleRestoreStamina = () => {
    const maxSt = derived?.maxStamina ?? 100;
    store.updateCharacter((prev) => ({ ...prev, stamina: maxSt }));
    sfx.playSystemDing();
    store.pushToast('Đã hồi thể lực', `Thể lực đầy ${Math.round(maxSt)}/${Math.round(maxSt)}.`, 'system');
  };

  const buyRod = () => {
    if (!store.spendGold(65, 'Mua Cần Câu Trúc Tân Thủ')) return;
    store.addItemToInventory(createStaticItem('tool_fishing_rod', 1));
    sfx.playTrade();
    store.pushToast('Đã mua Cần Câu Trúc', 'Giờ bạn có thể chọn mồi tươi hoặc Lure để câu cá.', 'loot');
  };

  const buyItem = (templateId: string, price: number, name: string) => {
    if (!store.spendGold(price, `Mua ${name}`)) return;
    store.addItemToInventory(createStaticItem(templateId, 1));
    sfx.playTrade();
  };

  const caughtSpecies = char.fishing?.caughtSpecies ?? [];
  const fishInBag = char.inventory.filter((i) => i.category === 'fish');
  const autoStatus = getDailyAutoFishStatus(char.fishing);
  const maxStamina = Math.round(derived?.maxStamina ?? 100);
  const curStamina = Math.round(char.stamina ?? maxStamina);
  const staminaPct = Math.max(0, Math.min(100, (curStamina / Math.max(1, maxStamina)) * 100));

  return (
    <ModalShell
      title="Hồ Câu Vạn Giới"
      subtitle={`Đã câu ${char.fishing?.totalCatches ?? 0} con · Bộ sưu tập ${caughtSpecies.length}/${FISH_SPECIES.length} loài`}
      accent="#17608f"
    >
      <div className="grid gap-3 lg:grid-cols-12">
        {/* LEFT COLUMN: ROD, MODE (BAIT/LURE), SPOTS */}
        <div className="lg:col-span-5 space-y-2">
          {/* Rod Card */}
          <div
            className="rounded-lg border p-3.5 text-xs space-y-2.5"
            style={{
              borderColor: hasRod ? RANK_META[curRod.rank].border : 'rgba(220,76,76,0.45)',
              background: hasRod ? RANK_META[curRod.rank].bg : 'var(--color-cinnabar-wash)',
            }}
          >
            {hasRod ? (
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-ink">
                    <RankBadge rank={curRod.rank} />
                    <span>{curRod.name}</span>
                  </div>
                  <div className="font-mono-num text-2xs text-ink-3">
                    +{curRod.luckBonus} May mắn · Thanh kéo {Math.round(effectiveBarSize * 100)}%
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-cinnabar-ink">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>Chưa có Cần Câu</span>
                </div>
                <button
                  onClick={buyRod}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-azure py-2 text-xs font-medium text-white cursor-pointer hover:bg-azure-2"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  <span>Mua Cần Câu Trúc (65 LT)</span>
                </button>
              </div>
            )}

            {hasRod && nextRod && (
              <div className="rounded-md border border-line bg-well p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-2xs">
                  <span className="font-medium text-ink">Nâng lên [{nextRod.rank}] {nextRod.name}</span>
                  <span className="font-mono-num font-medium text-gold-ink">{getStrictCraftFee(nextRod.upgradeGold)} LT</span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono-num text-2xs">
                  {nextRod.upgradeMaterials.map((m) => {
                    const have = store.countTemplateInInventory(m.templateId);
                    return (
                      <span key={m.templateId} className={have >= m.count ? 'text-jade-ink' : 'text-cinnabar-ink'}>
                        {m.name}: {have}/{m.count}
                      </span>
                    );
                  })}
                </div>
                <button
                  onClick={store.upgradeFishingRod}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-sm bg-gold py-1.5 text-2xs font-semibold text-ink cursor-pointer hover:brightness-105"
                >
                  <ArrowUpCircle className="h-3.5 w-3.5" />
                  <span>Nâng cấp cần câu</span>
                </button>
              </div>
            )}
          </div>

          {/* Mode Toggle: Live Bait vs Reusable Lure */}
          <div className="rounded-lg border border-line bg-well p-3 text-xs space-y-2.5">
            <div className="grid grid-cols-2 gap-1 rounded-md bg-well p-1 border border-line">
              <button
                type="button"
                disabled={phase !== 'idle'}
                onClick={() => setMode('bait')}
                className={`rounded-sm py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  mode === 'bait' ? 'bg-azure text-white' : 'text-ink-3 hover:text-ink'
                }`}
              >
                Câu Mồi Tươi
              </button>
              <button
                type="button"
                disabled={phase !== 'idle'}
                onClick={() => setMode('lure')}
                className={`rounded-sm py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  mode === 'lure' ? 'bg-azure text-white' : 'text-ink-3 hover:text-ink'
                }`}
              >
                Câu Lure (Mồi giả)
              </button>
            </div>

            {mode === 'bait' ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-2xs text-ink-3">
                  <span>{showBuySupplies ? 'Tất cả mồi tươi' : 'Mồi đang có'}</span>
                  <button
                    type="button"
                    onClick={() => setShowBuySupplies((v) => !v)}
                    className="text-2xs font-medium text-gold-ink hover:underline cursor-pointer"
                  >
                    {showBuySupplies ? 'Chỉ hiện đang có' : '+ Mua mồi'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {FISHING_BAITS.filter((b) => showBuySupplies || store.countTemplateInInventory(b.templateId) > 0).map((b) => {
                    const count = store.countTemplateInInventory(b.templateId);
                    const selected = baitId === b.templateId;
                    return (
                      <div
                        key={b.templateId}
                        onClick={() => setBaitId(b.templateId)}
                        className={`rounded-md border p-2 cursor-pointer transition-colors space-y-1 ${
                          selected
                            ? 'border-jade/70 bg-jade-wash'
                            : 'border-line bg-well hover:border-line-2'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-medium text-ink">
                          <span className="truncate text-2xs">{b.name.replace('Mồi ', '')}</span>
                          <span className={`font-mono-num text-2xs ${count > 0 ? 'text-jade-ink' : 'text-cinnabar-ink'}`}>
                            x{count}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-2xs font-mono-num">
                          <span className="text-ink-3">+{b.luckBonus} LUK</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              buyItem(b.templateId, b.price, b.name);
                            }}
                            className="rounded bg-gold-wash border border-gold/40 px-1.5 py-0.5 text-gold-ink hover:bg-gold-wash cursor-pointer"
                          >
                            +{b.price} LT
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-2xs text-ink-3">
                  <span>{showBuySupplies ? 'Tất cả Lure' : 'Lure đang có'}</span>
                  <button
                    type="button"
                    onClick={() => setShowBuySupplies((v) => !v)}
                    className="text-2xs font-medium text-gold-ink hover:underline cursor-pointer"
                  >
                    {showBuySupplies ? 'Chỉ hiện đang có' : '+ Mua Lure'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {FISHING_LURES.filter((l) => showBuySupplies || store.countTemplateInInventory(l.templateId) > 0).map((l) => {
                    const count = store.countTemplateInInventory(l.templateId);
                    const dur = char.fishing?.lureDurability?.[l.templateId] ?? l.maxDurability;
                    const durPct = count > 0 ? Math.max(0, Math.min(100, (dur / l.maxDurability) * 100)) : 0;
                    const selected = lureId === l.templateId;
                    return (
                      <div
                        key={l.templateId}
                        onClick={() => setLureId(l.templateId)}
                        className={`rounded-md border p-2 cursor-pointer transition-colors space-y-1 ${
                          selected
                            ? 'border-gold/70 bg-well'
                            : 'border-line bg-well hover:border-line-2'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-medium text-ink">
                          <span className="truncate text-2xs">{l.name.replace('Mồi ', '')}</span>
                          <span className={`font-mono-num text-2xs ${count > 0 ? 'text-gold-ink' : 'text-cinnabar-ink'}`}>
                            x{count}
                          </span>
                        </div>
                        <div className="h-1 w-full rounded bg-well overflow-hidden">
                          <div className="h-full bg-gold" style={{ width: `${durPct}%` }} />
                        </div>
                        <div className="flex items-center justify-between text-2xs font-mono-num">
                          <span className="text-ink-3">
                            {count > 0 ? `Bền ${dur}/${l.maxDurability}` : `+${l.luckBonus} LUK`}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              buyItem(l.templateId, l.price, l.name);
                            }}
                            className="rounded bg-gold-wash border border-gold/40 px-1.5 py-0.5 text-gold-ink hover:bg-gold-wash cursor-pointer"
                          >
                            +{l.price} LT
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Fishing Spots */}
          <div className="rounded-md border border-line bg-well p-2.5 text-xs space-y-1.5">
            <div className="font-medium text-ink-3">Bãi câu ({FISHING_SPOTS.length})</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {FISHING_SPOTS.map((sp) => {
              const levelLocked = char.level < sp.minLevel;
              const waterLocked = !fishingLocation.canFish || !fishingLocation.allowedSpotIds.includes(sp.id);
              const active = spotId === sp.id;
              return (
                <button
                  key={sp.id}
                  disabled={levelLocked || waterLocked || phase !== 'idle'}
                  onClick={() => setSpotId(sp.id)}
                  className={`w-full rounded-sm border p-1.5 text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    active && !waterLocked
                      ? 'border-azure/70 bg-azure-wash'
                      : 'border-line bg-well hover:border-line-2'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-medium text-2xs text-ink truncate">{sp.name}</span>
                    <span className="font-mono-num text-2xs shrink-0" style={{ color: inkOf(sp.color) }}>
                      Lv.{sp.minLevel}+
                    </span>
                  </div>
                  <div className="text-2xs text-ink-3 truncate">
                    {waterLocked ? <span className="text-cinnabar-ink">Sai vùng nước</span> : sp.ranks.join('–')}
                  </div>
                </button>
              );
            })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: WATER STATUS + REELING STAGE + COLLECTION */}
        <div className="lg:col-span-7 space-y-2">
          <ActivityIllustration
            kind="fishing"
            phase={phase}
            label={fishingLocation.canFish ? fishingLocation.locationLabel : 'Chưa tới vùng nước'}
          />
          {/* Water Location Status */}
          <div
            className={`rounded-lg border p-3.5 text-xs ${
              fishingLocation.canFish
                ? 'border-jade/40 bg-well text-jade-ink'
                : 'border-cinnabar/70 bg-cinnabar-wash text-cinnabar-ink'
            }`}
          >
            {fishingLocation.canFish ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-medium text-ink">
                  <Waves className="h-4 w-4 text-azure-ink" />
                  <span>{fishingLocation.locationLabel}</span>
                </div>
                <span className="text-2xs text-jade-ink">Đủ điều kiện vùng nước</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-cinnabar-ink">
                    <Compass className="h-4 w-4" />
                    <span>Không thể câu trên đất khô</span>
                  </div>
                  <p className="text-2xs text-cinnabar-ink">{fishingLocation.reason}</p>
                </div>
                <button
                  onClick={() => store.setActiveModal('rift')}
                  className="inline-flex items-center gap-1 rounded-md border border-gold/70 bg-well px-3 py-1.5 text-2xs font-medium text-gold-ink cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Mở Bản đồ</span>
                </button>
              </div>
            )}
          </div>

          {/* Interactive Reeling Stage */}
          <div className="rounded-lg border border-azure/40 bg-well p-4 text-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold" style={{ color: inkOf(selectedSpot.color) }}>
                  {selectedSpot.name}
                </div>
                <div className="font-mono-num text-2xs text-ink-3">
                  Cá trong túi: <b className="text-ink">{fishInBag.length}</b> · Chế độ:{' '}
                  <b className="text-gold-ink">
                    {mode === 'bait'
                      ? `${selectedBait.name} (x${baitCount})`
                      : `${selectedLure.name} (x${lureCount})`}
                  </b>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-sm border px-2.5 py-1 font-mono-num text-2xs font-medium ${
                    autoStatus.remaining > 0
                      ? 'border-azure/40 bg-azure-wash text-azure-ink'
                      : 'border-cinnabar/70 bg-cinnabar-wash text-cinnabar-ink'
                  }`}
                >
                  Tự động câu hôm nay: {autoStatus.used}/{MAX_DAILY_AUTO_FISH}
                </span>
                <button
                  onClick={() => store.setActiveModal('market')}
                  className="rounded-md border border-gold/70 bg-well px-3 py-1.5 text-2xs font-medium text-gold-ink cursor-pointer hover:bg-gold-wash"
                >
                  Bán cá tại Chợ
                </button>
              </div>
            </div>

            {/* Stamina Bar + Quick Restore */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-well px-3 py-2">
              <div className="flex-1 min-w-[160px] space-y-1">
                <div className="flex items-center justify-between text-2xs">
                  <span className="text-ink-3">Thể lực (Kéo tay -10 TL · Tự động -15 TL)</span>
                  <span className={`font-mono-num font-semibold ${curStamina < 12 ? 'text-cinnabar-ink' : 'text-jade-ink'}`}>
                    {curStamina}/{maxStamina}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-sm bg-azure-wash">
                  <div
                    className="h-full rounded-sm transition-all"
                    style={{ width: `${staminaPct}%`, backgroundColor: curStamina < 12 ? '#c9362b' : '#1a7d5c' }}
                  />
                </div>
              </div>
              {curStamina < maxStamina && (
                <button
                  type="button"
                  onClick={handleRestoreStamina}
                  className="inline-flex items-center gap-1 rounded-sm border border-jade/70 bg-jade-wash px-2.5 py-1 text-2xs font-medium text-jade-ink hover:bg-jade-wash cursor-pointer"
                >
                  <Heart className="h-3 w-3" />
                  <span>Hồi thể lực</span>
                </button>
              )}
            </div>

            <div className="rounded-md border border-line bg-well p-4">
              {phase === 'idle' && (
                <div className="py-5 text-center space-y-3">
                  {failNotice && (
                    <div className="mx-auto max-w-md rounded-md border border-cinnabar/70 bg-cinnabar-wash px-3 py-2 text-2xs font-medium text-cinnabar-ink">
                      {failNotice}
                    </div>
                  )}
                  {!castValidation.ok && (
                    <div className="mx-auto max-w-md rounded-md border border-cinnabar/40 bg-cinnabar-wash px-3 py-2 text-2xs text-cinnabar-ink">
                      {castValidation.reason}
                    </div>
                  )}
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <button
                      onClick={startCast}
                      disabled={!castValidation.ok}
                      className="inline-flex items-center gap-1.5 rounded-md bg-azure px-5 py-2.5 text-xs font-semibold text-white cursor-pointer hover:bg-azure-2 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Anchor className="h-4 w-4" />
                      <span>{mode === 'lure' ? 'Quăng Lure (Kéo tay)' : 'Thả cần (Mồi tươi)'}</span>
                    </button>
                    <button
                      onClick={quickCatch}
                      disabled={!quickValidation.ok || autoStatus.remaining <= 0}
                      title={
                        mode === 'lure'
                          ? 'Câu Lure bắt buộc kéo tay'
                          : autoStatus.remaining <= 0
                            ? `Đã hết ${MAX_DAILY_AUTO_FISH} lượt tự động hôm nay`
                            : `Câu nhanh tỉ lệ 70%, còn ${autoStatus.remaining}/${MAX_DAILY_AUTO_FISH} lượt hôm nay`
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border border-line bg-panel px-4 py-2.5 text-xs font-medium text-ink cursor-pointer hover:border-jade/70 disabled:opacity-35 disabled:cursor-not-allowed"
                    >
                      <Zap className="h-4 w-4 text-gold-ink" />
                      <span>
                        {autoStatus.remaining <= 0
                          ? `Hết lượt (${autoStatus.used}/${MAX_DAILY_AUTO_FISH})`
                          : `Câu nhanh / Tự động (70% · ${autoStatus.used}/${MAX_DAILY_AUTO_FISH})`}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {phase === 'waiting' && (
                <div className="py-7 text-center space-y-1.5">
                  <div className="text-sm font-semibold text-azure-ink animate-pulse">
                    {mode === 'lure' ? 'Đang rê Lure mặt nước... Chờ cá săn mồi lao tới' : 'Phao đang nhấp nhô... Chờ cá cắn câu'}
                  </div>
                </div>
              )}

              {phase === 'reeling' && (
                <div className="space-y-3 py-1">
                  <div className="rounded-sm border border-azure/40 bg-azure-wash px-3 py-1.5 text-2xs text-azure-ink">
                    <b>Điều khiển:</b> Giữ chuột, giữ <kbd className="rounded bg-azure-wash px-1 text-2xs">Space</kbd>, dùng phím <kbd className="rounded bg-azure-wash px-1 text-2xs">←</kbd> <kbd className="rounded bg-azure-wash px-1 text-2xs">→</kbd>, hoặc rê thẳng trên thanh nước để giữ khung xanh bám sát cá.
                  </div>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span ref={reelStateRef} className="text-gold-ink">
                      Cá đang cắn câu · Đang thả
                    </span>
                    <span ref={progressPctRef} className="font-mono-num text-azure-ink">
                      45%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded bg-well border border-line">
                    <div
                      ref={progressFillRef}
                      className="h-full w-full origin-left bg-jade will-change-transform"
                      style={{ transform: 'scaleX(0.45)' }}
                    />
                  </div>
                  <div
                    ref={trackElRef}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore synthetic pointer events
                      }
                      const rect = e.currentTarget.getBoundingClientRect();
                      trackTargetRef.current = (e.clientX - rect.left) / Math.max(1, rect.width);
                    }}
                    onPointerMove={(e) => {
                      if (trackTargetRef.current === null) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      trackTargetRef.current = (e.clientX - rect.left) / Math.max(1, rect.width);
                    }}
                    onPointerUp={() => {
                      trackTargetRef.current = null;
                    }}
                    className="relative h-12 w-full rounded-md border border-azure/70 bg-azure-wash select-none cursor-pointer overflow-hidden touch-none"
                  >
                    <div
                      ref={barElRef}
                      className="absolute top-1 bottom-1 left-0 rounded-sm border border-jade bg-jade-wash pointer-events-none will-change-transform"
                      style={{
                        width: `${effectiveBarSize * 100}%`,
                      }}
                    />
                    <div
                      ref={fishElRef}
                      className="absolute top-1/2 left-0 flex h-7 w-7 items-center justify-center rounded-full bg-gold text-ink pointer-events-none will-change-transform"
                      style={{ transform: 'translate3d(0, -50%, 0) translateX(-50%)' }}
                    >
                      <Fish className="h-4 w-4 stroke-[2]" />
                    </div>
                  </div>
                  <button
                    ref={holdBtnRef}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      holdingRef.current = true;
                    }}
                    onPointerUp={() => {
                      holdingRef.current = false;
                    }}
                    className="w-full rounded-md py-2.5 text-xs font-semibold cursor-pointer select-none touch-none"
                    style={{ backgroundColor: '#f0b429', color: '#12303a' }}
                  >
                    Kéo/chạm trực tiếp thanh nước hoặc giữ nút này / [Space] / [←][→]
                  </button>
                </div>
              )}
            </div>

            {lastFishRoll && (
              <div className="rounded-md border border-line bg-well px-3 py-2">
                <DiceRollSpinner roll={lastFishRoll} rollKey={fishRollSeq} />
              </div>
            )}

            {lastCatch && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gold/70 bg-well p-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <RankBadge rank={lastCatch.rank} />
                    <span>{lastCatch.fishName}</span>
                  </div>
                  <div className="font-mono-num text-2xs text-ink-3">
                    Bán niêm yết sau thuế: <b className="text-jade-ink">{getSystemSellAfterTax(lastCatch.officialPrice).net} LT</b>
                    {lastCatch.lureRemaining !== undefined && (
                      <span className="ml-2 text-gold-ink">· Lure còn {lastCatch.lureRemaining} lượt</span>
                    )}
                    {lastCatch.bonusText && <span className="ml-2 text-gold-ink">{lastCatch.bonusText}</span>}
                  </div>
                </div>
                <button
                  onClick={() => store.sellToSystemFixed(lastCatch.fishItem.uid, 1)}
                  className="rounded-sm border border-jade/70 bg-jade-wash px-3 py-1.5 text-2xs font-medium text-jade-ink cursor-pointer"
                >
                  Bán nhanh (+{getSystemSellAfterTax(lastCatch.officialPrice).net} LT)
                </button>
              </div>
            )}
          </div>

          {/* Fish Collection Grid */}
          <div className="rounded-lg border border-line bg-well p-3 text-xs">
            <div className="mb-2 flex items-center justify-between font-medium text-ink-3">
              <span>Đồ giám thủy tộc ({caughtSpecies.length}/{FISH_SPECIES.length})</span>
              <span className="text-2xs text-ink-3">Cá câu được có thể bán hoặc cho Linh Thú ăn</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto pr-1">
              {FISH_SPECIES.map((f) => {
                const caught = caughtSpecies.includes(f.id);
                return (
                  <div
                    key={f.id}
                    className={`rounded-sm border p-2 ${
                      caught ? 'border-line bg-well' : 'border-line bg-well opacity-55'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Fish className="h-3.5 w-3.5" style={{ color: inkOf(f.color) }} />
                      <RankBadge rank={f.rank} />
                    </div>
                    <div className="mt-1 font-medium text-2xs text-ink truncate">{f.name}</div>
                    <div className="font-mono-num text-2xs text-ink-3">
                      {f.minKg}–{f.maxKg}kg · {f.basePrice} LT
                    </div>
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
