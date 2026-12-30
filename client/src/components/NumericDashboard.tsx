import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Armchair,
  Axe,
  Backpack,
  Bandage,
  BedDouble,
  Bone,
  Castle,
  CheckCircle2,
  CloudRain,
  CloudSnow,
  Compass,
  Crown,
  Dices,
  Droplets,
  Drumstick,
  Eye,
  Flame,
  FlaskConical,
  Footprints,
  GlassWater,
  GraduationCap,
  Hammer,
  HeartPulse,
  Keyboard,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Moon,
  Orbit,
  PawPrint,
  ScrollText,
  Send,
  Shield,
  Sparkles,
  SprayCan,
  Sprout,
  Store,
  Sun,
  Swords,
  Target,
  Trees,
  Trophy,
  Utensils,
  Volume2,
  VolumeX,
  Waves,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type {
  ItemInstance,
  ManualActionKind,
  ManualActionState,
  NearbyInteractionState,
  WorldServiceId,
} from '../../../shared/types';
import { getCharacterCapabilities } from '../../../shared/capabilities';
import { createStaticItem } from '../../../shared/items';
import {
  computePlayerAttackPreview,
  ENEMY_INTENT_META,
  type GroundLootEntry,
  type NumericCombatLogEntry,
  type NumericEnemy,
  type PlayerCommandKind,
  resolveEnemyAndPetTurn,
  resolvePlayerCommand,
  type RngRollRecord,
  rollD100,
  rollEnemyLootDrops,
  rollInt,
  rollWildEncounter,
  spawnPvpEnemyFromSession,
  spawnTrainingEncounter,
  spawnZoneBossEncounter,
  TOWN_STATIONS,
  type TownStationDef,
  WILD_DEPTH_TIERS,
  type WildDepthTier,
} from '../../../shared/numericCombat';
import {
  getNextTutorialQuest,
  isTutorialFinished,
  TUTORIAL_QUESTS,
} from '../../../shared/progression';
import { RACES } from '../../../shared/races';
import { SKILL_MAP } from '../../../shared/skills';
import { applyExpGain, computeNextLevelExp, getRealmName, MAX_LEVEL } from '../../../shared/stats';
import { computeCarryWeight, computeSurvivalMoodles, MANUAL_ACTION_META } from '../../../shared/survival';
import { SYSTEM_MAP } from '../../../shared/systems';
import {
  ensureCalendarSurvival,
  formatCalendarDate,
  formatStardewClock,
  isNightTime,
  SEASON_META,
  STARDEW_PASSOUT_MIN,
} from '../../../shared/timeSystem';
import { TITLE_MAP } from '../../../shared/titles';
import { ZONES } from '../../../shared/zones';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { RankBadge } from './RankBadge';
import { hideSystemTooltip, showSystemTooltip } from './SystemTooltip';

type LocationTab = 'town' | 'water' | 'wild';
type SurvivalTab = 'care' | 'food' | 'camp';
type RightTab = 'log' | 'chat';
type LogFilter = 'all' | NumericCombatLogEntry['category'];
type MobileTab = 'stats' | 'control' | 'log';

const WEATHER_LABELS: Record<string, string> = {
  sunny: 'Quang đãng',
  rain: 'Mưa rào',
  spirit_fog: 'Linh vụ',
  storm: 'Giông bão',
  snow: 'Tuyết rơi',
};

interface ActiveManualJob {
  kind: ManualActionKind;
  label: string;
  startedAt: number;
  durationMs: number;
  itemUid?: string;
  lootUid?: string;
}

function makeLogId(): string {
  return `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getQualitativeHp(hp: number, maxHp: number): { label: string; color: string } {
  const ratio = hp / Math.max(1, maxHp);
  if (ratio >= 0.85) return { label: 'Nguyên vẹn', color: '#3ea875' };
  if (ratio >= 0.5) return { label: 'Bị thương nhẹ', color: '#d4a853' };
  if (ratio >= 0.25) return { label: 'Trọng thương', color: '#d97736' };
  return { label: 'Hấp hối', color: '#dc4c4c' };
}

function findFoodItem(inv: ItemInstance[]): ItemInstance | undefined {
  return (
    inv.find((i) => i.templateId === 'cooked_meat') ??
    inv.find((i) => i.effect?.restoreHunger && i.effect.restoreHunger > 0)
  );
}

function findCleanWaterItem(inv: ItemInstance[]): ItemInstance | undefined {
  return inv.find(
    (i) => i.templateId !== 'raw_water_flask' && i.effect?.restoreThirst && i.effect.restoreThirst > 0
  );
}

function findRawWaterItem(inv: ItemInstance[]): ItemInstance | undefined {
  return inv.find((i) => i.templateId === 'raw_water_flask');
}

function findHpPotion(inv: ItemInstance[]): ItemInstance | undefined {
  return inv.find(
    (i) =>
      i.category === 'consumable' &&
      !i.effect?.restoreHunger &&
      !i.effect?.restoreThirst &&
      !i.effect?.reduceBleed &&
      i.effect?.healHp &&
      i.effect.healHp > 0
  );
}

function countMatching(inv: ItemInstance[], predicate: (i: ItemInstance) => boolean): number {
  let total = 0;
  for (const it of inv) {
    if (predicate(it)) total += Math.max(1, it.quantity ?? 1);
  }
  return total;
}

const StationIcon: React.FC<{ id: string; className?: string }> = ({ id, className = 'h-4 w-4 stroke-[1.5]' }) => {
  switch (id) {
    case 'npc_market': return <Store className={className} />;
    case 'npc_craft': return <Hammer className={className} />;
    case 'npc_guild': return <ScrollText className={className} />;
    case 'npc_mentor': return <GraduationCap className={className} />;
    case 'npc_farm': return <Sprout className={className} />;
    case 'npc_pvp': return <Swords className={className} />;
    case 'npc_faction': return <Castle className={className} />;
    case 'npc_rift': return <Orbit className={className} />;
    default: return <BedDouble className={className} />;
  }
};

const IntentIcon: React.FC<{ kind: string; className?: string }> = ({ kind, className = 'h-3.5 w-3.5 stroke-[1.5]' }) => {
  switch (kind) {
    case 'heavy': return <Zap className={className} />;
    case 'bleed_claw': return <Droplets className={className} />;
    case 'poison_spit': return <FlaskConical className={className} />;
    case 'guard': return <Shield className={className} />;
    case 'charge': return <Footprints className={className} />;
    default: return <Swords className={className} />;
  }
};

const WeatherIcon: React.FC<{ weather?: string; isNight: boolean }> = ({ weather, isNight }) => {
  const cls = 'h-3.5 w-3.5 stroke-[1.5] text-[#7c776e]';
  if (weather === 'rain' || weather === 'storm') return <CloudRain className={cls} />;
  if (weather === 'snow') return <CloudSnow className={cls} />;
  return isNight ? <Moon className={cls} /> : <Sun className={cls} />;
};

/** Probability telemetry gauge (0-100) for the hero combat moment */
const ProbabilityGauge: React.FC<{ roll: RngRollRecord }> = ({ roll }) => {
  const hasTarget = typeof roll.target === 'number' && roll.formula.includes('1d100');
  const clampedTarget = hasTarget ? Math.max(0, Math.min(100, roll.target!)) : 0;
  const clampedRolled = Math.max(0, Math.min(100, roll.rolled));
  const toneColor =
    roll.success === true ? '#3ea875' : roll.success === false ? '#dc4c4c' : '#d4a853';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#b5b0a6] truncate">{roll.label}</span>
        <div className="flex items-center gap-2 font-mono-num tabular-nums shrink-0">
          <span className="text-[11px] text-[#7c776e]">{roll.formula}</span>
          <span className="font-semibold" style={{ color: toneColor }}>
            {roll.rolled}
            {roll.success === true ? ' · Đạt' : roll.success === false ? ' · Trượt' : ''}
          </span>
        </div>
      </div>
      {hasTarget && (
        <div className="relative h-2 w-full rounded-[4px] bg-[#0f0f11] border border-[rgba(244,242,238,0.08)]">
          <div
            className="absolute inset-y-0 left-0 rounded-l-[3px] bg-[rgba(212,168,83,0.22)]"
            style={{ width: `${clampedTarget}%` }}
          />
          <div
            className="absolute -top-0.5 -bottom-0.5 w-px bg-[#d4a853]"
            style={{ left: `${clampedTarget}%` }}
          />
          <div
            className="absolute -top-1 h-4 w-1.5 -translate-x-1/2 rounded-[2px]"
            style={{ left: `${clampedRolled}%`, backgroundColor: toneColor }}
          />
        </div>
      )}
    </div>
  );
};

export const NumericDashboard: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const activeModal = useGameStore((s) => s.activeModal);
  const activeDungeon = useGameStore((s) => s.activeDungeon);
  const activePvp = useGameStore((s) => s.activePvp);
  const onlinePlayers = useGameStore((s) => s.onlinePlayers);
  const worldChat = useGameStore((s) => s.worldChat);
  const worldBoss = useGameStore((s) => s.worldBoss);
  const worldEvent = useGameStore((s) => s.worldEvent);
  const muted = useGameStore((s) => s.muted);
  const authUser = useGameStore((s) => s.authUser);
  const adminGodMode = useGameStore((s) => s.adminGodMode);
  const adminBypassGates = useGameStore((s) => s.adminBypassGates);
  const toasts = useGameStore((s) => s.toasts);
  const pvpResultBanner = useGameStore((s) => s.pvpResultBanner);
  const globalBanner = useGameStore((s) => s.globalBanner);
  const store = useGameStore();

  const [locationTab, setLocationTab] = useState<LocationTab>('town');
  const [survivalTab, setSurvivalTab] = useState<SurvivalTab>('care');
  const [rightTab, setRightTab] = useState<RightTab>('log');
  const [drawerOpenLg, setDrawerOpenLg] = useState(false);
  const [chatText, setChatText] = useState('');
  const [selectedStationId, setSelectedStationId] = useState<string>('npc_market');
  const [selectedDepthId, setSelectedDepthId] = useState<WildDepthTier['id']>('tutorial');
  const [waterSpotKind, setWaterSpotKind] = useState<'lake' | 'sea'>('lake');
  const [mobileTab, setMobileTab] = useState<MobileTab>('control');

  // Combat & RNG state
  const [enemies, setEnemies] = useState<NumericEnemy[]>([]);
  const [selectedEnemyUid, setSelectedEnemyUid] = useState<string | null>(null);
  const [turnNumber, setTurnNumber] = useState(1);
  const [skillTurnCds, setSkillTurnCds] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [systemTurnCd, setSystemTurnCd] = useState(0);
  const [defendBuff, setDefendBuff] = useState(false);
  const [shieldHp, setShieldHp] = useState(0);
  const [groundLoot, setGroundLoot] = useState<GroundLootEntry[]>([]);
  const [commandCount, setCommandCount] = useState(0);
  const [combatBusy, setCombatBusy] = useState(false);
  const [lastTelemetry, setLastTelemetry] = useState<{ title: string; summary: string; rolls: RngRollRecord[] } | null>(null);
  const lastDungeonWaveRef = useRef<string>('');
  const lastPvpRoomRef = useRef<string>('');

  // Survival & Manual Actions
  const [stamina, setStamina] = useState(100);
  const [manualJob, setManualJob] = useState<ActiveManualJob | null>(null);
  const [manualView, setManualView] = useState<ManualActionState | null>(null);
  const manualJobRef = useRef<ActiveManualJob | null>(null);
  const campfireWarmRef = useRef(false);

  // RNG Log & Session Counters
  const [logs, setLogs] = useState<NumericCombatLogEntry[]>([]);
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const [sessionStats, setSessionStats] = useState({ rolls: 0, crits: 0, dodges: 0, kills: 0 });

  const caps = useMemo(
    () => (char ? getCharacterCapabilities(char, { bypassAll: adminGodMode }) : null),
    [char, adminGodMode]
  );

  const survival = useMemo(() => ensureCalendarSurvival(char?.survival), [char?.survival]);
  const clockInfo = useMemo(() => formatStardewClock(survival.worldTimeMinutes), [survival.worldTimeMinutes]);
  const isNight = isNightTime(survival.worldTimeMinutes);
  const dateText = formatCalendarDate(survival.dayOfSeason, survival.season, survival.year);
  const seasonMeta = SEASON_META[survival.season];
  const weatherLabel = WEATHER_LABELS[char?.farm?.weather ?? 'sunny'] ?? 'Quang đãng';
  const carryInfo = useMemo(
    () => (char ? computeCarryWeight(char) : { weight: 0, maxWeight: 24, overloaded: false, ratio: 0 }),
    [char]
  );
  const moodles = useMemo(() => (char && derived ? computeSurvivalMoodles(char, derived) : []), [char, derived]);
  const tutFinished = useMemo(() => isTutorialFinished(char?.tutorial), [char?.tutorial]);
  const tutorialUnlocked = tutFinished || adminGodMode || adminBypassGates;
  const nextTutorial = useMemo(() => getNextTutorialQuest(char?.tutorial), [char?.tutorial]);
  const activeCampfire =
    (survival.campfireActiveUntil ?? 0) > Date.now() || (locationTab === 'town' && selectedStationId === 'npc_inn');
  campfireWarmRef.current = activeCampfire;

  const selectedDepth = useMemo(
    () => WILD_DEPTH_TIERS.find((d) => d.id === selectedDepthId) ?? WILD_DEPTH_TIERS[0],
    [selectedDepthId]
  );
  const selectedStation = useMemo(
    () => TOWN_STATIONS.find((s) => s.id === selectedStationId) ?? TOWN_STATIONS[0],
    [selectedStationId]
  );

  const invCounts = useMemo(() => {
    const inv = char?.inventory ?? [];
    return {
      food: countMatching(inv, (i) => i.templateId === 'cooked_meat' || Boolean(i.effect?.restoreHunger && i.effect.restoreHunger > 0)),
      water: countMatching(inv, (i) => i.templateId !== 'raw_water_flask' && Boolean(i.effect?.restoreThirst && i.effect.restoreThirst > 0)),
      rawWater: countMatching(inv, (i) => i.templateId === 'raw_water_flask'),
      hpPot: countMatching(inv, (i) => i.category === 'consumable' && !i.effect?.restoreHunger && !i.effect?.restoreThirst && !i.effect?.reduceBleed && Boolean(i.effect?.healHp && i.effect.healHp > 0)),
      bandage: countMatching(inv, (i) => i.templateId === 'bandage_cloth' || Boolean(i.effect?.reduceBleed)),
      alcohol: countMatching(inv, (i) => i.templateId === 'alcohol_antiseptic' || Boolean(i.effect?.cureInfection)),
      splint: countMatching(inv, (i) => i.templateId === 'splint_wood' || Boolean(i.effect?.cureFracture)),
      wood: countMatching(inv, (i) => i.templateId === 'firewood_bundle'),
      rawMeat: countMatching(inv, (i) => i.templateId === 'mat_yeu_thu_nhuc'),
    };
  }, [char?.inventory]);

  const appendLog = useCallback(
    (entry: Omit<NumericCombatLogEntry, 'id' | 'ts' | 'gameClock'>) => {
      const curChar = useGameStore.getState().character;
      const surv = ensureCalendarSurvival(curChar?.survival);
      const clk = formatStardewClock(surv.worldTimeMinutes).display24;
      const full: NumericCombatLogEntry = {
        ...entry,
        id: makeLogId(),
        ts: Date.now(),
        gameClock: clk,
      };
      setLogs((prev) => [full, ...prev].slice(0, 120));
      if (entry.rolls.length > 0) {
        setSessionStats((prev) => ({ ...prev, rolls: prev.rolls + entry.rolls.length }));
      }
    },
    []
  );

  // FIXED: uses worldTimeMinutes so the Stardew clock actually advances
  const advanceClockMinutes = useCallback((mins: number) => {
    const s = useGameStore.getState();
    const c = s.character;
    if (!c || mins <= 0) return;
    const surv = ensureCalendarSurvival(c.survival);
    const nextMin = surv.worldTimeMinutes + mins;
    if (nextMin >= STARDEW_PASSOUT_MIN) {
      s.advanceToNextDay('passout', locationTab === 'wild');
      return;
    }
    const hunLoss = mins * (locationTab === 'wild' ? 0.14 : 0.06);
    const thiLoss = mins * (locationTab === 'wild' ? 0.18 : 0.08) * seasonMeta.thirstMult;
    const targetTemp =
      locationTab === 'wild' && isNightTime(nextMin)
        ? 35.4 + seasonMeta.tempBias
        : 36.8 + (campfireWarmRef.current ? 0.5 : 0);
    const newTemp = Number((surv.bodyTemp + (targetTemp - surv.bodyTemp) * 0.15).toFixed(1));
    s.updateCharacter((prev) => {
      const pSurv = ensureCalendarSurvival(prev.survival);
      const bandaged = (pSurv.bandagedUntil ?? 0) > Date.now();
      const bleedDmg =
        !bandaged && pSurv.bleedSeverity > 0
          ? Math.max(0, Math.round(pSurv.bleedSeverity * 0.04 * (mins / 5)))
          : 0;
      const nextHp =
        !isTutorialFinished(prev.tutorial) && prev.hp <= Math.round((s.derived?.maxHp ?? 100) * 0.75)
          ? prev.hp
          : Math.max(1, prev.hp - bleedDmg);
      return {
        ...prev,
        hp: nextHp,
        survival: {
          ...pSurv,
          worldTimeMinutes: nextMin,
          hunger: Math.max(0, Number((pSurv.hunger - hunLoss).toFixed(1))),
          thirst: Math.max(0, Number((pSurv.thirst - thiLoss).toFixed(1))),
          bodyTemp: newTemp,
          fatigue: Math.min(100, Number((pSurv.fatigue + mins * 0.09).toFixed(1))),
        },
      };
    });
  }, [locationTab, seasonMeta.tempBias, seasonMeta.thirstMult]);

  // Welcome log entry on character load
  useEffect(() => {
    if (!char) return;
    setLogs([
      {
        id: makeLogId(),
        ts: Date.now(),
        gameClock: clockInfo.display24,
        category: 'system',
        title: 'Bảng điều khiển số hóa sẵn sàng',
        summary: `Mọi hành động, sát thương và tỷ lệ rơi đều hiển thị con số minh bạch theo xúc xắc 1d100`,
        rolls: [
          {
            label: 'Khởi tạo phiên',
            formula: '1d100',
            rolled: rollD100(),
            detail: `Lực chiến ${derived?.powerScore ?? 0}`,
          },
        ],
        tone: 'neutral',
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char?.id]);

  // Sync nearbyInteraction & fishingLocation cleanly
  useEffect(() => {
    if (!char) return;
    const services: Partial<Record<WorldServiceId, NearbyInteractionState['services'][WorldServiceId]>> = {};
    if (locationTab === 'town') {
      for (const svc of selectedStation.services) {
        services[svc] = {
          service: svc,
          sourceKind: 'npc',
          sourceName: selectedStation.label,
        };
      }
      store.setNearbyInteraction({ services, nearbyProfessions: [] });
      store.setFishingLocation({
        canFish: false,
        waterKind: null,
        allowedSpotIds: [],
        locationLabel: 'Thành trì (không có mặt nước)',
      });
    } else if (locationTab === 'water') {
      store.setNearbyInteraction({ services: {}, nearbyProfessions: [] });
      store.setFishingLocation({
        canFish: true,
        waterKind: waterSpotKind === 'sea' ? 'ocean' : 'lake',
        allowedSpotIds: waterSpotKind === 'sea' ? ['village_pond', 'spirit_lake', 'sea_shore'] : ['village_pond', 'spirit_lake'],
        locationLabel: waterSpotKind === 'sea' ? 'Bờ Biển Vô Tận' : 'Hồ Linh Thủy',
      });
    } else {
      store.setNearbyInteraction({ services: {}, nearbyProfessions: [] });
      store.setFishingLocation({
        canFish: false,
        waterKind: null,
        allowedSpotIds: [],
        locationLabel: 'Vùng dã ngoại',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char?.id, locationTab, selectedStationId, waterSpotKind]);

  // Passive clock & stamina ticker
  useEffect(() => {
    if (!char || activeModal) return;
    const timer = window.setInterval(() => {
      advanceClockMinutes(1);
      setStamina((prev) => Math.min(100, Number((prev + (locationTab === 'town' ? 2.5 : 0.8)).toFixed(1))));
    }, 3500);
    return () => clearInterval(timer);
  }, [char?.id, activeModal, advanceClockMinutes, locationTab]);

  // Sync Dungeon waves
  useEffect(() => {
    if (!activeDungeon || activeDungeon.cleared) return;
    const key = `${activeDungeon.runId}_${activeDungeon.wave}`;
    if (lastDungeonWaveRef.current === key) return;
    lastDungeonWaveRef.current = key;
    const isBossWave = activeDungeon.wave >= activeDungeon.totalWaves;
    const generated = isBossWave
      ? [spawnZoneBossEncounter(char?.currentZone ?? 'open_world', (char?.level ?? 1) + 1)]
      : rollWildEncounter(
          char?.currentZone ?? 'open_world',
          WILD_DEPTH_TIERS[Math.min(3, Math.floor(activeDungeon.wave / 2) + 1)],
          char?.level ?? 1,
          false,
          () => Math.min(0.49, Math.random() * 0.49)
        ).enemies ?? spawnTrainingEncounter();
    const scaled = generated.map((e) => ({
      ...e,
      maxHp: Math.round(e.maxHp * activeDungeon.enemyHpMult),
      hp: Math.round(e.maxHp * activeDungeon.enemyHpMult),
      atk: Math.round(e.atk * activeDungeon.enemyAtkMult),
      isTraining: false,
    }));
    setEnemies(scaled);
    setSelectedEnemyUid(scaled[0]?.uid ?? null);
    setTurnNumber(1);
    setSkillTurnCds([0, 0, 0, 0]);
    setSystemTurnCd(0);
    setLocationTab('wild');
    appendLog({
      category: 'combat',
      title: `Dungeon ${activeDungeon.rank} · Đợt ${activeDungeon.wave}/${activeDungeon.totalWaves}`,
      summary: `${isBossWave ? 'Thủ lĩnh canh giữ xuất hiện' : `Xuất hiện ${scaled.length} yêu thú`} (${activeDungeon.modifierName})`,
      rolls: [],
      tone: isBossWave ? 'danger' : 'warn',
    });
  }, [activeDungeon, char?.currentZone, char?.level, appendLog]);

  // Sync PvP opponent
  useEffect(() => {
    if (!activePvp) {
      lastPvpRoomRef.current = '';
      return;
    }
    const key = activePvp.roomId ?? activePvp.opponentName;
    if (lastPvpRoomRef.current === key) return;
    lastPvpRoomRef.current = key;
    const enemy = spawnPvpEnemyFromSession(activePvp);
    setEnemies([enemy]);
    setSelectedEnemyUid(enemy.uid);
    setTurnNumber(1);
    setLocationTab('wild');
    appendLog({
      category: 'combat',
      title: `Luận võ: ${activePvp.opponentName}`,
      summary: `Đấu thủ Lv.${activePvp.opponentLevel} · Lực chiến ${activePvp.opponentPowerScore.toLocaleString()}`,
      rolls: [],
      tone: 'warn',
    });
  }, [activePvp, appendLog]);

  // Manual action progress loop
  const cancelManualJob = useCallback(
    (reason?: string) => {
      if (!manualJobRef.current) return;
      manualJobRef.current = null;
      setManualJob(null);
      setManualView(null);
      if (reason) {
        appendLog({ category: 'survival', title: 'Đã hủy thao tác', summary: reason, rolls: [], tone: 'warn' });
      }
    },
    [appendLog]
  );

  const finishManualJob = useCallback(
    (job: ActiveManualJob) => {
      const s = useGameStore.getState();
      const c = s.character;
      if (!c) return;
      const meta = MANUAL_ACTION_META[job.kind];
      if (meta.staminaDelta) {
        setStamina((prev) => Math.max(0, Math.min(100, prev + (meta.staminaDelta ?? 0))));
      }
      advanceClockMinutes(Math.max(1, Math.round(meta.durationSec / 1.5)));

      if (job.kind === 'loot_drop' && job.lootUid) {
        const lootEntry = groundLoot.find((l) => l.uid === job.lootUid);
        if (lootEntry) {
          if (lootEntry.kind === 'gold' && lootEntry.goldAmount) {
            s.grantGold(lootEntry.goldAmount, 'Nhặt chiến lợi phẩm');
            appendLog({
              category: 'loot',
              title: 'Đã nhặt Linh Thạch',
              summary: `Thu hồi +${lootEntry.goldAmount} LT từ chiến trường`,
              rolls: [],
              tone: 'good',
            });
          } else if (lootEntry.item) {
            s.addItemToInventory(lootEntry.item);
            appendLog({
              category: 'loot',
              title: 'Đã nhặt vật phẩm',
              summary: `Cất ${lootEntry.item.name} vào hành trang`,
              rolls: [],
              tone: 'good',
            });
          }
          setGroundLoot((prev) => prev.filter((l) => l.uid !== job.lootUid));
          s.completeTutorialStep('tut_npc_loot');
          sfx.playCoinFlip();
        }
        return;
      }

      if (job.itemUid) {
        s.useItem(job.itemUid);
        if (job.kind === 'eat' || job.kind === 'drink' || job.kind === 'drink_raw') {
          s.completeTutorialStep('tut_manual_eat_drink');
        }
        if (job.kind === 'bandage') {
          s.completeTutorialStep('tut_manual_bandage');
        }
        appendLog({
          category: 'survival',
          title: meta.completedLabel,
          summary: 'Hoàn tất thao tác sinh tồn thủ công',
          rolls: [],
          tone: 'good',
        });
        return;
      }

      if (job.kind === 'light_campfire') {
        const wood = c.inventory.find((i) => i.templateId === 'firewood_bundle');
        if (wood) {
          s.removeItemFromInventory(wood.uid, 1);
          s.updateCharacter((prev) => {
            const pSurv = ensureCalendarSurvival(prev.survival);
            return {
              ...prev,
              survival: {
                ...pSurv,
                campfireActiveUntil: Date.now() + 180_000,
                bodyTemp: Math.min(37.4, Number((pSurv.bodyTemp + 1.1).toFixed(1))),
              },
            };
          });
          s.completeTutorialStep('tut_campfire_light');
          appendLog({
            category: 'survival',
            title: meta.completedLabel,
            summary: 'Lửa trại duy trì 180 giây, sưởi ấm và cho phép đun nước, nướng thịt',
            rolls: [{ label: 'Đánh lửa', formula: '1d100 ≤ 100%', rolled: rollInt(1, 100), success: true }],
            tone: 'good',
          });
        }
        return;
      }

      if (job.kind === 'boil_water') {
        const raw = findRawWaterItem(c.inventory);
        if (raw) {
          s.removeItemFromInventory(raw.uid, 1);
          s.addItemToInventory(createStaticItem('water_flask', 1));
          s.completeTutorialStep('tut_manual_cook');
          appendLog({
            category: 'survival',
            title: meta.completedLabel,
            summary: 'Chuyển 1 Nước suối chưa đun thành 1 Nước sạch',
            rolls: [],
            tone: 'good',
          });
        }
        return;
      }

      if (job.kind === 'cook_meat') {
        const meat = c.inventory.find((i) => i.templateId === 'mat_yeu_thu_nhuc');
        if (meat) {
          s.removeItemFromInventory(meat.uid, 1);
          s.addItemToInventory(createStaticItem('cooked_meat', 1));
          s.completeTutorialStep('tut_manual_cook');
          appendLog({
            category: 'survival',
            title: meta.completedLabel,
            summary: 'Chuyển 1 Thịt yêu thú thành 1 Thịt nướng (+48 no, +60 HP)',
            rolls: [],
            tone: 'good',
          });
        }
        return;
      }

      if (job.kind === 'collect_water') {
        s.addItemToInventory(createStaticItem('raw_water_flask', 1));
        appendLog({
          category: 'survival',
          title: meta.completedLabel,
          summary: 'Nhận 1 Nước suối chưa đun, nên đun sôi trước khi uống',
          rolls: [],
          tone: 'good',
        });
        return;
      }

      if (job.kind === 'forage_wood') {
        const rolled = rollD100();
        const qty = rolled <= 30 ? 2 : 1;
        s.addItemToInventory(createStaticItem('firewood_bundle', qty));
        appendLog({
          category: 'survival',
          title: meta.completedLabel,
          summary: `Thu được ${qty} Bó củi khô & đá lửa`,
          rolls: [{ label: 'Thưởng củi x2', formula: '1d100 ≤ 30%', rolled, target: 30, success: qty === 2 }],
          tone: 'good',
        });
        return;
      }

      if (job.kind === 'rest_sit') {
        setStamina((prev) => Math.min(100, prev + 38));
        s.updateCharacter((prev) => {
          const pSurv = ensureCalendarSurvival(prev.survival);
          return {
            ...prev,
            hp: Math.min(s.derived?.maxHp ?? prev.hp, prev.hp + Math.round((s.derived?.maxHp ?? 100) * 0.08)),
            mp: Math.min(s.derived?.maxMp ?? prev.mp, prev.mp + Math.round((s.derived?.maxMp ?? 50) * 0.14)),
            survival: {
              ...pSurv,
              fatigue: Math.max(0, Number((pSurv.fatigue - 16).toFixed(1))),
              pain: Math.max(0, Number((pSurv.pain - 8).toFixed(1))),
            },
          };
        });
        if (commandCount >= 3) {
          s.completeTutorialStep('tut_combat_stamina');
        }
        if (locationTab === 'town' && selectedStationId === 'npc_inn') {
          s.completeTutorialStep('tut_rest_graduate');
        }
        appendLog({
          category: 'survival',
          title: meta.completedLabel,
          summary: '+38 thể lực, -16 mệt mỏi, hồi nhẹ HP và MP',
          rolls: [],
          tone: 'good',
        });
      }
    },
    [groundLoot, appendLog, commandCount, locationTab, selectedStationId, advanceClockMinutes]
  );

  useEffect(() => {
    if (!manualJob) return;
    manualJobRef.current = manualJob;
    const interval = window.setInterval(() => {
      const cur = manualJobRef.current;
      if (!cur) return;
      const elapsed = Date.now() - cur.startedAt;
      const progress01 = Math.min(1, elapsed / cur.durationMs);
      const remainingSec = Math.max(0, (cur.durationMs - elapsed) / 1000);
      setManualView({
        kind: cur.kind,
        label: cur.label,
        progress01,
        remainingSec,
        totalSec: cur.durationMs / 1000,
        cancelOnMove: true,
      });
      if (progress01 >= 1) {
        manualJobRef.current = null;
        setManualJob(null);
        setManualView(null);
        finishManualJob(cur);
      }
    }, 50);
    return () => clearInterval(interval);
  }, [manualJob, finishManualJob]);

  const startManualAction = useCallback(
    (kind: ManualActionKind, opts?: { lootUid?: string; labelOverride?: string }) => {
      const s = useGameStore.getState();
      const c = s.character;
      if (!c) return;
      if (manualJobRef.current) {
        return;
      }

      const meta = MANUAL_ACTION_META[kind];
      let itemUid: string | undefined;

      if (kind === 'eat') {
        const it = findFoodItem(c.inventory);
        if (!it) return s.pushToast('Hết lương thực', 'Mua thêm tại Thương hội hoặc nướng thịt', 'warn');
        itemUid = it.uid;
      } else if (kind === 'drink') {
        const it = findCleanWaterItem(c.inventory);
        if (!it) return s.pushToast('Hết nước sạch', 'Múc nước suối rồi đun sôi cạnh lửa trại', 'warn');
        itemUid = it.uid;
      } else if (kind === 'drink_raw') {
        const it = findRawWaterItem(c.inventory);
        if (!it) return;
        itemUid = it.uid;
      } else if (kind === 'heal_potion') {
        const it = findHpPotion(c.inventory);
        if (!it) return s.pushToast('Hết đan hồi huyết', 'Mua tại Thương hội hoặc chế ở Lò rèn', 'warn');
        itemUid = it.uid;
      } else if (kind === 'bandage') {
        const it = c.inventory.find((i) => i.templateId === 'bandage_cloth' || i.effect?.reduceBleed);
        if (!it) return s.pushToast('Hết vải băng', 'Mua thêm hoặc nhấn Tiếp tế tân thủ', 'warn');
        itemUid = it.uid;
      } else if (kind === 'disinfect') {
        const it = c.inventory.find((i) => i.templateId === 'alcohol_antiseptic' || i.effect?.cureInfection);
        if (!it) return s.pushToast('Hết rượu sát trùng', 'Mua thêm tại Thương hội', 'warn');
        itemUid = it.uid;
      } else if (kind === 'splint') {
        const it = c.inventory.find((i) => i.templateId === 'splint_wood' || i.effect?.cureFracture);
        if (!it) return s.pushToast('Hết nẹp gỗ', 'Cần Nẹp gỗ cố định', 'warn');
        itemUid = it.uid;
      } else if (kind === 'light_campfire') {
        if (!c.inventory.some((i) => i.templateId === 'firewood_bundle')) {
          return s.pushToast('Thiếu củi khô', 'Chọn Kiếm củi trước khi nhóm lửa', 'warn');
        }
      } else if (kind === 'boil_water') {
        if (!campfireWarmRef.current) return s.pushToast('Cần nguồn nhiệt', 'Nhóm lửa trại hoặc sang Quán trọ', 'warn');
        if (!findRawWaterItem(c.inventory)) return s.pushToast('Thiếu nước lã', 'Múc nước tại Bờ hồ / Biển', 'warn');
      } else if (kind === 'cook_meat') {
        if (!campfireWarmRef.current) return s.pushToast('Cần nguồn nhiệt', 'Nhóm lửa trại hoặc sang Quán trọ', 'warn');
        if (!c.inventory.some((i) => i.templateId === 'mat_yeu_thu_nhuc')) {
          return s.pushToast('Thiếu thịt sống', 'Hạ quái hoặc dò tìm Dã ngoại', 'warn');
        }
      }

      setManualJob({
        kind,
        label: opts?.labelOverride ?? meta.label,
        startedAt: Date.now(),
        durationMs: meta.durationSec * 1000,
        itemUid,
        lootUid: opts?.lootUid,
      });
    },
    []
  );

  const handleQuickSlot = useCallback(
    (slot: 1 | 2 | 3 | 4) => {
      if (slot === 1) startManualAction('eat');
      if (slot === 2) startManualAction('drink');
      if (slot === 3) startManualAction('heal_potion');
      if (slot === 4) startManualAction('bandage');
    },
    [startManualAction]
  );

  // Encounters
  const handleExploreWild = () => {
    if (!char || !derived) return;
    if (selectedDepth.requiresTutorialDone && !tutorialUnlocked) {
      store.pushToast('Đang khóa khu sâu', 'Hoàn thành 8 bước hướng dẫn tân thủ trước', 'warn');
      return;
    }
    if (enemies.some((e) => e.hp > 0)) return;
    advanceClockMinutes(10);
    const res = rollWildEncounter(char.currentZone, selectedDepth, char.level, isNight);
    if (res.kind === 'event' && res.event) {
      const ev = res.event;
      if (ev.goldDelta && ev.goldDelta > 0) store.grantGold(ev.goldDelta, ev.title);
      if (ev.items) ev.items.forEach((it) => store.addItemToInventory(it));
      if (ev.staminaDelta) setStamina((p) => Math.max(0, Math.min(100, p + ev.staminaDelta!)));
      if (ev.hpDelta || ev.bleedDelta) {
        store.updateCharacter((prev) => {
          const ps = ensureCalendarSurvival(prev.survival);
          return {
            ...prev,
            hp: Math.max(1, prev.hp + (ev.hpDelta ?? 0)),
            survival: { ...ps, bleedSeverity: Math.min(100, ps.bleedSeverity + (ev.bleedDelta ?? 0)) },
          };
        });
      }
      setLastTelemetry({ title: ev.title, summary: ev.desc, rolls: res.rolls });
      appendLog({
        category: 'explore',
        title: ev.title,
        summary: ev.desc,
        rolls: res.rolls,
        tone: ev.hpDelta && ev.hpDelta < 0 ? 'danger' : 'good',
      });
      return;
    }

    if (res.enemies && res.enemies.length > 0) {
      setEnemies(res.enemies);
      setSelectedEnemyUid(res.enemies[0].uid);
      setTurnNumber(1);
      setDefendBuff(false);
      setShieldHp(0);
      setSkillTurnCds([0, 0, 0, 0]);
      setSystemTurnCd(0);
      setLastTelemetry({
        title: `Chạm trán tại ${selectedDepth.label}`,
        summary: `${res.enemies.length} mục tiêu xuất hiện`,
        rolls: res.rolls,
      });
      sfx.playSystemDing?.();
      appendLog({
        category: 'combat',
        title: `Chạm trán · ${selectedDepth.label}`,
        summary: `${res.enemies.length} mục tiêu xuất hiện, chọn mục tiêu và ra lệnh`,
        rolls: res.rolls,
        tone: 'warn',
      });
    }
  };

  const handleStartTraining = () => {
    if (enemies.some((e) => e.hp > 0)) return;
    const list = spawnTrainingEncounter();
    setEnemies(list);
    setSelectedEnemyUid(list[0].uid);
    setTurnNumber(1);
    setDefendBuff(false);
    setShieldHp(0);
    setSkillTurnCds([0, 0, 0, 0]);
    setSystemTurnCd(0);
    setLastTelemetry(null);
    appendLog({
      category: 'combat',
      title: 'Bắt đầu tập chiến',
      summary: 'Mộc nhân tập sự xuất hiện. Tung 3 lệnh rồi chọn Ngồi nghỉ để hoàn tất bước 6',
      rolls: [],
      tone: 'neutral',
    });
  };

  const handleChallengeZoneBoss = () => {
    if (!char || enemies.some((e) => e.hp > 0)) return;
    if (!tutorialUnlocked) {
      store.pushToast('Đang khóa Boss', 'Hoàn thành 8 bước hướng dẫn tân thủ trước', 'warn');
      return;
    }
    const boss = spawnZoneBossEncounter(char.currentZone, char.level);
    setEnemies([boss]);
    setSelectedEnemyUid(boss.uid);
    setTurnNumber(1);
    setDefendBuff(false);
    setShieldHp(0);
    setLastTelemetry(null);
    appendLog({
      category: 'combat',
      title: `Khiêu chiến thủ lĩnh · ${ZONES[char.currentZone]?.name}`,
      summary: 'Đối thủ cấp thủ lĩnh đã nhập trận',
      rolls: [],
      tone: 'danger',
    });
  };

  const handleHitWorldBoss = async () => {
    if (!char || !derived || !worldBoss || worldBoss.hp <= 0) return;
    const r = rollD100();
    const critPct = Math.round(derived.critRate * 100);
    const isCrit = r <= critPct;
    const dmg = Math.max(
      12,
      Math.round(
        rollInt(Math.round(derived.physAtk * 0.9), Math.round(derived.physAtk * 1.25)) *
          (isCrit ? derived.critMult : 1)
      )
    );
    try {
      const res = await api.hitWorldBoss(char.id, dmg);
      store.setWorldBoss(res.boss);
      const rolls = [{ label: 'Bạo kích', formula: `1d100 ≤ ${critPct}%`, rolled: r, target: critPct, success: isCrit }];
      setLastTelemetry({ title: `World Boss: ${worldBoss.name}`, summary: `Gây ${dmg.toLocaleString()} DMG`, rolls });
      appendLog({
        category: 'combat',
        title: `Công kích World Boss`,
        summary: `Gây ${dmg.toLocaleString()} sát thương${isCrit ? ' (Bạo kích)' : ''}${res.rewardText ? ` · ${res.rewardText}` : ''}`,
        rolls,
        tone: isCrit ? 'crit' : 'good',
      });
    } catch {
      store.pushToast('Lỗi kết nối', 'Không thể tấn công World Boss lúc này', 'warn');
    }
  };

  const processDefeatedEnemies = useCallback(
    (defeated: NumericEnemy[], remainingAlive: NumericEnemy[]) => {
      const s = useGameStore.getState();
      const c = s.character;
      if (!c) return;
      const newLoot: GroundLootEntry[] = [];
      let totalExp = 0;
      const lootRolls: RngRollRecord[] = [];
      for (const d of defeated) {
        totalExp += d.expReward;
        const r = rollEnemyLootDrops(d, selectedDepth.rewardMult, c.baseStats?.luk ?? 10);
        newLoot.push(...r.loot);
        lootRolls.push(...r.rolls);
      }

      if (totalExp > 0) {
        const expRes = applyExpGain(c.level, c.exp, c.expToNext || computeNextLevelExp(c.level), totalExp);
        s.updateCharacter((prev) => ({
          ...prev,
          level: Math.min(MAX_LEVEL, expRes.level),
          exp: expRes.exp,
          expToNext: expRes.expToNext,
          unspentStatPoints: prev.unspentStatPoints + expRes.gainedLevels * 5,
          skillPoints: (prev.skillPoints ?? 0) + expRes.gainedLevels,
          kills: prev.kills + defeated.length,
        }));
        if (expRes.gainedLevels > 0) {
          sfx.playLevelUp?.();
          s.pushToast('Thăng cấp', `Đạt Lv.${expRes.level} (+${expRes.gainedLevels * 5} điểm)`, 'system');
        }
      }

      if (newLoot.length > 0) {
        setGroundLoot((prev) => [...newLoot, ...prev].slice(0, 24));
        appendLog({
          category: 'loot',
          title: `Chiến lợi phẩm rơi (+${newLoot.length})`,
          summary: `Nhận +${totalExp} EXP. Nhấn Nhặt thủ công trên khay đồ rơi`,
          rolls: lootRolls,
          tone: 'good',
        });
      }

      setSessionStats((prev) => ({ ...prev, kills: prev.kills + defeated.length }));

      if (defeated.some((d) => !d.isTraining && !d.isPvp)) {
        s.progressGuildQuests('kill_monsters', defeated.filter((d) => !d.isTraining).length, c.currentZone);
        if (defeated.some((d) => d.isBoss)) s.progressGuildQuests('kill_boss', 1, c.currentZone);
      }

      if (remainingAlive.length === 0) {
        if (s.activePvp) {
          const wonReward = 120 + (s.activePvp.opponentLevel ?? 1) * 15;
          s.endPvpSession(true, `Thắng ${s.activePvp.opponentName} (+${wonReward} LT, +22 Elo)`, c.gold + wonReward, c.pvpRating + 22);
        } else if (s.activeDungeon && !s.activeDungeon.cleared) {
          if (s.activeDungeon.wave < s.activeDungeon.totalWaves) {
            s.advanceDungeonWave();
          } else {
            s.claimDungeonBossChest();
            appendLog({
              category: 'loot',
              title: 'Hoàn thành Dungeon',
              summary: 'Đã nhận rương thủ lĩnh Dungeon',
              rolls: [],
              tone: 'crit',
            });
          }
        }
      }
    },
    [selectedDepth.rewardMult, appendLog]
  );

  const executeCommand = useCallback(
    (command: PlayerCommandKind, skillSlotIdx?: 0 | 1 | 2 | 3) => {
      if (!char || !derived || combatBusy) return;
      const alive = enemies.filter((e) => e.hp > 0);
      if (alive.length === 0) return;

      cancelManualJob('Gián đoạn do ra lệnh chiến đấu');

      const skillId = skillSlotIdx !== undefined ? char.equippedSkills[skillSlotIdx] : null;
      const skillDef = skillId ? SKILL_MAP[skillId] ?? null : null;

      if (command === 'skill') {
        if (skillSlotIdx === undefined || !skillDef) return;
        if (skillTurnCds[skillSlotIdx] > 0) {
          return store.pushToast('Chiêu đang hồi', `Chờ ${skillTurnCds[skillSlotIdx]} lượt nữa`, 'warn');
        }
        const prev = computePlayerAttackPreview(char, derived, alive[0], skillDef);
        if (char.mp < prev.mpCost) {
          return store.pushToast('Không đủ MP', `Cần ${prev.mpCost} MP`, 'warn');
        }
        if (stamina < prev.staminaCost) {
          return store.pushToast('Kiệt sức', 'Chọn Phòng thủ để hồi thể lực', 'warn');
        }
      } else if (command === 'basic_attack' && stamina < 8) {
        return store.pushToast('Kiệt sức', 'Cần 8 thể lực để đánh thường', 'warn');
      } else if (command === 'system_skill' && systemTurnCd > 0) {
        return store.pushToast('Tuyệt kỹ đang hồi', `Chờ ${systemTurnCd} lượt nữa`, 'warn');
      } else if (command === 'appraise' && !caps?.appraisal.unlocked && !adminGodMode) {
        return store.pushToast('Chưa mở Thẩm định', 'Cần Bí kíp Thẩm định tại Thương hội', 'warn');
      } else if (command === 'capture' && !caps?.pets.unlocked && !adminGodMode) {
        return store.pushToast('Chưa mở Ngự thú', 'Cần thiên phú hoặc kỹ năng Ngự thú', 'warn');
      }

      setCombatBusy(true);
      advanceClockMinutes(3);
      setCommandCount((c) => c + 1);

      const res = resolvePlayerCommand({
        command,
        char,
        derived,
        enemies,
        targetUid: selectedEnemyUid,
        skillDef,
        stamina,
        isOverloaded: carryInfo.overloaded,
      });

      if (res.didCrit) setSessionStats((p) => ({ ...p, crits: p.crits + 1 }));
      setStamina((prev) => Math.max(0, Math.min(100, prev + res.playerDelta.stamina)));
      if (res.playerDelta.hp !== 0 || res.playerDelta.mp !== 0 || res.capturedPet) {
        store.updateCharacter((prev) => ({
          ...prev,
          hp: Math.max(1, Math.min(derived.maxHp, prev.hp + res.playerDelta.hp)),
          mp: Math.max(0, Math.min(derived.maxMp, prev.mp + res.playerDelta.mp)),
          pets: res.capturedPet ? [...prev.pets, res.capturedPet] : prev.pets,
        }));
      }
      if (command === 'skill' && skillSlotIdx !== undefined && res.turnCooldownSet) {
        setSkillTurnCds((prev) => {
          const next: [number, number, number, number] = [...prev];
          next[skillSlotIdx] = res.turnCooldownSet!;
          return next;
        });
      }
      if (command === 'system_skill' && res.turnCooldownSet) {
        setSystemTurnCd(res.turnCooldownSet);
      }

      setLastTelemetry({ title: `Lượt ${turnNumber}`, summary: res.logSummary, rolls: res.rolls });
      appendLog({
        category: command === 'appraise' ? 'rng' : 'combat',
        title: `Lượt ${turnNumber}`,
        summary: res.logSummary,
        rolls: res.rolls,
        tone: res.tone,
      });

      if (res.escaped) {
        setEnemies([]);
        setSelectedEnemyUid(null);
        setDefendBuff(false);
        setShieldHp(0);
        setCombatBusy(false);
        if (store.activePvp) {
          store.endPvpSession(false, 'Đã rút lui khỏi Đài luận võ', char.gold, Math.max(800, char.pvpRating - 10));
        }
        return;
      }

      const curEnemies = res.enemies;
      const aliveAfterPlayer = curEnemies.filter((e) => e.hp > 0);
      if (res.defeatedEnemies.length > 0) {
        processDefeatedEnemies(res.defeatedEnemies, aliveAfterPlayer);
      }

      if (command === 'appraise') {
        setEnemies(curEnemies);
        setCombatBusy(false);
        return;
      }

      if (aliveAfterPlayer.length === 0) {
        setEnemies([]);
        setSelectedEnemyUid(null);
        setDefendBuff(false);
        setShieldHp(0);
        setCombatBusy(false);
        return;
      }

      const curDefend = defendBuff || res.playerDelta.defendBuff;
      const curShield = shieldHp + res.playerDelta.shieldHp;
      const eTurn = resolveEnemyAndPetTurn({
        char: useGameStore.getState().character ?? char,
        derived,
        enemies: curEnemies,
        defendBuff: curDefend,
        shieldHp: curShield,
        isNight,
      });

      if (eTurn.dodges > 0) setSessionStats((p) => ({ ...p, dodges: p.dodges + eTurn.dodges }));
      if (eTurn.playerStaminaDelta !== 0) {
        setStamina((p) => Math.max(0, Math.min(100, p + eTurn.playerStaminaDelta)));
      }

      const defeatedSide = [...eTurn.defeatedByDot, ...eTurn.defeatedByPet];
      const finalAlive = eTurn.enemies.filter((e) => e.hp > 0);
      if (defeatedSide.length > 0) {
        processDefeatedEnemies(defeatedSide, finalAlive);
      }

      if (eTurn.playerHpLoss > 0 || eTurn.woundProcs.bleedDelta > 0 || eTurn.woundProcs.infectionDelta > 0 || eTurn.woundProcs.fracture) {
        const curHpAfter = (useGameStore.getState().character?.hp ?? char.hp) - eTurn.playerHpLoss;
        if (curHpAfter <= 0) {
          if (store.activePvp) {
            store.endPvpSession(false, `Thua ${store.activePvp.opponentName}`, char.gold, Math.max(800, char.pvpRating - 14));
            store.updateCharacter((p) => ({ ...p, hp: Math.max(20, Math.round(derived.maxHp * 0.25)) }));
            setEnemies([]);
            setCombatBusy(false);
            return;
          }
          const ward = store.tryNearDeathOrRevive('revive');
          if (!ward.triggered) {
            store.markCharacterDead('Gục ngã trong giao tranh số hóa');
            setEnemies([]);
            setCombatBusy(false);
            return;
          }
        } else {
          store.updateCharacter((prev) => {
            const ps = ensureCalendarSurvival(prev.survival);
            const ailments = [...ps.ailments];
            if (eTurn.woundProcs.fracture && !ailments.some((a) => a.kind === 'fracture')) {
              ailments.push({ kind: 'fracture', expiresAt: Date.now() + 600_000 });
            }
            return {
              ...prev,
              hp: Math.max(1, prev.hp - eTurn.playerHpLoss),
              survival: {
                ...ps,
                bleedSeverity: Math.min(100, ps.bleedSeverity + eTurn.woundProcs.bleedDelta),
                infectionLevel: Math.min(100, ps.infectionLevel + eTurn.woundProcs.infectionDelta),
                pain: Math.min(100, ps.pain + eTurn.woundProcs.painDelta),
                ailments,
              },
            };
          });
        }
      }

      if (eTurn.summaryLines.length > 0) {
        appendLog({
          category: 'combat',
          title: `Phản công lượt ${turnNumber}`,
          summary: eTurn.summaryLines.join(' · '),
          rolls: eTurn.rolls,
          tone: eTurn.tone,
        });
      }

      setEnemies(finalAlive);
      setSelectedEnemyUid((prevUid) =>
        finalAlive.some((e) => e.uid === prevUid) ? prevUid : finalAlive[0]?.uid ?? null
      );
      setDefendBuff(false);
      setShieldHp(0);
      setSkillTurnCds((prev) => prev.map((v) => Math.max(0, v - 1)) as [number, number, number, number]);
      setSystemTurnCd((v) => Math.max(0, v - 1));
      setTurnNumber((n) => n + 1);
      setCombatBusy(false);
    },
    [
      char,
      derived,
      combatBusy,
      enemies,
      cancelManualJob,
      skillTurnCds,
      stamina,
      systemTurnCd,
      caps,
      adminGodMode,
      advanceClockMinutes,
      selectedEnemyUid,
      carryInfo.overloaded,
      appendLog,
      turnNumber,
      defendBuff,
      shieldHp,
      isNight,
      processDefeatedEnemies,
      store,
    ]
  );

  // Keyboard shortcuts (synced: Hệ thống = H)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const tag = el?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement)?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape') {
        if (manualJobRef.current) {
          e.preventDefault();
          cancelManualJob('Hủy bằng phím Esc');
          return;
        }
        if (drawerOpenLg) {
          setDrawerOpenLg(false);
          return;
        }
        if (activeModal) store.setActiveModal(null);
        return;
      }
      if (e.key === 'F1') {
        e.preventDefault();
        store.toggleHotkeysModal();
        return;
      }
      if (e.key === 'F9' && authUser?.role === 'admin') {
        e.preventDefault();
        store.setActiveModal(activeModal === 'admin' ? null : 'admin');
        return;
      }
      if (activeModal) return;

      const k = e.key.toLowerCase();
      if (k === 'i') store.setActiveModal('inventory');
      else if (k === 'h') store.setActiveModal('system');
      else if (k === 'b') store.setActiveModal('rift');
      else if (k === 'p') store.setActiveModal('pets');
      else if (k === 'm') store.setActiveModal('market');
      else if (k === '1') handleQuickSlot(1);
      else if (k === '2') handleQuickSlot(2);
      else if (k === '3') handleQuickSlot(3);
      else if (k === '4') handleQuickSlot(4);
      else if (k === 'a') executeCommand('basic_attack');
      else if (k === 'q') executeCommand('skill', 0);
      else if (k === 'e') executeCommand('skill', 1);
      else if (k === 'r') executeCommand('skill', 2);
      else if (k === 't') executeCommand('skill', 3);
      else if (k === 'z') executeCommand('system_skill');
      else if (k === 'd') executeCommand('defend');
      else if (e.key === 'Tab') {
        e.preventDefault();
        executeCommand('appraise');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, authUser?.role, cancelManualJob, drawerOpenLg, executeCommand, handleQuickSlot, store]);

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    wsClient.send({ type: 'chat:send', text: chatText.trim() });
    setChatText('');
  };

  if (!char || !derived) return null;

  const sysDef = SYSTEM_MAP[char.systemId];
  const raceDef = char.raceId ? RACES[char.raceId] : null;
  const activeTitle = char.activeTitleId ? TITLE_MAP[char.activeTitleId] : null;
  const targetEnemy = enemies.find((e) => e.uid === selectedEnemyUid) ?? enemies[0] ?? null;
  const basicPreview = computePlayerAttackPreview(char, derived, targetEnemy, null);
  const expNeeded = char.expToNext || computeNextLevelExp(char.level);
  const pct = (v: number, m: number) => Math.max(0, Math.min(100, (v / Math.max(1, m)) * 100));
  const filteredLogs = logFilter === 'all' ? logs : logs.filter((l) => l.category === logFilter);
  const aliveCount = enemies.filter((e) => e.hp > 0).length;
  const inBattle = aliveCount > 0;
  const canAppraise = Boolean(caps?.appraisal.unlocked || adminGodMode);
  const canCapture = Boolean(caps?.pets.unlocked || adminGodMode);
  const fleeChancePreview = Math.max(
    20,
    Math.min(
      92,
      Math.round(52 + (char.baseStats?.agi ?? 10) * 0.65 + (stamina < 20 ? -18 : 0) + (carryInfo.overloaded ? -20 : 0))
    )
  );
  const claimedSet = new Set(char.tutorial?.claimedIds ?? []);
  const completedSet = new Set(char.tutorial?.completedIds ?? []);
  const primaryGaugeRoll = lastTelemetry?.rolls.find((r) => r.formula.includes('1d100')) ?? null;

  const openStationModal = (station: TownStationDef) => {
    store.completeTutorialStep('tut_npc_loot');
    if (station.id === 'npc_inn') {
      startManualAction('rest_sit', { labelOverride: 'Đang nghỉ ngơi tại Quán trọ' });
      return;
    }
    if (station.openMentorTab) {
      store.openMentorModal('skills');
      return;
    }
    if (station.modal) {
      store.setActiveModal(station.modal);
    }
  };

  const renderBar = (label: string, cur: number, max: number, color: string, suffix = '') => (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#b5b0a6] whitespace-nowrap">{label}</span>
        <span className="font-mono-num tabular-nums text-[#f4f2ee] whitespace-nowrap">
          {Math.round(cur).toLocaleString()}
          <span className="text-[#7c776e]"> / {Math.round(max).toLocaleString()}{suffix}</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-[4px] bg-[#0f0f11]">
        <div
          className="h-full rounded-[4px] transition-[transform] duration-200 origin-left"
          style={{ width: `${pct(cur, max)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );

  const ledgerRow = (label: string, value: string, valueColor = '#f4f2ee') => (
    <div className="flex items-center justify-between gap-2 py-1.5 border-b border-[rgba(244,242,238,0.06)] last:border-b-0 text-xs">
      <span className="text-[#7c776e] whitespace-nowrap">{label}</span>
      <span className="font-mono-num tabular-nums font-medium whitespace-nowrap" style={{ color: valueColor }}>
        {value}
      </span>
    </div>
  );

  const leftPanel = (
    <div className="space-y-4 pb-6">
      {/* Vitals */}
      <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-[#d4a853] flex items-center gap-2">
            <HeartPulse className="h-4 w-4 stroke-[1.5]" />
            <span>Sinh lực & Sinh tồn</span>
          </h2>
          <span className="font-mono-num tabular-nums text-xs text-[#b5b0a6]">
            {derived.powerScore.toLocaleString()} <span className="text-[#7c776e]">LC</span>
          </span>
        </div>

        <div className="space-y-2.5">
          {renderBar('Sinh lực (HP)', char.hp, derived.maxHp, '#dc4c4c')}
          {renderBar('Linh lực (MP)', char.mp, derived.maxMp, '#5b9bd5')}
          {renderBar('Thể lực', stamina, 100, '#3ea875')}
          {renderBar(`Kinh nghiệm`, char.exp, expNeeded, '#d4a853')}
        </div>

        <div className="pt-2 border-t border-[rgba(244,242,238,0.08)]">
          {ledgerRow('Độ no', `${Math.round(survival.hunger)}%`, survival.hunger < 30 ? '#dc4c4c' : '#f4f2ee')}
          {ledgerRow('Độ khát', `${Math.round(survival.thirst)}%`, survival.thirst < 30 ? '#dc4c4c' : '#f4f2ee')}
          {ledgerRow('Thân nhiệt', `${survival.bodyTemp.toFixed(1)} °C`, survival.bodyTemp < 35.8 ? '#7dd3fc' : '#f4f2ee')}
          {ledgerRow('Tải trọng', `${carryInfo.weight.toFixed(1)} / ${carryInfo.maxWeight} kg`, carryInfo.overloaded ? '#dc4c4c' : '#3ea875')}
          {ledgerRow('Chảy máu', `${Math.round(survival.bleedSeverity)}`, survival.bleedSeverity > 0 ? '#dc4c4c' : '#3ea875')}
          {ledgerRow('Nhiễm trùng', `${Math.round(survival.infectionLevel)}`, survival.infectionLevel > 0 ? '#d97736' : '#3ea875')}
          {ledgerRow('Đau / Mệt', `${Math.round(survival.pain)} / ${Math.round(survival.fatigue)}`, survival.pain > 30 ? '#d4a853' : '#b5b0a6')}
        </div>

        {moodles.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[rgba(244,242,238,0.08)]">
            {moodles.map((m) => {
              const mColor = m.severity === 'danger' ? '#dc4c4c' : m.severity === 'warn' ? '#d4a853' : '#5b9bd5';
              return (
                <span
                  key={m.id}
                  onMouseEnter={(e) =>
                    showSystemTooltip(
                      {
                        title: m.label,
                        badge: m.severity === 'danger' ? 'Nguy kịch' : m.severity === 'warn' ? 'Cảnh báo' : 'Lưu ý',
                        badgeColor: mColor,
                        accentColor: mColor,
                        description: `${m.penaltyText}. ${m.cureHint}`,
                      },
                      e.clientX,
                      e.clientY,
                      `moodle_${m.id}`
                    )
                  }
                  onMouseLeave={() => hideSystemTooltip()}
                  className="inline-flex cursor-help items-center gap-1.5 rounded-[6px] border px-2 py-1 text-[11px] font-medium"
                  style={{ borderColor: `${mColor}44`, backgroundColor: `${mColor}14`, color: mColor }}
                >
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: mColor }} />
                  {m.label}
                </span>
              );
            })}
          </div>
        )}
      </section>

      {/* Combat Stats Ledger */}
      <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-[#d4a853]">Chỉ số chiến đấu</h2>
          {char.unspentStatPoints > 0 && (
            <button
              onClick={() => store.setActiveModal('inventory')}
              className="rounded-[6px] border border-[#d4a853]/40 bg-[#d4a853]/12 px-2 py-0.5 font-mono-num tabular-nums text-[11px] font-medium text-[#d4a853] cursor-pointer hover:bg-[#d4a853]/20"
            >
              +{char.unspentStatPoints} điểm
            </button>
          )}
        </div>
        <div>
          {ledgerRow('Công vật lý (ATK)', Math.round(derived.physAtk).toLocaleString())}
          {ledgerRow('Công phép (MATK)', Math.round(derived.magAtk).toLocaleString())}
          {ledgerRow('Phòng thủ (DEF)', Math.round(derived.defense).toLocaleString())}
          {ledgerRow('Tốc đánh', `${derived.attackSpeed.toFixed(2)}x`)}
          {ledgerRow('Tỷ lệ trúng', `${basicPreview.hitChancePct}%`, '#3ea875')}
          {ledgerRow('Bạo kích', `${Math.round(derived.critRate * 100)}% (x${derived.critMult.toFixed(2)})`, '#d4a853')}
          {ledgerRow('Né đòn', `${Math.round(derived.dodgeRate * 100)}%`)}
          {ledgerRow('Hút máu', `${Math.round(derived.lifesteal * 100)}%`)}
          {ledgerRow('Linh thú xuất trận', `${char.pets.filter((p) => p.active).length} / ${derived.maxActivePets}`)}
          {ledgerRow('Điểm kỹ năng', `${char.skillPoints ?? 0} SP`, '#d4a853')}
        </div>
      </section>
    </div>
  );

  // Survival dock definitions with live inventory counts & disabled checks
  const survivalGroups: Record<SurvivalTab, Array<{
    kind: ManualActionKind;
    label: string;
    meta: string;
    icon: React.ReactNode;
    disabled: boolean;
  }>> = {
    care: [
      {
        kind: 'bandage',
        label: 'Băng bó',
        meta: `${invCounts.bandage} có`,
        icon: <Bandage className="h-4 w-4 stroke-[1.5]" />,
        disabled: invCounts.bandage === 0 || Boolean(manualJob),
      },
      {
        kind: 'disinfect',
        label: 'Sát trùng',
        meta: `${invCounts.alcohol} có`,
        icon: <SprayCan className="h-4 w-4 stroke-[1.5]" />,
        disabled: invCounts.alcohol === 0 || Boolean(manualJob),
      },
      {
        kind: 'splint',
        label: 'Nẹp xương',
        meta: `${invCounts.splint} có`,
        icon: <Bone className="h-4 w-4 stroke-[1.5]" />,
        disabled: invCounts.splint === 0 || Boolean(manualJob),
      },
      {
        kind: 'heal_potion',
        label: 'Đan hồi HP',
        meta: `${invCounts.hpPot} có`,
        icon: <FlaskConical className="h-4 w-4 stroke-[1.5]" />,
        disabled: invCounts.hpPot === 0 || Boolean(manualJob),
      },
    ],
    food: [
      {
        kind: 'eat',
        label: 'Ăn lương thực',
        meta: `${invCounts.food} có`,
        icon: <Utensils className="h-4 w-4 stroke-[1.5]" />,
        disabled: invCounts.food === 0 || Boolean(manualJob),
      },
      {
        kind: 'drink',
        label: 'Uống nước sạch',
        meta: `${invCounts.water} có`,
        icon: <Droplets className="h-4 w-4 stroke-[1.5]" />,
        disabled: invCounts.water === 0 || Boolean(manualJob),
      },
      {
        kind: 'boil_water',
        label: 'Đun sôi nước',
        meta: activeCampfire ? `${invCounts.rawWater} lã` : 'Cần lửa',
        icon: <GlassWater className="h-4 w-4 stroke-[1.5]" />,
        disabled: !activeCampfire || invCounts.rawWater === 0 || Boolean(manualJob),
      },
      {
        kind: 'cook_meat',
        label: 'Nướng thịt thú',
        meta: activeCampfire ? `${invCounts.rawMeat} sống` : 'Cần lửa',
        icon: <Drumstick className="h-4 w-4 stroke-[1.5]" />,
        disabled: !activeCampfire || invCounts.rawMeat === 0 || Boolean(manualJob),
      },
    ],
    camp: [
      {
        kind: 'light_campfire',
        label: 'Nhóm lửa trại',
        meta: `${invCounts.wood} củi`,
        icon: <Flame className="h-4 w-4 stroke-[1.5]" />,
        disabled: invCounts.wood === 0 || Boolean(manualJob),
      },
      {
        kind: 'forage_wood',
        label: 'Kiếm củi khô',
        meta: '2.6s · -8 TL',
        icon: <Axe className="h-4 w-4 stroke-[1.5]" />,
        disabled: Boolean(manualJob),
      },
      {
        kind: 'collect_water',
        label: 'Múc nước suối',
        meta: '2.0s · -4 TL',
        icon: <Waves className="h-4 w-4 stroke-[1.5]" />,
        disabled: Boolean(manualJob),
      },
      {
        kind: 'rest_sit',
        label: 'Ngồi nghỉ',
        meta: '+38 thể lực',
        icon: <Armchair className="h-4 w-4 stroke-[1.5]" />,
        disabled: Boolean(manualJob),
      },
    ],
  };

  const centerPanel = (
    <div className="space-y-4 pb-6">
      {/* Slim Mandatory Tutorial Strip (Always Above the Fold, Never Covered by Chat) */}
      {!tutFinished && nextTutorial && (
        <section className="rounded-[12px] border border-[#d4a853]/35 bg-[#191712] p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-medium text-[#d4a853] whitespace-nowrap">
                Tân thủ {claimedSet.size}/{TUTORIAL_QUESTS.length}
              </span>
              <div className="flex items-center gap-1" aria-label="Tiến độ tân thủ">
                {TUTORIAL_QUESTS.map((q) => {
                  const isClaimed = claimedSet.has(q.id);
                  const isDone = completedSet.has(q.id) && !isClaimed;
                  const isCurrent = nextTutorial.id === q.id;
                  return (
                    <span
                      key={q.id}
                      title={`Bước ${q.step}: ${q.title}`}
                      className={`h-1.5 w-3 rounded-[2px] ${
                        isClaimed
                          ? 'bg-[#3ea875]'
                          : isDone
                            ? 'bg-[#d4a853]'
                            : isCurrent
                              ? 'bg-[#f4f2ee]'
                              : 'bg-[#2a2a2e]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
            <span className="text-[11px] text-[#b5b0a6]">Đang khóa tầng sâu</span>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-sm font-medium text-[#f4f2ee]">
                Bước {nextTutorial.step}: {nextTutorial.title}
              </div>
              <p className="text-xs text-[#b5b0a6] leading-relaxed">{nextTutorial.guideHint}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {completedSet.has(nextTutorial.id) && !claimedSet.has(nextTutorial.id) && (
                <button
                  onClick={() => store.claimTutorialReward(nextTutorial.id)}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#d4a853] px-3 py-1.5 text-xs font-medium text-[#0f0f11] cursor-pointer hover:bg-[#dfba6d]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Nhận thưởng bước {nextTutorial.step}</span>
                </button>
              )}
              {nextTutorial.quickModal && (
                <button
                  onClick={() => store.setActiveModal(nextTutorial.quickModal!)}
                  className="rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-3 py-1.5 text-xs font-medium text-[#f4f2ee] cursor-pointer hover:border-[#d4a853]/50"
                >
                  Mở bảng
                </button>
              )}
              <button
                onClick={() => store.grantTutorialSupplies()}
                className="rounded-[8px] border border-[rgba(244,242,238,0.1)] bg-[#161619] px-3 py-1.5 text-xs font-medium text-[#b5b0a6] cursor-pointer hover:text-[#f4f2ee]"
              >
                Tiếp tế
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Location Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-1.5">
        <div className="flex flex-wrap gap-1">
          {[
            { id: 'town' as LocationTab, label: 'Thành trì', icon: <Castle className="h-4 w-4 stroke-[1.5]" /> },
            { id: 'water' as LocationTab, label: 'Bờ hồ / Biển', icon: <Waves className="h-4 w-4 stroke-[1.5]" /> },
            { id: 'wild' as LocationTab, label: 'Dã ngoại & Chiến đấu', icon: <Trees className="h-4 w-4 stroke-[1.5]" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setLocationTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-[8px] px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                locationTab === t.id
                  ? 'bg-[#26262b] text-[#f4f2ee] border border-[rgba(244,242,238,0.14)]'
                  : 'border border-transparent text-[#b5b0a6] hover:text-[#f4f2ee]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => store.sleepUntilNextMorning(locationTab === 'town')}
          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] px-3 py-2 text-xs font-medium text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer whitespace-nowrap"
        >
          <Moon className="h-3.5 w-3.5 stroke-[1.5]" />
          <span>Qua đêm</span>
        </button>
      </div>

      {/* TOWN NPC STATIONS */}
      {locationTab === 'town' && (
        <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-[#f4f2ee]">
              {ZONES[char.currentZone]?.name ?? 'Vạn Giới Thành'}
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-[#3ea875]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#3ea875]" />
              Khu an toàn
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {TOWN_STATIONS.map((st) => {
              const active = selectedStationId === st.id;
              return (
                <button
                  key={st.id}
                  onClick={() => setSelectedStationId(st.id)}
                  className={`rounded-[10px] border p-3 text-left transition-colors cursor-pointer space-y-1 ${
                    active
                      ? 'border-[#d4a853]/60 bg-[#201d17]'
                      : 'border-[rgba(244,242,238,0.07)] bg-[#1b1b1f] hover:border-[rgba(244,242,238,0.16)]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-[#f4f2ee]">
                    <span className={active ? 'text-[#d4a853]' : 'text-[#7c776e]'}>
                      <StationIcon id={st.id} />
                    </span>
                    <span className="leading-snug">{st.label}</span>
                  </div>
                  <p className="text-[11px] leading-snug text-[#7c776e]">{st.shortDesc}</p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] px-4 py-3">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="text-[#d4a853]">
                <StationIcon id={selectedStation.id} />
              </span>
              <span className="text-[#7c776e]">Đang chọn:</span>
              <span className="font-medium text-[#f4f2ee]">{selectedStation.label}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => openStationModal(selectedStation)}
                className="rounded-[8px] bg-[#f4f2ee] px-4 py-2 text-xs font-medium text-[#0f0f11] cursor-pointer hover:bg-[#e5e2dc]"
              >
                {selectedStation.id === 'npc_inn' ? 'Nghỉ ngơi (3.2s)' : 'Mở dịch vụ NPC'}
              </button>
              {selectedStation.id === 'npc_inn' && (
                <button
                  onClick={() => store.sleepUntilNextMorning(true)}
                  className="rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-3.5 py-2 text-xs font-medium text-[#f4f2ee] cursor-pointer hover:border-[#d4a853]/50"
                >
                  Ngủ qua đêm
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* WATER / FISHING */}
      {locationTab === 'water' && (
        <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#f4f2ee] flex items-center gap-2">
              <Anchor className="h-4 w-4 stroke-[1.5] text-[#7c776e]" />
              <span>Bến nước & câu cá</span>
            </h2>
            <div className="inline-flex rounded-[8px] border border-[rgba(244,242,238,0.08)] bg-[#0f0f11] p-1 gap-1">
              {[
                { id: 'lake' as const, label: 'Hồ Linh Thủy' },
                { id: 'sea' as const, label: 'Bờ Biển Vô Tận' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setWaterSpotKind(s.id)}
                  className={`rounded-[6px] px-3 py-1 text-xs font-medium cursor-pointer ${
                    waterSpotKind === s.id ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-[#b5b0a6] leading-relaxed">
            Đang ở {waterSpotKind === 'sea' ? 'Bờ Biển Vô Tận' : 'Hồ Linh Thủy'}. Có thể múc nước suối thủ công hoặc mở bảng Câu cá khi đã có cần câu.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => startManualAction('collect_water')}
              disabled={Boolean(manualJob)}
              className="inline-flex items-center gap-2 rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-4 py-2 text-xs font-medium text-[#f4f2ee] disabled:opacity-40 cursor-pointer hover:border-[#d4a853]/50"
            >
              <Waves className="h-4 w-4 stroke-[1.5]" />
              <span>Múc nước suối (2.0s)</span>
            </button>
            <button
              onClick={() => store.setActiveModal('fishing')}
              className="inline-flex items-center gap-2 rounded-[8px] bg-[#f4f2ee] px-4 py-2 text-xs font-medium text-[#0f0f11] cursor-pointer hover:bg-[#e5e2dc]"
            >
              <Anchor className="h-4 w-4 stroke-[1.5]" />
              <span>Mở bảng câu cá</span>
            </button>
          </div>
        </section>
      )}

      {/* WILD EXPLORATION & DEPTH PICKER (Auto-collapses during active combat!) */}
      {locationTab === 'wild' && !inBattle && (
        <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-medium text-[#f4f2ee] flex items-center gap-2">
              <Compass className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
              <span>Độ sâu dã ngoại · {ZONES[char.currentZone]?.name}</span>
            </h2>
            <span className="font-mono-num text-xs text-[#7c776e]">
              {isNight ? 'Ban đêm (+10% chạm trán, +18% sát thương)' : 'Ban ngày'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {WILD_DEPTH_TIERS.map((d) => {
              const locked = d.requiresTutorialDone && !tutorialUnlocked;
              const active = selectedDepthId === d.id;
              return (
                <button
                  key={d.id}
                  onClick={() => setSelectedDepthId(d.id)}
                  className={`rounded-[10px] border p-3 text-left cursor-pointer transition-colors space-y-1.5 ${
                    active
                      ? 'border-[#d4a853]/60 bg-[#201d17]'
                      : 'border-[rgba(244,242,238,0.07)] bg-[#1b1b1f] hover:border-[rgba(244,242,238,0.16)]'
                  } ${locked ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#f4f2ee]">{d.label}</span>
                    <span className="font-mono-num tabular-nums text-[11px] text-[#d4a853]">
                      {locked ? 'Khóa' : `${d.meters}m`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-num tabular-nums text-[11px] text-[#7c776e]">
                    <span>Hạng {d.rankRange}</span>
                    <span>Quái {d.monsterChancePct}%</span>
                    <span>Thưởng x{d.rewardMult.toFixed(1)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExploreWild}
              disabled={selectedDepth.requiresTutorialDone && !tutorialUnlocked}
              className="inline-flex items-center gap-2 rounded-[8px] bg-[#f4f2ee] px-4 py-2 text-xs font-medium text-[#0f0f11] disabled:opacity-40 cursor-pointer hover:bg-[#e5e2dc]"
            >
              <Dices className="h-4 w-4 stroke-[1.5]" />
              <span>Dò tìm ngẫu nhiên</span>
            </button>
            <button
              onClick={handleStartTraining}
              className="inline-flex items-center gap-2 rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-4 py-2 text-xs font-medium text-[#f4f2ee] cursor-pointer hover:border-[#3ea875]/60"
            >
              <Target className="h-4 w-4 stroke-[1.5] text-[#3ea875]" />
              <span>Tập chiến (Mộc nhân)</span>
            </button>
            <button
              onClick={handleChallengeZoneBoss}
              disabled={!tutorialUnlocked}
              className="inline-flex items-center gap-2 rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-4 py-2 text-xs font-medium text-[#f4f2ee] disabled:opacity-40 cursor-pointer hover:border-[#dc4c4c]/60"
            >
              <Crown className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
              <span>Khiêu chiến thủ lĩnh</span>
            </button>
            {worldBoss && worldBoss.hp > 0 && (
              <button
                onClick={handleHitWorldBoss}
                className="inline-flex items-center gap-2 rounded-[8px] border border-[#d4a853]/40 bg-[#d4a853]/10 px-4 py-2 text-xs font-medium text-[#d4a853] cursor-pointer hover:bg-[#d4a853]/18"
              >
                <Swords className="h-4 w-4 stroke-[1.5]" />
                <span className="font-mono-num tabular-nums">World Boss · {Math.round(worldBoss.hp).toLocaleString()} HP</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* ACTIVE COMMAND-DIRECTED COMBAT STAGE (Promoted to top during combat!) */}
      {inBattle && (
        <section className="rounded-[12px] border border-[rgba(212,168,83,0.28)] bg-[#161619] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[rgba(244,242,238,0.08)]">
            <div className="flex items-center gap-2.5">
              <Swords className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
              <h2 className="text-sm font-medium text-[#f4f2ee]">
                Giao tranh theo chỉ định · Lượt {turnNumber}
              </h2>
            </div>
            <div className="flex items-center gap-3 font-mono-num tabular-nums text-xs text-[#7c776e]">
              <span>{selectedDepth.label} ({selectedDepth.meters}m)</span>
              <span className="text-[#b5b0a6]">{aliveCount} mục tiêu</span>
            </div>
          </div>

          {/* Target Dossier Cards (Never brutally truncated!) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {enemies.map((e) => {
              const selected = targetEnemy?.uid === e.uid;
              const qual = getQualitativeHp(e.hp, e.maxHp);
              const intent = ENEMY_INTENT_META[e.intent];
              return (
                <button
                  key={e.uid}
                  onClick={() => setSelectedEnemyUid(e.uid)}
                  className={`rounded-[10px] border p-3.5 text-left transition-colors cursor-pointer space-y-2.5 ${
                    selected
                      ? 'border-[#d4a853]/75 bg-[#201d17]'
                      : 'border-[rgba(244,242,238,0.08)] bg-[#121214] hover:border-[rgba(244,242,238,0.2)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: e.appraised ? e.color : '#7c776e' }}
                      />
                      <span className="text-sm font-medium text-[#f4f2ee] leading-snug">
                        {e.appraised ? e.name : e.obscuredName}
                      </span>
                    </div>
                    {e.appraised ? (
                      <RankBadge rank={e.rank} size="sm" />
                    ) : (
                      <span className="rounded-[4px] bg-[#1e1e22] px-1.5 py-0.5 font-mono-num text-[11px] text-[#7c776e] shrink-0">
                        ???
                      </span>
                    )}
                  </div>

                  {e.appraised ? (
                    <>
                      {renderBar(`Lv.${e.level} HP`, e.hp, e.maxHp, '#dc4c4c')}
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num tabular-nums text-[11px] text-[#b5b0a6]">
                        <span>ATK {e.atk} · DEF {e.def} · EXP {e.expReward}</span>
                        <span className="inline-flex items-center gap-1 text-[#d4a853]">
                          <IntentIcon kind={e.intent} className="h-3.5 w-3.5 stroke-[1.5]" />
                          {intent.label}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[#7c776e]">Tình trạng</span>
                        <span className="font-medium" style={{ color: qual.color }}>{qual.label}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#b5b0a6]">
                        <span className="inline-flex items-center gap-1">
                          <IntentIcon kind={e.intent} className="h-3.5 w-3.5 stroke-[1.5]" />
                          {intent.rough}
                        </span>
                        <span className="text-[#7c776e]">
                          {canAppraise ? 'Nhấn Tab để thẩm định' : 'Cần Bí kíp Thẩm định'}
                        </span>
                      </div>
                    </div>
                  )}

                  {e.statuses.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {e.statuses.map((st, idx) => (
                        <span key={idx} className="rounded-[4px] border border-[rgba(244,242,238,0.1)] bg-[#1e1e22] px-1.5 py-0.5 font-mono-num text-[11px] text-[#b5b0a6]">
                          {st.kind} · {st.turns} lượt
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* HERO MOMENT: Live Dice & Probability Telemetry Strip */}
          {lastTelemetry && (
            <div className="rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#f4f2ee]">{lastTelemetry.summary}</span>
                <span className="font-mono-num text-[11px] text-[#7c776e]">{lastTelemetry.title}</span>
              </div>
              {primaryGaugeRoll && <ProbabilityGauge roll={primaryGaugeRoll} />}
              {lastTelemetry.rolls.length > (primaryGaugeRoll ? 1 : 0) && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono-num tabular-nums text-[11px] text-[#b5b0a6]">
                  {lastTelemetry.rolls
                    .filter((r) => r !== primaryGaugeRoll)
                    .map((r, i) => (
                      <span key={i}>
                        <span className="text-[#7c776e]">{r.label}:</span>{' '}
                        <span className={r.success === true ? 'text-[#3ea875]' : r.success === false ? 'text-[#dc4c4c]' : 'text-[#d4a853]'}>
                          {r.rolled}
                        </span>
                        {r.detail ? ` (${r.detail})` : ''}
                      </span>
                    ))}
                </div>
              )}
            </div>
          )}

          {/* Command Deck (Wide, Clean, Zero 2-Letter Truncation) */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
              <button
                onClick={() => executeCommand('basic_attack')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[#d4a853]/50 bg-[#201d17] p-3 text-left transition-colors hover:bg-[#2a251c] disabled:opacity-45 cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#f4f2ee]">
                  <span>Đánh thường</span>
                  <span className="sys-keycap">A</span>
                </div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#b5b0a6]">
                  {basicPreview.hitChancePct}% · {basicPreview.minDmg}–{basicPreview.maxDmg}
                </div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#3ea875]">-8 thể lực</div>
              </button>

              <button
                onClick={() => executeCommand('defend')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-3 text-left transition-colors hover:bg-[#232328] disabled:opacity-45 cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#f4f2ee]">
                  <span>Phòng thủ</span>
                  <span className="sys-keycap">D</span>
                </div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#b5b0a6]">+45% DEF · +25% né</div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#3ea875]">+18 thể lực</div>
              </button>

              <button
                onClick={() => executeCommand('system_skill')}
                disabled={combatBusy || systemTurnCd > 0}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-3 text-left transition-colors hover:bg-[#232328] disabled:opacity-45 cursor-pointer space-y-1"
              >
                <div className="flex items-start justify-between gap-2 text-xs font-medium text-[#f4f2ee]">
                  <span className="leading-snug">{sysDef?.activeSkillName ?? 'Tuyệt kỹ hệ thống'}</span>
                  <span className="sys-keycap shrink-0">Z</span>
                </div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#d4a853]">
                  {systemTurnCd > 0 ? `Hồi ${systemTurnCd} lượt` : 'Đánh toàn bộ & hồi HP'}
                </div>
              </button>

              <button
                onClick={() => executeCommand('flee')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-3 text-left transition-colors hover:bg-[#232328] disabled:opacity-45 cursor-pointer space-y-1"
              >
                <div className="text-xs font-medium text-[#f4f2ee]">Rút lui</div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#b5b0a6]">Thoát {fleeChancePreview}%</div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#7c776e]">-10 thể lực</div>
              </button>
            </div>

            {/* 4 Equipped Skills (NO tier badges per user preference) */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
              {(['Q', 'E', 'R', 'T'] as const).map((keyCap, idx) => {
                const slotIdx = idx as 0 | 1 | 2 | 3;
                const skId = char.equippedSkills[slotIdx];
                const sk = skId ? SKILL_MAP[skId] : null;
                const cd = skillTurnCds[slotIdx];
                const preview = sk ? computePlayerAttackPreview(char, derived, targetEnemy, sk) : null;
                return (
                  <button
                    key={keyCap}
                    onClick={() => executeCommand('skill', slotIdx)}
                    disabled={!sk || cd > 0 || combatBusy}
                    className="rounded-[10px] border border-[rgba(244,242,238,0.09)] bg-[#121214] p-3 text-left transition-colors hover:border-[#d4a853]/50 disabled:opacity-40 cursor-pointer space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2 text-xs font-medium text-[#f4f2ee]">
                      <span className="leading-snug">{sk ? sk.name : 'Ô trống'}</span>
                      <span className="sys-keycap shrink-0">{keyCap}</span>
                    </div>
                    {sk && preview ? (
                      <div className="font-mono-num tabular-nums text-[11px] text-[#7c776e]">
                        {cd > 0
                          ? `Hồi ${cd} lượt`
                          : preview.isSupport
                            ? `Hỗ trợ · ${preview.mpCost} MP`
                            : `${preview.minDmg}–${preview.maxDmg} · ${preview.mpCost} MP`}
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#7c776e]">Chưa trang bị</div>
                    )}
                  </button>
                );
              })}
            </div>

            {(canAppraise || canCapture) && (
              <div className="flex flex-wrap gap-2">
                {canAppraise && (
                  <button
                    onClick={() => executeCommand('appraise')}
                    disabled={combatBusy || !targetEnemy || targetEnemy.appraised}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#d4a853]/40 bg-[#d4a853]/10 px-3 py-1.5 text-xs font-medium text-[#d4a853] disabled:opacity-40 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Thẩm định mục tiêu [Tab]</span>
                  </button>
                )}
                {canCapture && targetEnemy && !targetEnemy.isPvp && !targetEnemy.isTraining && (
                  <button
                    onClick={() => executeCommand('capture')}
                    disabled={combatBusy}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#3ea875]/40 bg-[#3ea875]/10 px-3 py-1.5 text-xs font-medium text-[#3ea875] disabled:opacity-40 cursor-pointer"
                  >
                    <PawPrint className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span className="font-mono-num tabular-nums">
                      Thu phục ({Math.min(92, Math.max(8, Math.round((targetEnemy.captureBaseRate + (1 - targetEnemy.hp / Math.max(1, targetEnemy.maxHp)) * 0.45 + (derived.captureBonus ?? 0)) * 100)))}%)
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Ground Loot Tray (Manual Pickup) */}
      {groundLoot.length > 0 && (
        <section className="rounded-[12px] border border-[#d4a853]/35 bg-[#191712] p-3.5 space-y-2.5">
          <div className="text-xs font-medium text-[#d4a853]">
            Chiến lợi phẩm dưới đất ({groundLoot.length}) — Nhấn để cúi nhặt thủ công
          </div>
          <div className="flex flex-wrap gap-2">
            {groundLoot.map((l) => (
              <button
                key={l.uid}
                disabled={Boolean(manualJob)}
                onClick={() =>
                  startManualAction('loot_drop', { lootUid: l.uid, labelOverride: `Đang cúi nhặt ${l.label}` })
                }
                className="rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#161619] px-3 py-1.5 text-xs font-medium text-[#f4f2ee] hover:border-[#d4a853]/60 disabled:opacity-45 cursor-pointer"
              >
                Nhặt: {l.label} <span className="font-mono-num text-[#7c776e]">0.55s</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Smart Manual Survival Dock (Segmented + Live Inventory Counts) */}
      <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
            <h2 className="text-xs font-medium text-[#f4f2ee]">Sinh tồn thủ công</h2>
            {activeCampfire && (
              <span className="text-[11px] text-[#d4a853]">· Đang có nguồn nhiệt</span>
            )}
          </div>
          <div className="inline-flex rounded-[8px] border border-[rgba(244,242,238,0.08)] bg-[#0f0f11] p-1 gap-1">
            {[
              { id: 'care' as SurvivalTab, label: 'Sơ cứu' },
              { id: 'food' as SurvivalTab, label: 'Dinh dưỡng' },
              { id: 'camp' as SurvivalTab, label: 'Dã ngoại' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSurvivalTab(tab.id)}
                className={`rounded-[6px] px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                  survivalTab === tab.id ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {manualView && (
          <div className="rounded-[8px] border border-[#d4a853]/45 bg-[#201d17] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#f4f2ee]">{manualView.label}</span>
              <div className="flex items-center gap-2 font-mono-num tabular-nums">
                <span className="text-[#d4a853]">{manualView.remainingSec.toFixed(1)}s</span>
                <button
                  onClick={() => cancelManualJob('Đã hủy thao tác')}
                  className="rounded-[4px] border border-[rgba(244,242,238,0.16)] bg-[#161619] px-2 py-0.5 text-[11px] text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
                >
                  Hủy [Esc]
                </button>
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-[4px] bg-[#0f0f11]">
              <div
                className="h-full bg-[#d4a853] transition-[transform] duration-75"
                style={{ width: `${Math.round(manualView.progress01 * 100)}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {survivalGroups[survivalTab].map((btn) => (
            <button
              key={btn.kind}
              onClick={() => startManualAction(btn.kind)}
              disabled={btn.disabled}
              className="rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-2.5 text-left transition-colors hover:border-[#d4a853]/45 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer space-y-1"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-[#f4f2ee]">
                <span className="text-[#b5b0a6]">{btn.icon}</span>
                <span className="leading-snug">{btn.label}</span>
              </div>
              <div className="font-mono-num tabular-nums text-[11px] text-[#7c776e]">{btn.meta}</div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );

  const rightPanel = (
    <div className="flex h-full flex-col rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] overflow-hidden">
      {/* Right Panel Header Switcher: RNG Log | World Chat */}
      <div className="flex items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.08)] px-3 py-2.5 shrink-0">
        <div className="inline-flex rounded-[8px] bg-[#0f0f11] p-1 gap-1">
          <button
            onClick={() => setRightTab('log')}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
              rightTab === 'log' ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
            }`}
          >
            <Dices className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Nhật ký RNG</span>
          </button>
          <button
            onClick={() => setRightTab('chat')}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
              rightTab === 'chat' ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Chat</span>
            <span className="inline-flex items-center gap-1 font-mono-num text-[10px] text-[#3ea875]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#3ea875]" />
              {Math.max(1, onlinePlayers.length)}
            </span>
          </button>
        </div>

        {rightTab === 'log' && (
          <button
            onClick={() => setLogs([])}
            className="text-[11px] font-medium text-[#7c776e] hover:text-[#f4f2ee] cursor-pointer"
          >
            Xóa
          </button>
        )}
      </div>

      {rightTab === 'log' ? (
        <>
          <div className="grid grid-cols-4 border-b border-[rgba(244,242,238,0.08)] px-3 py-2 text-center font-mono-num tabular-nums text-[11px] shrink-0">
            <div>
              <div className="text-[#7c776e]">Lần tung</div>
              <div className="font-medium text-[#f4f2ee]">{sessionStats.rolls}</div>
            </div>
            <div>
              <div className="text-[#7c776e]">Bạo kích</div>
              <div className="font-medium text-[#d4a853]">{sessionStats.crits}</div>
            </div>
            <div>
              <div className="text-[#7c776e]">Né đòn</div>
              <div className="font-medium text-[#b5b0a6]">{sessionStats.dodges}</div>
            </div>
            <div>
              <div className="text-[#7c776e]">Hạ gục</div>
              <div className="font-medium text-[#3ea875]">{sessionStats.kills}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1 border-b border-[rgba(244,242,238,0.08)] px-3 py-2 shrink-0">
            {[
              { id: 'all' as LogFilter, label: 'Tất cả' },
              { id: 'combat' as LogFilter, label: 'Chiến đấu' },
              { id: 'rng' as LogFilter, label: 'Xúc xắc' },
              { id: 'survival' as LogFilter, label: 'Sinh tồn' },
              { id: 'loot' as LogFilter, label: 'Nhặt đồ' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setLogFilter(f.id)}
                className={`rounded-[6px] px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  logFilter === f.id ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[280px]">
            {filteredLogs.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[rgba(244,242,238,0.1)] p-4 text-center text-xs text-[#7c776e]">
                Chưa có bản ghi nào
              </div>
            ) : (
              filteredLogs.map((entry) => {
                const dotColor =
                  entry.tone === 'crit'
                    ? '#d4a853'
                    : entry.tone === 'danger'
                      ? '#dc4c4c'
                      : entry.tone === 'good'
                        ? '#3ea875'
                        : entry.tone === 'warn'
                          ? '#d97736'
                          : '#7c776e';
                return (
                  <div
                    key={entry.id}
                    className="rounded-[8px] border border-[rgba(244,242,238,0.07)] bg-[#121214] p-2.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} />
                        <span className="font-medium text-[#f4f2ee] leading-snug">{entry.title}</span>
                      </div>
                      <span className="font-mono-num tabular-nums text-[11px] text-[#7c776e] shrink-0">
                        {entry.gameClock}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#b5b0a6] leading-relaxed">{entry.summary}</p>
                    {entry.rolls.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-[rgba(244,242,238,0.05)] font-mono-num tabular-nums text-[11px]">
                        {entry.rolls.map((r, i) => (
                          <div key={i} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                            <span className="text-[#7c776e] leading-snug">{r.label}</span>
                            <span
                              className={
                                r.success === true
                                  ? 'text-[#3ea875]'
                                  : r.success === false
                                    ? 'text-[#dc4c4c]'
                                    : 'text-[#d4a853]'
                              }
                            >
                              {r.rolled} · {r.formula}
                              {r.detail ? ` (${r.detail})` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs min-h-0">
            {worldChat.length === 0 ? (
              <div className="text-[#7c776e] text-xs p-2">Chưa có tin nhắn thế giới nào</div>
            ) : (
              worldChat.map((m) => (
                <div key={m.id} className="rounded-[8px] bg-[#121214] px-2.5 py-2 leading-snug">
                  <span className="font-medium text-[#d4a853]">{m.sender}: </span>
                  <span className="text-[#f4f2ee]">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={sendChat} className="flex gap-2 border-t border-[rgba(244,242,238,0.08)] p-3 shrink-0">
            <input
              id="world-chat-input"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn kênh thế giới"
              className="lg-input flex-1 rounded-[8px] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="rounded-[8px] bg-[#f4f2ee] px-3 py-2 text-[#0f0f11] cursor-pointer hover:bg-[#e5e2dc]"
            >
              <Send className="h-4 w-4 stroke-[1.5]" />
            </button>
          </form>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] w-full bg-[#0f0f11] text-[#f4f2ee] flex flex-col lg:overflow-hidden">
      {/* Quiet Single-Row Top Header on Desktop, Labeled 2-Row on Mobile */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-[rgba(244,242,238,0.08)] bg-[#141417]/95 backdrop-blur px-4 py-2.5">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#f4f2ee]">{char.name}</span>
              <span className="rounded-[4px] bg-[#1e1e22] px-1.5 py-0.5 font-mono-num tabular-nums text-[11px] text-[#d4a853]">
                Lv.{char.level}/{MAX_LEVEL}
              </span>
              {activeTitle && (
                <span className="hidden sm:inline text-xs text-[#b5b0a6]">{activeTitle.name}</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num tabular-nums text-xs text-[#b5b0a6]">
              <span>{dateText}</span>
              <span className="text-[#f4f2ee]">{clockInfo.display24}</span>
              <span className="inline-flex items-center gap-1">
                <WeatherIcon weather={char.farm?.weather} isNight={isNight} />
                {weatherLabel}
              </span>
              <span className="text-[#d4a853]">{Math.round(char.gold).toLocaleString()} LT</span>
              <span className="hidden xl:inline text-[#7c776e]">{getRealmName(char.level)} · {raceDef?.shortName ?? char.raceId}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => store.setActiveModal('inventory')} className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2.5 py-1.5 text-xs font-medium text-[#f4f2ee] hover:border-[#d4a853]/50 cursor-pointer">
              <Backpack className="h-3.5 w-3.5 stroke-[1.5] text-[#b5b0a6]" />
              <span>Túi</span>
              <span className="hidden sm:inline sys-keycap">I</span>
            </button>
            <button onClick={() => store.setActiveModal('system')} className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2.5 py-1.5 text-xs font-medium text-[#f4f2ee] hover:border-[#d4a853]/50 cursor-pointer">
              <Sparkles className="h-3.5 w-3.5 stroke-[1.5] text-[#b5b0a6]" />
              <span>Hệ thống</span>
              <span className="hidden sm:inline sys-keycap">H</span>
            </button>
            <button onClick={() => store.setActiveModal('rift')} className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2.5 py-1.5 text-xs font-medium text-[#f4f2ee] hover:border-[#d4a853]/50 cursor-pointer">
              <MapIcon className="h-3.5 w-3.5 stroke-[1.5] text-[#b5b0a6]" />
              <span>Bản đồ</span>
              <span className="hidden sm:inline sys-keycap">B</span>
            </button>
            <button onClick={() => store.setActiveModal('pets')} className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2.5 py-1.5 text-xs font-medium text-[#f4f2ee] hover:border-[#d4a853]/50 cursor-pointer">
              <PawPrint className="h-3.5 w-3.5 stroke-[1.5] text-[#b5b0a6]" />
              <span>Thú</span>
              <span className="hidden sm:inline sys-keycap">P</span>
            </button>
            {/* Compact toggle for Right Panel on lg (1024-1279px) screens */}
            <button
              onClick={() => setDrawerOpenLg((v) => !v)}
              className="hidden lg:inline-flex xl:hidden items-center gap-1.5 rounded-[8px] border border-[#d4a853]/40 bg-[#201d17] px-2.5 py-1.5 text-xs font-medium text-[#d4a853] cursor-pointer"
            >
              <Dices className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Log & Chat</span>
            </button>
            <button onClick={() => store.setActiveModal('leaderboard')} title="Bảng xếp hạng" className="inline-flex items-center gap-1 rounded-[8px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2 py-1.5 text-xs font-medium text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer">
              <Trophy className="h-3.5 w-3.5 stroke-[1.5]" />
              <span className="sm:hidden">BXH</span>
            </button>
            <button onClick={() => store.toggleHotkeysModal()} title="Phím tắt [F1]" className="hidden md:inline-flex items-center rounded-[8px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] p-1.5 text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer">
              <Keyboard className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
            <button onClick={() => store.toggleMute()} title={muted ? 'Bật âm' : 'Tắt âm'} className="inline-flex items-center gap-1 rounded-[8px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2 py-1.5 text-xs font-medium text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer">
              {muted ? <VolumeX className="h-3.5 w-3.5 stroke-[1.5]" /> : <Volume2 className="h-3.5 w-3.5 stroke-[1.5] text-[#3ea875]" />}
              <span className="sm:hidden">Âm</span>
            </button>
            {authUser?.role === 'admin' && (
              <button onClick={() => store.setActiveModal('admin')} title="Admin [F9]" className="inline-flex items-center rounded-[8px] border border-[#dc4c4c]/40 bg-[#dc4c4c]/10 p-1.5 text-[#dc4c4c] cursor-pointer">
                <Wrench className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
            )}
            <button onClick={() => store.logoutCharacter()} title="Đổi nhân vật" className="inline-flex items-center gap-1 rounded-[8px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2 py-1.5 text-xs font-medium text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer">
              <LogOut className="h-3.5 w-3.5 stroke-[1.5]" />
              <span className="sm:hidden">Thoát</span>
            </button>
          </div>
        </div>
      </header>

      {/* Quiet Event / PvP Banners */}
      {((globalBanner && globalBanner.expiresAt > Date.now()) || pvpResultBanner || (worldEvent && !worldEvent.claimedByName)) && (
        <div className="shrink-0 border-b border-[rgba(244,242,238,0.06)] bg-[#141417] px-4 py-1.5">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs">
            {globalBanner && globalBanner.expiresAt > Date.now() ? (
              <div className="flex flex-1 items-center justify-between gap-2 text-[#d4a853]">
                <span>{globalBanner.title}: {globalBanner.message}</span>
                <button onClick={() => store.clearGlobalBanner()} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
              </div>
            ) : pvpResultBanner ? (
              <div className={`flex flex-1 items-center justify-between gap-2 ${pvpResultBanner.won ? 'text-[#3ea875]' : 'text-[#dc4c4c]'}`}>
                <span>{pvpResultBanner.won ? 'Thắng luận võ' : 'Thua luận võ'}: {pvpResultBanner.text}</span>
                <button onClick={() => store.clearPvpResultBanner()} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
              </div>
            ) : worldEvent ? (
              <div className="text-[#b5b0a6]">
                Sự kiện toàn server: <span className="text-[#f4f2ee]">{worldEvent.title}</span> tại {ZONES[worldEvent.zone]?.name ?? worldEvent.zone}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Main Independent-Scroll Workspace */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 lg:overflow-hidden px-4 pt-4 pb-20 lg:pb-4">
        {/* Desktop xl+ (1280px+): 3 independent scrollable panes */}
        <div className="hidden xl:grid xl:grid-cols-[276px_minmax(0,1fr)_336px] gap-4 h-full">
          <div className="h-full overflow-y-auto pr-1">{leftPanel}</div>
          <div className="h-full overflow-y-auto pr-1">{centerPanel}</div>
          <div className="h-full overflow-hidden">{rightPanel}</div>
        </div>

        {/* Desktop lg (1024px-1279px): 2 generous panes + toggleable Log/Chat drawer */}
        <div className="hidden lg:grid xl:hidden lg:grid-cols-[268px_minmax(0,1fr)] gap-4 h-full relative">
          <div className="h-full overflow-y-auto pr-1">{leftPanel}</div>
          <div className="h-full overflow-y-auto pr-1">{centerPanel}</div>
          {drawerOpenLg && (
            <div className="absolute inset-y-0 right-0 z-20 w-[340px] shadow-2xl">
              <div className="relative h-full">
                <button
                  onClick={() => setDrawerOpenLg(false)}
                  aria-label="Đóng bảng nhật ký"
                  className="absolute right-2.5 top-2.5 z-10 rounded-[6px] p-1 text-[#7c776e] hover:text-[#f4f2ee] cursor-pointer"
                >
                  <X className="h-4 w-4 stroke-[1.5]" />
                </button>
                {rightPanel}
              </div>
            </div>
          )}
        </div>

        {/* Mobile / Tablet (< 1024px): clean single tabbed pane */}
        <div className="lg:hidden">
          {mobileTab === 'stats' && leftPanel}
          {mobileTab === 'control' && centerPanel}
          {mobileTab === 'log' && (
            <div className="h-[calc(100dvh-230px)] min-h-[360px] flex flex-col">
              {rightPanel}
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex border-t border-[rgba(244,242,238,0.1)] bg-[#141417]/95 backdrop-blur lg:hidden">
        {[
          { id: 'stats' as MobileTab, label: 'Chỉ số', icon: <HeartPulse className="h-4 w-4 stroke-[1.5]" /> },
          { id: 'control' as MobileTab, label: 'Điều khiển', icon: <Swords className="h-4 w-4 stroke-[1.5]" /> },
          { id: 'log' as MobileTab, label: 'Log & Chat', icon: <Dices className="h-4 w-4 stroke-[1.5]" /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setMobileTab(t.id)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-3 text-xs font-medium cursor-pointer ${
              mobileTab === t.id ? 'text-[#d4a853] bg-[#1c1b18]' : 'text-[#7c776e]'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {/* Bottom-Right Dismissible Toast Stack (Never Covers Log Header!) */}
      <div className="fixed bottom-16 right-4 lg:bottom-4 z-40 flex flex-col gap-2 max-w-xs w-[calc(100vw-2rem)] sm:w-80 pointer-events-none">
        {toasts.slice(0, 3).map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start justify-between gap-2 rounded-[10px] border border-[rgba(244,242,238,0.14)] bg-[#1b1b1f]/95 px-3 py-2 text-xs shadow-lg"
          >
            <div className="min-w-0">
              <div className="font-medium text-[#f4f2ee]">{t.title}</div>
              <div className="text-[11px] text-[#b5b0a6] leading-snug">{t.body}</div>
            </div>
            <button
              onClick={() => store.dismissToast(t.id)}
              aria-label="Đóng thông báo"
              className="text-[#7c776e] hover:text-[#f4f2ee] shrink-0 cursor-pointer"
            >
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
