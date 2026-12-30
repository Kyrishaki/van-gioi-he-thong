import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Anchor,
  Backpack,
  Compass,
  Crown,
  Dices,
  Eye,
  Flame,
  HeartPulse,
  Keyboard,
  LogOut,
  Map as MapIcon,
  Moon,
  PawPrint,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  X,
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
import { sfx } from '../audio/sfx';
import { useGameStore } from '../store/useGameStore';
import { RankBadge } from './RankBadge';
import { hideSystemTooltip, showSystemTooltip } from './SystemTooltip';

type LocationTab = 'town' | 'water' | 'wild';
type LogFilter = 'all' | NumericCombatLogEntry['category'];
type MobileTab = 'control' | 'stats' | 'log';

const WEATHER_LABELS: Record<string, string> = {
  sunny: '☀️ Nắng ráo',
  rain: '🌧️ Mưa rào',
  spirit_fog: '🌫️ Linh vụ',
  storm: '⛈️ Giông bão',
  snow: '❄️ Tuyết rơi',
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
  if (ratio >= 0.85) return { label: 'Nguyên vẹn', color: '#4cc38a' };
  if (ratio >= 0.5) return { label: 'Bị thương nhẹ', color: '#d4a853' };
  if (ratio >= 0.25) return { label: 'Trọng thương', color: '#f97316' };
  return { label: 'Hấp hối', color: '#e5484d' };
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

export const NumericDashboard: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const activeModal = useGameStore((s) => s.activeModal);
  const activeDungeon = useGameStore((s) => s.activeDungeon);
  const activePvp = useGameStore((s) => s.activePvp);
  const onlinePlayers = useGameStore((s) => s.onlinePlayers);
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
  const weatherLabel = WEATHER_LABELS[char?.farm?.weather ?? 'sunny'] ?? '☀️ Quang đãng';
  const carryInfo = useMemo(() => (char ? computeCarryWeight(char) : { weight: 0, maxWeight: 24, overloaded: false, ratio: 0 }), [char]);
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
    const targetTemp = locationTab === 'wild' && isNightTime(nextMin) ? 35.4 + seasonMeta.tempBias : 36.8 + (campfireWarmRef.current ? 0.5 : 0);
    const newTemp = Number((surv.bodyTemp + (targetTemp - surv.bodyTemp) * 0.15).toFixed(1));
    s.updateCharacter((prev) => {
      const pSurv = ensureCalendarSurvival(prev.survival);
      const bandaged = (pSurv.bandagedUntil ?? 0) > Date.now();
      const bleedDmg = !bandaged && pSurv.bleedSeverity > 0 ? Math.max(0, Math.round(pSurv.bleedSeverity * 0.04 * (mins / 5))) : 0;
      const nextHp =
        !isTutorialFinished(prev.tutorial) && prev.hp <= Math.round((s.derived?.maxHp ?? 100) * 0.75)
          ? prev.hp
          : Math.max(1, prev.hp - bleedDmg);
      return {
        ...prev,
        hp: nextHp,
        survival: {
          ...pSurv,
          worldMinutes: nextMin,
          hunger: Math.max(0, Number((pSurv.hunger - hunLoss).toFixed(1))),
          thirst: Math.max(0, Number((pSurv.thirst - thiLoss).toFixed(1))),
          bodyTemp: newTemp,
          fatigue: Math.min(100, Number((pSurv.fatigue + mins * 0.09).toFixed(1))),
        },
      };
    });
  }, [locationTab, seasonMeta.tempBias, seasonMeta.thirstMult]);

  // Welcome log entry on mount
  useEffect(() => {
    if (!char) return;
    setLogs([
      {
        id: makeLogId(),
        ts: Date.now(),
        gameClock: clockInfo.display24,
        category: 'system',
        title: 'Hệ Thống Số Hóa Đã Kích Hoạt',
        summary: `Chào mừng ${char.name} bước vào Vạn Giới dạng bảng thông số & xúc xắc RNG. Mọi hành động đều do bạn chỉ định và kiểm định bằng con số minh bạch.`,
        rolls: [
          {
            label: 'Khởi tạo',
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

  // Sync nearbyInteraction when locationTab or selectedStation changes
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
        locationLabel: 'Thành Trì (Không có nước)',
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
        locationLabel: 'Vùng Dã Ngoại',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char?.id, locationTab, selectedStationId, waterSpotKind]);

  // Passive Stardew clock & stamina recovery ticker
  useEffect(() => {
    if (!char || activeModal) return;
    const timer = window.setInterval(() => {
      advanceClockMinutes(1);
      setStamina((prev) => Math.min(100, Number((prev + (locationTab === 'town' ? 2.5 : 0.8)).toFixed(1))));
    }, 3500);
    return () => clearInterval(timer);
  }, [char?.id, activeModal, advanceClockMinutes, locationTab]);

  // Sync Dungeon encounters automatically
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
      title: `Dungeon ${activeDungeon.rank} — Đợt ${activeDungeon.wave}/${activeDungeon.totalWaves}`,
      summary: `${isBossWave ? 'Boss canh giữ xuất hiện!' : `Xuất hiện ${scaled.length} yêu thú Dungeon.`} (${activeDungeon.modifierName})`,
      rolls: [],
      tone: isBossWave ? 'danger' : 'warn',
    });
  }, [activeDungeon, char?.currentZone, char?.level, appendLog]);

  // Sync PvP opponent automatically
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
      title: `⚔️ Khai Chiến Luận Võ: ${activePvp.opponentName}`,
      summary: `Đấu thủ Lv.${activePvp.opponentLevel} (Lực chiến ${activePvp.opponentPowerScore.toLocaleString()}). Chọn lệnh tấn công để bắt đầu!`,
      rolls: [],
      tone: 'warn',
    });
  }, [activePvp, appendLog]);

  // Manual action progress loop (50ms ticks, zero canvas)
  const cancelManualJob = useCallback(
    (reason?: string) => {
      if (!manualJobRef.current) return;
      manualJobRef.current = null;
      setManualJob(null);
      setManualView(null);
      if (reason) {
        appendLog({ category: 'survival', title: 'Hủy thao tác', summary: reason, rolls: [], tone: 'warn' });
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

      if (job.kind === 'loot_drop' && job.lootUid) {
        const lootEntry = groundLoot.find((l) => l.uid === job.lootUid);
        if (lootEntry) {
          if (lootEntry.kind === 'gold' && lootEntry.goldAmount) {
            s.grantGold(lootEntry.goldAmount, 'Nhặt chiến lợi phẩm');
            appendLog({
              category: 'loot',
              title: 'Đã nhặt Linh Thạch',
              summary: `Thu hồi +${lootEntry.goldAmount} Linh Thạch từ mặt đất.`,
              rolls: [],
              tone: 'good',
            });
          } else if (lootEntry.item) {
            s.addItemToInventory(lootEntry.item);
            appendLog({
              category: 'loot',
              title: 'Đã nhặt vật phẩm',
              summary: `Cất [${lootEntry.item.name}] vào hành trang.`,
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
          title: 'Hoàn tất sinh tồn thủ công',
          summary: `${meta.label.replace('...', '')} thành công!`,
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
            title: '🔥 Lửa Trại Đã Bùng Cháy!',
            summary: 'Lửa trại duy trì trong 180 giây — sưởi ấm, cho phép Đun nước và Nướng thịt.',
            rolls: [{ label: 'Đánh lửa', formula: '1d100 ≤ 100%', rolled: rollInt(1, 100), success: true }],
            tone: 'good',
          });
        } else {
          s.pushToast('Thiếu Bó Củi Khô', 'Bấm [Kiếm củi] trước khi nhóm lửa.', 'warn');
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
            title: '♨️ Đã đun sôi nước sạch',
            summary: 'Biến 1 Nước Suối Chưa Đun → 1 Nước Sạch An Toàn.',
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
            title: '🍖 Đã nướng chín thịt thú',
            summary: 'Biến 1 Thịt Yêu Thú → 1 Thịt Nướng Nóng Hổi (+48 No, +60 HP, +18 Thể lực).',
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
          title: '🫗 Đã múc nước suối',
          summary: 'Nhận 1 bình Nước Suối Chưa Đun. Nhớ đun sôi cạnh lửa trại trước khi uống!',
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
          title: '🪓 Đã kiếm củi khô',
          summary: `Nhặt được ${qty} Bó Củi Khô & Đá Lửa.`,
          rolls: [{ label: 'Số lượng củi', formula: '1d100 (≤30% được x2)', rolled, target: 30, success: qty === 2 }],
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
          title: '🪑 Ngồi nghỉ hồi phục',
          summary: '+38 Thể lực, -16 mệt mỏi, hồi nhẹ HP & MP.',
          rolls: [],
          tone: 'good',
        });
      }
    },
    [groundLoot, appendLog, commandCount, locationTab, selectedStationId]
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
        s.pushToast('Đang bận thao tác', 'Chờ hoàn tất hoặc nhấn [Esc] để hủy.', 'warn');
        return;
      }

      const meta = MANUAL_ACTION_META[kind];
      let itemUid: string | undefined;

      if (kind === 'eat') {
        const it = findFoodItem(c.inventory);
        if (!it) return s.pushToast('Hết lương thực', 'Mua thêm tại Thương Hội hoặc nướng thịt trên lửa trại.', 'warn');
        itemUid = it.uid;
      } else if (kind === 'drink') {
        const it = findCleanWaterItem(c.inventory);
        if (!it) return s.pushToast('Hết nước sạch', 'Múc nước suối rồi đun sôi cạnh lửa trại.', 'warn');
        itemUid = it.uid;
      } else if (kind === 'drink_raw') {
        const it = findRawWaterItem(c.inventory);
        if (!it) return s.pushToast('Không có nước suối', 'Sang tab [Bờ Hồ / Biển] để múc nước.', 'warn');
        itemUid = it.uid;
      } else if (kind === 'heal_potion') {
        const it = findHpPotion(c.inventory);
        if (!it) return s.pushToast('Hết đan hồi huyết', 'Chế tạo tại Lò Rèn & Đan Đỉnh hoặc mua tại Thương Hội.', 'warn');
        itemUid = it.uid;
      } else if (kind === 'bandage') {
        const it = c.inventory.find((i) => i.templateId === 'bandage_cloth' || i.effect?.reduceBleed);
        if (!it) return s.pushToast('Hết Vải Băng', 'Mua thêm tại Thương Hội hoặc bấm [Tiếp tế] nếu đang học tân thủ.', 'warn');
        itemUid = it.uid;
      } else if (kind === 'disinfect') {
        const it = c.inventory.find((i) => i.templateId === 'alcohol_antiseptic' || i.effect?.cureInfection);
        if (!it) return s.pushToast('Hết Rượu Sát Trùng', 'Cần Rượu Thuốc Sát Trùng để trị nhiễm trùng.', 'warn');
        itemUid = it.uid;
      } else if (kind === 'splint') {
        const it = c.inventory.find((i) => i.templateId === 'splint_wood' || i.effect?.cureFracture);
        if (!it) return s.pushToast('Hết Nẹp Gỗ', 'Cần Nẹp Gỗ Cố Định để chữa chấn thương xương.', 'warn');
        itemUid = it.uid;
      } else if (kind === 'light_campfire') {
        const wood = c.inventory.find((i) => i.templateId === 'firewood_bundle');
        if (!wood) return s.pushToast('Thiếu Bó Củi Khô', 'Bấm nút [Kiếm củi] trước.', 'warn');
      } else if (kind === 'boil_water') {
        if (!campfireWarmRef.current) return s.pushToast('Cần Lửa Trại', 'Bấm [Nhóm lửa] hoặc sang trạm [Quán Trọ] để đun nước.', 'warn');
        if (!findRawWaterItem(c.inventory)) return s.pushToast('Không có nước lã', 'Bấm [Múc nước] tại Bờ Hồ / Biển trước.', 'warn');
      } else if (kind === 'cook_meat') {
        if (!campfireWarmRef.current) return s.pushToast('Cần Lửa Trại', 'Bấm [Nhóm lửa] hoặc sang trạm [Quán Trọ] để nướng thịt.', 'warn');
        if (!c.inventory.find((i) => i.templateId === 'mat_yeu_thu_nhuc'))
          return s.pushToast('Thiếu Thịt Yêu Thú', 'Hạ quái hoặc dò tìm Dã Ngoại để kiếm thịt sống.', 'warn');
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

  // Quick slot 1-4 helper
  const handleQuickSlot = useCallback(
    (slot: 1 | 2 | 3 | 4) => {
      if (slot === 1) startManualAction('eat');
      if (slot === 2) startManualAction('drink');
      if (slot === 3) {
        if (!findFoodItem(useGameStore.getState().character?.inventory ?? [])) startManualAction('drink');
        else startManualAction('eat');
      }
      if (slot === 4) startManualAction('bandage');
    },
    [startManualAction]
  );

  // Encounter triggers
  const handleExploreWild = () => {
    if (!char || !derived) return;
    if (selectedDepth.requiresTutorialDone && !tutorialUnlocked) {
      store.pushToast('Bị Phong Ấn', 'Hãy hoàn thành đủ 8 bước Hướng Dẫn Tân Thủ để vào khu sâu hơn!', 'warn');
      return;
    }
    if (enemies.some((e) => e.hp > 0)) {
      store.pushToast('Đang giao tranh', 'Hãy kết thúc trận đấu hiện tại hoặc Rút lui trước.', 'warn');
      return;
    }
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
      appendLog({
        category: 'explore',
        title: `🧭 ${ev.title}`,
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
      sfx.playSystemDing?.();
      appendLog({
        category: 'combat',
        title: `⚠️ Chạm Trán Tại ${selectedDepth.label} (${selectedDepth.meters}m)`,
        summary: `Phát hiện ${res.enemies.length} mục tiêu! Chọn mục tiêu và ra lệnh chỉ định.`,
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
    appendLog({
      category: 'combat',
      title: '🎯 Bắt Đầu Tập Chiến',
      summary: 'Mộc Nhân & Sói Non xuất hiện. Tung 3 lệnh chiến đấu rồi bấm [Ngồi nghỉ] để xong bước 6 tân thủ!',
      rolls: [],
      tone: 'neutral',
    });
  };

  const handleChallengeZoneBoss = () => {
    if (!char || enemies.some((e) => e.hp > 0)) return;
    if (!tutorialUnlocked) {
      store.pushToast('Bị Phong Ấn', 'Hoàn thành đủ 8 bước hướng dẫn tân thủ trước khi khiêu chiến Boss vùng.', 'warn');
      return;
    }
    const boss = spawnZoneBossEncounter(char.currentZone, char.level);
    setEnemies([boss]);
    setSelectedEnemyUid(boss.uid);
    setTurnNumber(1);
    setDefendBuff(false);
    setShieldHp(0);
    appendLog({
      category: 'combat',
      title: `👑 Khiêu Chiến Boss Vùng: ${ZONES[char.currentZone]?.name}`,
      summary: 'Một luồng sát khí kinh người áp xuống. Dùng [Thẩm Định] để soi chỉ số hoặc tung chiêu phòng thủ!',
      rolls: [],
      tone: 'danger',
    });
  };

  const handleHitWorldBoss = async () => {
    if (!char || !derived || !worldBoss || worldBoss.hp <= 0) return;
    const r = rollD100();
    const isCrit = r <= Math.round(derived.critRate * 100);
    const dmg = Math.max(
      12,
      Math.round(rollInt(Math.round(derived.physAtk * 0.9), Math.round(derived.physAtk * 1.25)) * (isCrit ? derived.critMult : 1))
    );
    try {
      const res = await api.hitWorldBoss(char.id, dmg);
      store.setWorldBoss(res.boss);
      appendLog({
        category: 'combat',
        title: `🐉 Công Kích World Boss: ${worldBoss.name}`,
        summary: `Gây ${dmg.toLocaleString()} sát thương${isCrit ? ' (BẠO KÍCH!)' : ''}. ${res.rewardText || ''}`,
        rolls: [{ label: 'Bạo kích', formula: `1d100 ≤ ${Math.round(derived.critRate * 100)}%`, rolled: r, success: isCrit }],
        tone: isCrit ? 'crit' : 'good',
      });
    } catch {
      store.pushToast('Lỗi kết nối', 'Không thể tấn công World Boss lúc này.', 'warn');
    }
  };

  // Reward defeated enemies & handle combat completion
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
          s.pushToast('✨ Thăng Cấp!', `Đạt Lv.${expRes.level} (+${expRes.gainedLevels * 5} Điểm thuộc tính)!`, 'system');
        }
      }

      if (newLoot.length > 0) {
        setGroundLoot((prev) => [...newLoot, ...prev].slice(0, 24));
        appendLog({
          category: 'loot',
          title: `Chiến lợi phẩm rơi dưới đất (+${newLoot.length} món)`,
          summary: `Nhận +${totalExp} EXP. Hãy bấm [Nhặt] thủ công trên khay đồ rơi!`,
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
          s.endPvpSession(true, `Thắng ${s.activePvp.opponentName} bằng lệnh chỉ định! (+${wonReward} LT, +22 Elo)`, c.gold + wonReward, c.pvpRating + 22);
        } else if (s.activeDungeon && !s.activeDungeon.cleared) {
          if (s.activeDungeon.wave < s.activeDungeon.totalWaves) {
            s.advanceDungeonWave();
          } else {
            s.claimDungeonBossChest();
            appendLog({
              category: 'loot',
              title: '🏆 Chinh Phục Dungeon Thành Công!',
              summary: 'Đã nhận rương Boss Dungeon!',
              rolls: [],
              tone: 'crit',
            });
          }
        }
      }
    },
    [selectedDepth.rewardMult, appendLog]
  );

  // Player Command Execution
  const executeCommand = useCallback(
    (command: PlayerCommandKind, skillSlotIdx?: 0 | 1 | 2 | 3) => {
      if (!char || !derived || combatBusy) return;
      const alive = enemies.filter((e) => e.hp > 0);
      if (alive.length === 0) return;

      cancelManualJob('Bị gián đoạn do ra lệnh chiến đấu!');

      const skillId = skillSlotIdx !== undefined ? char.equippedSkills[skillSlotIdx] : null;
      const skillDef = skillId ? SKILL_MAP[skillId] ?? null : null;

      if (command === 'skill') {
        if (skillSlotIdx === undefined || !skillDef) return;
        if (skillTurnCds[skillSlotIdx] > 0) {
          return store.pushToast('Chiêu đang hồi', `Cần chờ ${skillTurnCds[skillSlotIdx]} lượt nữa.`, 'warn');
        }
        const prev = computePlayerAttackPreview(char, derived, alive[0], skillDef);
        if (char.mp < prev.mpCost) {
          return store.pushToast('Không đủ MP', `Cần ${prev.mpCost} MP (hiện có ${Math.floor(char.mp)}).`, 'warn');
        }
        if (stamina < prev.staminaCost) {
          return store.pushToast('Kiệt sức', 'Không đủ Thể lực! Hãy bấm [Phòng Thủ] hoặc [Ngồi nghỉ].', 'warn');
        }
      } else if (command === 'basic_attack' && stamina < 8) {
        return store.pushToast('Kiệt sức', 'Cần tối thiểu 8 Thể lực để Đánh Thường. Bấm [Phòng Thủ] để lấy sức!', 'warn');
      } else if (command === 'system_skill' && systemTurnCd > 0) {
        return store.pushToast('Tuyệt kỹ đang hồi', `Chờ ${systemTurnCd} lượt nữa.`, 'warn');
      } else if (command === 'appraise' && !caps?.appraisal.unlocked && !adminGodMode) {
        return store.pushToast('Chưa mở Thẩm Định', 'Cần sở hữu Bí Kíp Thẩm Định hoặc thiên phú tương ứng.', 'warn');
      } else if (command === 'capture' && !caps?.pets.unlocked && !adminGodMode) {
        return store.pushToast('Chưa mở Ngự Thú', 'Cần thiên phú/kỹ năng Ngự Thú để thu phục.', 'warn');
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

      appendLog({
        category: command === 'appraise' ? 'rng' : 'combat',
        title: `Lượt ${turnNumber} — ${res.logSummary.slice(0, 48)}`,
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
          store.endPvpSession(false, 'Bạn đã rút lui khỏi Đài Luận Võ.', char.gold, Math.max(800, char.pvpRating - 10));
        }
        return;
      }

      let curEnemies = res.enemies;
      const aliveAfterPlayer = curEnemies.filter((e) => e.hp > 0);
      if (res.defeatedEnemies.length > 0) {
        processDefeatedEnemies(res.defeatedEnemies, aliveAfterPlayer);
      }

      // Free action for appraise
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

      // Enemy & Pet counter-turn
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

      if (eTurn.dodges > 0) {
        setSessionStats((p) => ({ ...p, dodges: p.dodges + eTurn.dodges }));
      }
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
            store.endPvpSession(false, `Bạn đã thua ${store.activePvp.opponentName}!`, char.gold, Math.max(800, char.pvpRating - 14));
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
          summary: eTurn.summaryLines.join(' • '),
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

  // Keyboard shortcuts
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
          cancelManualJob('Đã hủy bằng phím [Esc]');
          return;
        }
        if (activeModal) {
          store.setActiveModal(null);
        }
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
      else if (k === 'k') store.setActiveModal('system');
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
  }, [activeModal, authUser?.role, cancelManualJob, executeCommand, handleQuickSlot, store]);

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
  const fleeChancePreview = Math.max(
    20,
    Math.min(92, Math.round(52 + (char.baseStats?.agi ?? 10) * 0.65 + (stamina < 20 ? -18 : 0) + (carryInfo.overloaded ? -20 : 0)))
  );

  const openStationModal = (station: TownStationDef) => {
    store.completeTutorialStep('tut_npc_loot');
    if (station.id === 'npc_inn') {
      startManualAction('rest_sit', { labelOverride: 'Đang nghỉ ngơi tại Quán Trọ...' });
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

  const statRow = (label: string, value: string, color = '#f5f2eb') => (
    <div className="flex items-center justify-between rounded-lg border border-[rgba(239,233,222,0.06)] bg-[#161412] px-2.5 py-1.5 text-[11px]">
      <span className="text-[#aba294]">{label}</span>
      <span className="font-mono-num font-bold" style={{ color }}>
        {value}
      </span>
    </div>
  );

  const renderBar = (label: string, cur: number, max: number, color: string, unit = '') => (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-[#d6cfc3]">{label}</span>
        <span className="font-mono-num font-bold text-[#f5f2eb]">
          {Math.round(cur).toLocaleString()} / {Math.round(max).toLocaleString()}
          {unit}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-[#12100e] border border-[rgba(239,233,222,0.08)]">
        <div
          className="h-full rounded-full transition-all duration-200"
          style={{ width: `${pct(cur, max)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );

  const leftPanelContent = (
    <div className="space-y-3">
      {/* Core Vitals */}
      <div className="rounded-xl border border-[rgba(239,233,222,0.1)] bg-[#1b1815] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-[#d4a853] flex items-center gap-1.5">
            <HeartPulse className="h-3.5 w-3.5" /> Sinh Lực & Sinh Tồn
          </h2>
          <span className="font-mono-num text-[11px] text-[#aba294]">
            Lực chiến <b className="text-[#d4a853]">{derived.powerScore.toLocaleString()}</b>
          </span>
        </div>

        {renderBar('HP (Sinh lực)', char.hp, derived.maxHp, '#e5484d')}
        {renderBar('MP (Linh lực)', char.mp, derived.maxMp, '#5b9bd5')}
        {renderBar('Thể lực (Stamina)', stamina, 100, '#4cc38a')}
        {renderBar(`EXP (Lv.${char.level})`, char.exp, expNeeded, '#d4a853')}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {renderBar('Độ no', survival.hunger, 100, '#f59e0b', '%')}
          {renderBar('Độ khát', survival.thirst, 100, '#38bdf8', '%')}
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          {statRow('Thân nhiệt', `${survival.bodyTemp.toFixed(1)}°C`, survival.bodyTemp < 35.8 ? '#7dd3fc' : '#f5f2eb')}
          {statRow(
            'Tải trọng',
            `${carryInfo.weight.toFixed(1)}/${carryInfo.maxWeight} kg`,
            carryInfo.overloaded ? '#e5484d' : '#4cc38a'
          )}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {statRow('Máu chảy', `${Math.round(survival.bleedSeverity)}`, survival.bleedSeverity > 0 ? '#e5484d' : '#4cc38a')}
          {statRow('Nhiễm trùng', `${Math.round(survival.infectionLevel)}`, survival.infectionLevel > 0 ? '#f97316' : '#4cc38a')}
          {statRow('Đau / Mệt', `${Math.round(survival.pain)}/${Math.round(survival.fatigue)}`, survival.pain > 30 ? '#fbbf24' : '#d6cfc3')}
        </div>

        {/* Moodles */}
        {moodles.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[rgba(239,233,222,0.07)]">
            {moodles.map((m) => {
              const mColor = m.severity === 'danger' ? '#e5484d' : m.severity === 'warn' ? '#f59e0b' : '#5b9bd5';
              const mBadge = m.severity === 'danger' ? 'NGUY KỊCH' : m.severity === 'warn' ? 'CẢNH BÁO' : 'LƯU Ý';
              return (
                <span
                  key={m.id}
                  onMouseEnter={(e) =>
                    showSystemTooltip(
                      {
                        title: m.label,
                        badge: mBadge,
                        badgeColor: mColor,
                        accentColor: mColor,
                        description: `${m.penaltyText} — ${m.cureHint}`,
                      },
                      e.clientX,
                      e.clientY,
                      `moodle_${m.id}`
                    )
                  }
                  onMouseLeave={() => hideSystemTooltip()}
                  className="cursor-help rounded-md border px-2 py-0.5 text-[10px] font-bold"
                  style={{ borderColor: `${mColor}66`, backgroundColor: `${mColor}1f`, color: mColor }}
                >
                  {m.severity === 'danger' ? '⚠️' : '●'} {m.label}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Numeric Combat Stats */}
      <div className="rounded-xl border border-[rgba(239,233,222,0.1)] bg-[#1b1815] p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-[#d4a853] flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5" /> Bảng Thông Số Chiến Đấu
          </h2>
          {char.unspentStatPoints > 0 && (
            <button
              onClick={() => store.setActiveModal('inventory')}
              className="rounded bg-[#d4a853]/20 border border-[#d4a853]/50 px-2 py-0.5 text-[10px] font-bold text-[#d4a853] cursor-pointer"
            >
              +{char.unspentStatPoints} điểm chưa cộng
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {statRow('ATK (Vật lý)', Math.round(derived.physAtk).toLocaleString(), '#fca5a5')}
          {statRow('MATK (Phép)', Math.round(derived.magAtk).toLocaleString(), '#93c5fd')}
          {statRow('DEF (Thủ)', Math.round(derived.defense).toLocaleString(), '#d6cfc3')}
          {statRow('Tốc đánh', `${derived.attackSpeed.toFixed(2)}x`, '#c4b5fd')}
          {statRow('Trúng (cơ bản)', `${basicPreview.hitChancePct}%`, '#4cc38a')}
          {statRow('Bạo kích', `${Math.round(derived.critRate * 100)}% (x${derived.critMult.toFixed(2)})`, '#d4a853')}
          {statRow('Né đòn', `${Math.round(derived.dodgeRate * 100)}%`, '#7dd3fc')}
          {statRow('Hút máu', `${Math.round(derived.lifesteal * 100)}%`, '#fb7185')}
        </div>
        <div className="text-[11px] text-[#aba294] pt-1 border-t border-[rgba(239,233,222,0.06)] flex items-center justify-between">
          <span>Thú cưng xuất trận: <b className="text-[#f5f2eb]">{char.pets.filter((p) => p.active).length}</b>/{derived.maxActivePets}</span>
          <span>Điểm kỹ năng: <b className="text-[#d4a853]">{char.skillPoints} SP</b></span>
        </div>
      </div>

      {/* Mandatory 8-Step Tutorial Card */}
      {!tutFinished && (
        <div className="rounded-xl border border-[#d4a853]/50 bg-[#211c14] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#d4a853]">
              Hướng Dẫn Tân Thủ ({char.tutorial?.claimedIds?.length ?? 0}/{TUTORIAL_QUESTS.length})
            </div>
            <span className="rounded bg-[#e5484d]/20 border border-[#e5484d]/50 px-1.5 py-0.5 text-[10px] font-bold text-[#fecdd3]">
              Khóa khám phá sâu
            </span>
          </div>

          {nextTutorial ? (
            <div className="space-y-1.5 text-xs">
              <div className="font-bold text-[#f5f2eb]">
                Bước {nextTutorial.step}: {nextTutorial.title}
              </div>
              <p className="text-[11px] leading-relaxed text-[#d6cfc3]">{nextTutorial.desc}</p>
              <div className="rounded-lg bg-[#161412] border border-[rgba(239,233,222,0.08)] px-2.5 py-1.5 text-[11px] text-[#fde68a]">
                💡 {nextTutorial.guideHint}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {char.tutorial?.completedIds?.includes(nextTutorial.id) &&
                  !char.tutorial?.claimedIds?.includes(nextTutorial.id) && (
                    <button
                      onClick={() => store.claimTutorialReward(nextTutorial.id)}
                      className="flex-1 rounded-lg bg-[#4cc38a] px-3 py-1.5 text-[11px] font-bold text-[#12100e] cursor-pointer"
                    >
                      Nhận Thưởng Bước {nextTutorial.step}
                    </button>
                  )}
                {nextTutorial.quickModal && (
                  <button
                    onClick={() => store.setActiveModal(nextTutorial.quickModal!)}
                    className="rounded-lg border border-[#d4a853]/50 bg-[#161412] px-2.5 py-1.5 text-[11px] font-semibold text-[#d4a853] cursor-pointer"
                  >
                    Mở Bảng Liên Quan
                  </button>
                )}
                <button
                  onClick={() => store.grantTutorialSupplies()}
                  className="rounded-lg border border-[rgba(239,233,222,0.16)] bg-[#161412] px-2.5 py-1.5 text-[11px] font-semibold text-[#d6cfc3] cursor-pointer"
                >
                  Tiếp Tế
                </button>
              </div>
            </div>
          ) : (
            <div className="text-xs text-[#86efac]">Hãy nhận hết phần thưởng các bước còn lại để mở khóa tự do khám phá!</div>
          )}
        </div>
      )}
    </div>
  );

  const centerPanelContent = (
    <div className="space-y-3">
      {/* Location Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(239,233,222,0.1)] bg-[#1b1815] p-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'town' as LocationTab, label: '🏘️ Thành Trì (An Toàn)' },
            { id: 'water' as LocationTab, label: '🌊 Bờ Hồ / Biển' },
            { id: 'wild' as LocationTab, label: '🌲 Dã Ngoại & Chiến Đấu' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setLocationTab(t.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                locationTab === t.id
                  ? 'bg-[#d4a853] text-[#12100e]'
                  : 'border border-[rgba(239,233,222,0.1)] bg-[#161412] text-[#d6cfc3] hover:text-[#f5f2eb]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => store.sleepUntilNextMorning(locationTab === 'town')}
          className="rounded-lg border border-[#5b9bd5]/45 bg-[#5b9bd5]/15 px-3 py-1.5 text-[11px] font-semibold text-[#93c5fd] hover:bg-[#5b9bd5]/25 cursor-pointer flex items-center gap-1"
        >
          <Moon className="h-3.5 w-3.5" /> Qua đêm
        </button>
      </div>

      {/* Location Content */}
      {locationTab === 'town' && (
        <div className="rounded-xl border border-[rgba(239,233,222,0.1)] bg-[#1b1815] p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-[#d4a853]">
              Trạm NPC tại {ZONES[char.currentZone]?.name ?? 'Vạn Giới Thành'}
            </h2>
            <span className="text-[11px] text-[#4cc38a]">● Khu an toàn</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {TOWN_STATIONS.map((st) => {
              const active = selectedStationId === st.id;
              return (
                <button
                  key={st.id}
                  onClick={() => setSelectedStationId(st.id)}
                  className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                    active
                      ? 'border-[#d4a853] bg-[#262016]'
                      : 'border-[rgba(239,233,222,0.08)] bg-[#161412] hover:border-[rgba(239,233,222,0.2)]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#f5f2eb] flex items-center gap-1.5">
                    <span>{st.icon}</span>
                    <span className="truncate">{st.label}</span>
                  </div>
                  <div className="mt-1 text-[10px] leading-snug text-[#aba294]">{st.shortDesc}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[rgba(212,168,83,0.25)] bg-[#161412] px-3 py-2.5">
            <div className="text-xs">
              <span className="text-[#aba294]">Đang đứng tại: </span>
              <b className="text-[#f5f2eb]">
                {selectedStation.icon} {selectedStation.label}
              </b>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => openStationModal(selectedStation)}
                className="rounded-lg bg-[#d4a853] px-3.5 py-1.5 text-xs font-bold text-[#12100e] cursor-pointer"
              >
                {selectedStation.id === 'npc_inn' ? 'Nghỉ Ngơi Hồi Sức (3.2s)' : 'Mở Dịch Vụ NPC'}
              </button>
              {selectedStation.id === 'npc_inn' && (
                <button
                  onClick={() => store.sleepUntilNextMorning(true)}
                  className="rounded-lg border border-[#4cc38a]/50 bg-[#4cc38a]/15 px-3 py-1.5 text-xs font-semibold text-[#86efac] cursor-pointer"
                >
                  Ngủ Qua Đêm (Hồi đầy)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {locationTab === 'water' && (
        <div className="rounded-xl border border-[rgba(239,233,222,0.1)] bg-[#1b1815] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-[#7dd3fc] flex items-center gap-1.5">
              <Anchor className="h-3.5 w-3.5" /> Điểm Câu Cá & Nguồn Nước
            </h2>
            <div className="flex gap-1.5">
              <button
                onClick={() => setWaterSpotKind('lake')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  waterSpotKind === 'lake' ? 'bg-[#38bdf8] text-[#12100e]' : 'bg-[#161412] text-[#d6cfc3]'
                }`}
              >
                Hồ Linh Thủy
              </button>
              <button
                onClick={() => setWaterSpotKind('sea')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                  waterSpotKind === 'sea' ? 'bg-[#38bdf8] text-[#12100e]' : 'bg-[#161412] text-[#d6cfc3]'
                }`}
              >
                Bờ Biển Vô Tận
              </button>
            </div>
          </div>
          <p className="text-xs text-[#d6cfc3]">
            Bạn đang đứng sát {waterSpotKind === 'sea' ? 'Bờ Biển Vô Tận' : 'Hồ Linh Thủy'}. Có thể múc nước suối thủ công (nhớ đun sôi trước khi uống!) hoặc mở bảng Câu Cá nếu đã sở hữu cần câu.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => startManualAction('collect_water')}
              className="rounded-lg border border-[#38bdf8]/50 bg-[#38bdf8]/15 px-3.5 py-2 text-xs font-bold text-[#7dd3fc] cursor-pointer"
            >
              🫗 Múc Nước Suối (2.0s)
            </button>
            <button
              onClick={() => store.setActiveModal('fishing')}
              className="rounded-lg bg-[#38bdf8] px-3.5 py-2 text-xs font-bold text-[#12100e] cursor-pointer"
            >
              🎣 Mở Bảng Câu Cá
            </button>
          </div>
        </div>
      )}

      {locationTab === 'wild' && (
        <div className="rounded-xl border border-[rgba(239,233,222,0.1)] bg-[#1b1815] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-[#d4a853] flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5" /> Chọn Độ Sâu Dã Ngoại — {ZONES[char.currentZone]?.name}
            </h2>
            <span className="font-mono-num text-[11px] text-[#aba294]">
              {isNight ? '🌙 Ban đêm (Quái +10% chạm trán, +18% mạnh)' : '☀️ Ban ngày'}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {WILD_DEPTH_TIERS.map((d) => {
              const locked = d.requiresTutorialDone && !tutorialUnlocked;
              const active = selectedDepthId === d.id;
              return (
                <button
                  key={d.id}
                  onClick={() => setSelectedDepthId(d.id)}
                  className={`rounded-xl border p-2.5 text-left cursor-pointer transition ${
                    active
                      ? 'border-[#d4a853] bg-[#262016]'
                      : 'border-[rgba(239,233,222,0.08)] bg-[#161412] hover:border-[rgba(239,233,222,0.2)]'
                  } ${locked ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#f5f2eb]">
                    <span className="truncate">{d.label}</span>
                    {locked && <span>🔒</span>}
                  </div>
                  <div className="mt-1 font-mono-num text-[10px] text-[#d4a853]">
                    {d.meters}m • {d.rankRange}
                  </div>
                  <div className="mt-1 font-mono-num text-[10px] text-[#aba294]">
                    Quái {d.monsterChancePct}% · Thưởng x{d.rewardMult.toFixed(1)}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExploreWild}
              disabled={inBattle || (selectedDepth.requiresTutorialDone && !tutorialUnlocked)}
              className="rounded-lg bg-[#d4a853] px-3.5 py-2 text-xs font-bold text-[#12100e] disabled:opacity-45 cursor-pointer flex items-center gap-1.5"
            >
              <Dices className="h-3.5 w-3.5" /> Dò Tìm Ngẫu Nhiên
            </button>
            <button
              onClick={handleStartTraining}
              disabled={inBattle}
              className="rounded-lg border border-[#4cc38a]/50 bg-[#4cc38a]/15 px-3 py-2 text-xs font-semibold text-[#86efac] disabled:opacity-45 cursor-pointer"
            >
              🎯 Tập Chiến (Mộc Nhân)
            </button>
            <button
              onClick={handleChallengeZoneBoss}
              disabled={inBattle || !tutorialUnlocked}
              className="rounded-lg border border-[#e5484d]/50 bg-[#e5484d]/15 px-3 py-2 text-xs font-semibold text-[#fecdd3] disabled:opacity-45 cursor-pointer flex items-center gap-1"
            >
              <Crown className="h-3.5 w-3.5" /> Khiêu Chiến Boss Vùng
            </button>
            {worldBoss && worldBoss.hp > 0 && (
              <button
                onClick={handleHitWorldBoss}
                className="rounded-lg border border-[#c084fc]/55 bg-[#c084fc]/15 px-3 py-2 text-xs font-semibold text-[#e9d5ff] cursor-pointer"
              >
                🐉 Đánh World Boss ({Math.round(worldBoss.hp).toLocaleString()} HP)
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active Command-Directed Combat Arena */}
      {inBattle && (
        <div className="rounded-xl border border-[#e5484d]/45 bg-[#1b1414] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#fecdd3] flex items-center gap-1.5">
              <Swords className="h-4 w-4 text-[#e5484d]" />
              Giao Tranh Theo Chỉ Định — Lượt {turnNumber}
            </h2>
            <span className="font-mono-num text-[11px] text-[#d6cfc3]">
              Mục tiêu sống: <b className="text-[#f5f2eb]">{aliveCount}</b>
            </span>
          </div>

          {/* Enemy Target Selector */}
          <div className="grid gap-2 sm:grid-cols-2">
            {enemies.map((e) => {
              const selected = targetEnemy?.uid === e.uid;
              const qual = getQualitativeHp(e.hp, e.maxHp);
              const intent = ENEMY_INTENT_META[e.intent];
              return (
                <button
                  key={e.uid}
                  onClick={() => setSelectedEnemyUid(e.uid)}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    selected
                      ? 'border-[#d4a853] bg-[#261d17]'
                      : 'border-[rgba(239,233,222,0.1)] bg-[#161212] hover:border-[rgba(239,233,222,0.25)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: e.appraised ? e.color : '#7c7469' }} />
                      <span className="truncate text-xs font-bold text-[#f5f2eb]">
                        {e.appraised ? e.name : e.obscuredName}
                      </span>
                    </div>
                    {e.appraised ? (
                      <RankBadge rank={e.rank} size="sm" />
                    ) : (
                      <span className="rounded bg-[#25211c] px-1.5 py-0.5 font-mono-num text-[10px] text-[#aba294]">???</span>
                    )}
                  </div>

                  {e.appraised ? (
                    <div className="mt-2 space-y-1.5">
                      {renderBar(`Lv.${e.level} HP`, e.hp, e.maxHp, '#e5484d')}
                      <div className="flex flex-wrap gap-2 font-mono-num text-[10px] text-[#d6cfc3]">
                        <span>ATK <b className="text-[#fca5a5]">{e.atk}</b></span>
                        <span>DEF <b className="text-[#f5f2eb]">{e.def}</b></span>
                        <span>EXP <b className="text-[#7dd3fc]">{e.expReward}</b></span>
                        <span>Ý định: <b className="text-[#fde68a]">{intent.icon} {intent.label}</b></span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 space-y-1 text-[11px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[#aba294]">Tình trạng:</span>
                        <span className="font-bold" style={{ color: qual.color }}>{qual.label}</span>
                      </div>
                      <div className="text-[10px] text-[#d4a853]">
                        Ý định mờ: {intent.icon} {intent.rough} • Dùng Thẩm Định để soi chỉ số
                      </div>
                    </div>
                  )}

                  {e.statuses.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {e.statuses.map((st, idx) => (
                        <span key={idx} className="rounded bg-[#2a1f1c] px-1.5 py-0.5 text-[10px] text-[#fdba74]">
                          {st.kind} ({st.turns}L)
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Player Command Buttons */}
          <div className="space-y-2 border-t border-[rgba(239,233,222,0.08)] pt-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                onClick={() => executeCommand('basic_attack')}
                disabled={combatBusy}
                className="rounded-xl border border-[#d4a853]/60 bg-[#252019] p-2.5 text-left hover:bg-[#2f281f] cursor-pointer disabled:opacity-45"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#f5f2eb]">
                  <span>⚔️ Đánh Thường</span>
                  <span className="sys-keycap text-[10px]">A</span>
                </div>
                <div className="mt-1 font-mono-num text-[10px] text-[#d6cfc3]">
                  {basicPreview.hitChancePct}% Trúng · {basicPreview.minDmg}–{basicPreview.maxDmg}
                </div>
                <div className="font-mono-num text-[10px] text-[#4cc38a]">-8 Thể lực</div>
              </button>

              <button
                onClick={() => executeCommand('defend')}
                disabled={combatBusy}
                className="rounded-xl border border-[#5b9bd5]/55 bg-[#151d26] p-2.5 text-left hover:bg-[#1c2734] cursor-pointer disabled:opacity-45"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#93c5fd]">
                  <span className="flex items-center gap-1"><Shield className="h-3.5 w-3.5" /> Phòng Thủ</span>
                  <span className="sys-keycap text-[10px]">D</span>
                </div>
                <div className="mt-1 font-mono-num text-[10px] text-[#d6cfc3]">+45% DEF · +25% Né</div>
                <div className="font-mono-num text-[10px] text-[#4cc38a]">+18 Thể lực</div>
              </button>

              <button
                onClick={() => executeCommand('system_skill')}
                disabled={combatBusy || systemTurnCd > 0}
                className="rounded-xl border border-[#c084fc]/55 bg-[#1f1629] p-2.5 text-left hover:bg-[#2a1d38] cursor-pointer disabled:opacity-45"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#e9d5ff]">
                  <span className="truncate">⚡ {sysDef?.activeSkillName ?? 'Tuyệt Kỹ'}</span>
                  <span className="sys-keycap text-[10px]">Z</span>
                </div>
                <div className="mt-1 font-mono-num text-[10px] text-[#d6cfc3]">
                  {systemTurnCd > 0 ? `Hồi: ${systemTurnCd} lượt` : 'Đánh toàn bộ + Hồi HP'}
                </div>
                <div className="font-mono-num text-[10px] text-[#c084fc]">Hệ Thống</div>
              </button>

              <button
                onClick={() => executeCommand('flee')}
                disabled={combatBusy}
                className="rounded-xl border border-[rgba(239,233,222,0.18)] bg-[#191714] p-2.5 text-left hover:bg-[#25211c] cursor-pointer disabled:opacity-45"
              >
                <div className="text-xs font-bold text-[#d6cfc3]">🏃 Rút Lui</div>
                <div className="mt-1 font-mono-num text-[10px] text-[#fde68a]">Tỷ lệ thoát: {fleeChancePreview}%</div>
                <div className="font-mono-num text-[10px] text-[#aba294]">-10 Thể lực</div>
              </button>
            </div>

            {/* 4 Equipped Skill Slots (NO tier badge per user preference!) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                    className="rounded-xl border border-[rgba(239,233,222,0.14)] bg-[#161412] p-2 text-left hover:border-[#d4a853]/55 disabled:opacity-45 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#f5f2eb]">
                      <span className="truncate">{sk ? sk.name : 'Ô trống'}</span>
                      <span className="sys-keycap text-[10px]">{keyCap}</span>
                    </div>
                    {sk && preview ? (
                      <div className="mt-1 font-mono-num text-[10px] text-[#aba294]">
                        {cd > 0
                          ? `Hồi: ${cd} lượt`
                          : preview.isSupport
                            ? `Hỗ trợ · ${preview.mpCost} MP`
                            : `${preview.minDmg}–${preview.maxDmg} · ${preview.mpCost} MP`}
                      </div>
                    ) : (
                      <div className="mt-1 text-[10px] text-[#8a847a]">Chưa trang bị</div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Utility combat commands gated by capabilities */}
            <div className="flex flex-wrap gap-2">
              {(caps?.appraisal.unlocked || adminGodMode) && (
                <button
                  onClick={() => executeCommand('appraise')}
                  disabled={combatBusy || !targetEnemy || targetEnemy.appraised}
                  className="rounded-lg border border-[#d4a853]/50 bg-[#d4a853]/15 px-3 py-1.5 text-xs font-bold text-[#fde68a] disabled:opacity-40 cursor-pointer flex items-center gap-1"
                >
                  <Eye className="h-3.5 w-3.5" /> Thẩm Định Mục Tiêu [Tab]
                </button>
              )}
              {(caps?.pets.unlocked || adminGodMode) &&
                targetEnemy &&
                !targetEnemy.isPvp &&
                !targetEnemy.isTraining && (
                  <button
                    onClick={() => executeCommand('capture')}
                    disabled={combatBusy}
                    className="rounded-lg border border-[#4cc38a]/50 bg-[#4cc38a]/15 px-3 py-1.5 text-xs font-bold text-[#86efac] disabled:opacity-40 cursor-pointer flex items-center gap-1"
                  >
                    <PawPrint className="h-3.5 w-3.5" /> Bắt Thú (
                    {Math.min(
                      92,
                      Math.max(
                        8,
                        Math.round(
                          (targetEnemy.captureBaseRate +
                            (1 - targetEnemy.hp / Math.max(1, targetEnemy.maxHp)) * 0.45 +
                            (derived.captureBonus ?? 0)) *
                            100
                        )
                      )
                    )}
                    %)
                  </button>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Ground Loot Tray (Manual Project Zomboid Pickup) */}
      {groundLoot.length > 0 && (
        <div className="rounded-xl border border-[#d4a853]/40 bg-[#1c1914] p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-[#d4a853]">
            <span>🎁 Chiến Lợi Phẩm Dưới Đất ({groundLoot.length}) — Cần nhặt thủ công!</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {groundLoot.map((l) => (
              <button
                key={l.uid}
                onClick={() => startManualAction('loot_drop', { lootUid: l.uid, labelOverride: `Đang cúi nhặt ${l.label}...` })}
                className="rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold bg-[#161412] hover:bg-[#25211c] cursor-pointer"
                style={{ borderColor: `${l.rarityColor}66`, color: l.rarityColor }}
              >
                Nhặt: {l.label} (0.55s)
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Manual Survival Bar & Progress Bar */}
      <div className="rounded-xl border border-[rgba(239,233,222,0.1)] bg-[#1b1815] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold text-[#4cc38a] flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5" /> Thao Tác Sinh Tồn Thủ Công
          </h2>
          {activeCampfire && (
            <span className="rounded bg-[#f97316]/20 border border-[#f97316]/50 px-2 py-0.5 text-[10px] font-bold text-[#fdba74]">
              🔥 Lửa trại / Bếp đang cháy
            </span>
          )}
        </div>

        {manualView && (
          <div className="rounded-lg border border-[#d4a853]/55 bg-[#241e16] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#fde68a]">
              <span>{manualView.label}</span>
              <div className="flex items-center gap-2 font-mono-num">
                <span>{manualView.remainingSec.toFixed(1)}s</span>
                <button
                  onClick={() => cancelManualJob('Đã hủy thao tác')}
                  className="rounded bg-[#e5484d]/25 border border-[#e5484d]/50 px-2 py-0.5 text-[10px] text-[#fecdd3] cursor-pointer"
                >
                  Hủy [Esc]
                </button>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#12100e]">
              <div
                className="h-full bg-[#d4a853] transition-all duration-75"
                style={{ width: `${Math.round(manualView.progress01 * 100)}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
          {[
            { kind: 'eat' as ManualActionKind, label: '🍽️ Ăn' },
            { kind: 'drink' as ManualActionKind, label: '💧 Uống' },
            { kind: 'heal_potion' as ManualActionKind, label: '🧪 Hồi HP' },
            { kind: 'bandage' as ManualActionKind, label: '🩹 Băng bó' },
            { kind: 'disinfect' as ManualActionKind, label: '🧴 Sát trùng' },
            { kind: 'splint' as ManualActionKind, label: '🪵 Nẹp xương' },
            { kind: 'light_campfire' as ManualActionKind, label: '🔥 Nhóm lửa' },
            { kind: 'boil_water' as ManualActionKind, label: '♨️ Đun nước' },
            { kind: 'cook_meat' as ManualActionKind, label: '🍖 Nướng thịt' },
            { kind: 'collect_water' as ManualActionKind, label: '🫗 Múc nước' },
            { kind: 'forage_wood' as ManualActionKind, label: '🪓 Kiếm củi' },
            { kind: 'rest_sit' as ManualActionKind, label: '🪑 Ngồi nghỉ' },
          ].map((btn) => (
            <button
              key={btn.kind}
              onClick={() => startManualAction(btn.kind)}
              className="rounded-lg border border-[rgba(239,233,222,0.1)] bg-[#161412] px-2 py-2 text-[11px] font-semibold text-[#f5f2eb] hover:border-[#d4a853]/50 hover:bg-[#24201c] cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const rightPanelContent = (
    <div className="flex flex-col rounded-xl border border-[rgba(239,233,222,0.1)] bg-[#1b1815] p-3.5 lg:h-[calc(100vh-110px)]">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[rgba(239,233,222,0.08)]">
        <h2 className="text-xs font-bold text-[#d4a853] flex items-center gap-1.5">
          <Dices className="h-3.5 w-3.5" /> Nhật Ký Số Hóa & RNG
        </h2>
        <button
          onClick={() => setLogs([])}
          className="text-[10px] font-semibold text-[#aba294] hover:text-[#f5f2eb] cursor-pointer"
        >
          Xóa log
        </button>
      </div>

      {/* Session RNG telemetry counters */}
      <div className="mt-2 grid grid-cols-4 gap-1 text-center font-mono-num text-[10px]">
        <div className="rounded bg-[#161412] py-1">
          <div className="text-[#aba294]">Xúc xắc</div>
          <div className="font-bold text-[#f5f2eb]">{sessionStats.rolls}</div>
        </div>
        <div className="rounded bg-[#161412] py-1">
          <div className="text-[#aba294]">Bạo kích</div>
          <div className="font-bold text-[#d4a853]">{sessionStats.crits}</div>
        </div>
        <div className="rounded bg-[#161412] py-1">
          <div className="text-[#aba294]">Né đòn</div>
          <div className="font-bold text-[#7dd3fc]">{sessionStats.dodges}</div>
        </div>
        <div className="rounded bg-[#161412] py-1">
          <div className="text-[#aba294]">Hạ gục</div>
          <div className="font-bold text-[#4cc38a]">{sessionStats.kills}</div>
        </div>
      </div>

      {/* Log Filters */}
      <div className="mt-2 flex flex-wrap gap-1">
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
            className={`rounded px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
              logFilter === f.id ? 'bg-[#d4a853] text-[#12100e]' : 'bg-[#161412] text-[#aba294]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Log Feed */}
      <div className="mt-2.5 flex-1 space-y-2 overflow-y-auto pr-1 min-h-[260px]">
        {filteredLogs.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[rgba(239,233,222,0.1)] p-4 text-center text-xs text-[#aba294]">
            Chưa có bản ghi nào. Hãy dò tìm hoặc ra lệnh để xem xúc xắc RNG!
          </div>
        ) : (
          filteredLogs.map((entry) => {
            const borderColor =
              entry.tone === 'crit'
                ? 'border-[#d4a853]/55'
                : entry.tone === 'danger'
                  ? 'border-[#e5484d]/55'
                  : entry.tone === 'good'
                    ? 'border-[#4cc38a]/40'
                    : entry.tone === 'warn'
                      ? 'border-[#f59e0b]/45'
                      : 'border-[rgba(239,233,222,0.08)]';
            return (
              <div key={entry.id} className={`rounded-lg border ${borderColor} bg-[#161412] p-2.5 text-[11px] space-y-1`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#f5f2eb] truncate">{entry.title}</span>
                  <span className="font-mono-num text-[10px] text-[#aba294] shrink-0">{entry.gameClock}</span>
                </div>
                <p className="text-[#d6cfc3] leading-snug">{entry.summary}</p>
                {entry.rolls.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {entry.rolls.map((r, i) => (
                      <span
                        key={i}
                        className={`rounded border px-1.5 py-0.5 font-mono-num text-[10px] ${
                          r.success === true
                            ? 'border-[#4cc38a]/40 bg-[#4cc38a]/10 text-[#86efac]'
                            : r.success === false
                              ? 'border-[#e5484d]/40 bg-[#e5484d]/10 text-[#fecdd3]'
                              : 'border-[rgba(239,233,222,0.12)] bg-[#1f1c18] text-[#fde68a]'
                        }`}
                      >
                        🎲 {r.label}: {r.rolled}
                        {r.formula ? ` (${r.formula})` : ''}
                        {r.detail ? ` · ${r.detail}` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-[#12100e] text-[#f5f2eb] flex flex-col">
      {/* Top Telemetry Header */}
      <header className="sticky top-0 z-30 border-b border-[rgba(239,233,222,0.1)] bg-[#161310]/95 backdrop-blur px-3 py-2.5 lg:px-5">
        <div className="mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-fantasy text-sm sm:text-base font-bold text-[#f5f2eb]">{char.name}</span>
                {activeTitle && (
                  <span className="rounded bg-[#d4a853]/18 border border-[#d4a853]/40 px-1.5 py-0.5 text-[10px] font-bold text-[#d4a853]">
                    {activeTitle.name}
                  </span>
                )}
                <span className="rounded bg-[#25211c] px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#7dd3fc]">
                  Lv.{char.level}/{MAX_LEVEL}
                </span>
                <span className="text-[11px] text-[#aba294] hidden sm:inline">
                  {getRealmName(char.level)} • {raceDef?.shortName ?? char.raceId} • {sysDef?.name ?? char.systemId}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px] text-[#d6cfc3]">
                <span>{seasonMeta.icon} {dateText}</span>
                <span className="text-[#d4a853] font-bold">{clockInfo.display24}</span>
                <span>{weatherLabel}</span>
                <span className="text-[#d4a853] font-bold">💰 {Math.round(char.gold).toLocaleString()} LT</span>
                <span className="text-[#4cc38a]">● {onlinePlayers.length} online</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => store.setActiveModal('inventory')} className="rounded-lg border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#d4a853] cursor-pointer flex items-center gap-1">
              <Backpack className="h-3.5 w-3.5 text-[#d4a853]" /> <span className="hidden sm:inline">Hành Trang [I]</span>
            </button>
            <button onClick={() => store.setActiveModal('system')} className="rounded-lg border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#d4a853] cursor-pointer flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-[#c084fc]" /> <span className="hidden sm:inline">Hệ Thống [K]</span>
            </button>
            <button onClick={() => store.setActiveModal('rift')} className="rounded-lg border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#d4a853] cursor-pointer flex items-center gap-1">
              <MapIcon className="h-3.5 w-3.5 text-[#4cc38a]" /> <span className="hidden sm:inline">Bản Đồ [B]</span>
            </button>
            <button onClick={() => store.setActiveModal('pets')} className="rounded-lg border border-[rgba(239,233,222,0.14)] bg-[#1b1815] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#d4a853] cursor-pointer flex items-center gap-1">
              <PawPrint className="h-3.5 w-3.5 text-[#7dd3fc]" /> <span className="hidden sm:inline">Thú [P]</span>
            </button>
            <button onClick={() => store.setActiveModal('leaderboard')} title="Bảng Xếp Hạng" className="rounded-lg border border-[rgba(239,233,222,0.14)] bg-[#1b1815] p-1.5 hover:border-[#d4a853] cursor-pointer">
              <Trophy className="h-3.5 w-3.5 text-[#d4a853]" />
            </button>
            <button onClick={() => store.toggleHotkeysModal()} title="Phím tắt [F1]" className="rounded-lg border border-[rgba(239,233,222,0.14)] bg-[#1b1815] p-1.5 hover:border-[#d4a853] cursor-pointer">
              <Keyboard className="h-3.5 w-3.5 text-[#d6cfc3]" />
            </button>
            <button onClick={() => store.toggleMute()} title={muted ? 'Bật âm' : 'Tắt âm'} className="rounded-lg border border-[rgba(239,233,222,0.14)] bg-[#1b1815] p-1.5 hover:border-[#d4a853] cursor-pointer">
              {muted ? <VolumeX className="h-3.5 w-3.5 text-[#aba294]" /> : <Volume2 className="h-3.5 w-3.5 text-[#4cc38a]" />}
            </button>
            {authUser?.role === 'admin' && (
              <button onClick={() => store.setActiveModal('admin')} title="Admin [F9]" className="rounded-lg border border-[#e5484d]/50 bg-[#e5484d]/15 p-1.5 cursor-pointer">
                <Wrench className="h-3.5 w-3.5 text-[#fecdd3]" />
              </button>
            )}
            <button onClick={() => store.logoutCharacter()} title="Đổi nhân vật" className="rounded-lg border border-[rgba(239,233,222,0.14)] bg-[#1b1815] p-1.5 hover:border-[#e5484d] cursor-pointer">
              <LogOut className="h-3.5 w-3.5 text-[#d6cfc3]" />
            </button>
          </div>
        </div>
      </header>

      {/* Banners */}
      {(globalBanner && globalBanner.expiresAt > Date.now()) && (
        <div className="mx-auto mt-2 w-full max-w-[1560px] px-3 lg:px-5">
          <div className="flex items-center justify-between rounded-xl border border-[#d4a853]/50 bg-[#261f14] px-3.5 py-2 text-xs">
            <span><b>{globalBanner.title}:</b> {globalBanner.message}</span>
            <button onClick={() => store.clearGlobalBanner()} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      )}
      {pvpResultBanner && (
        <div className="mx-auto mt-2 w-full max-w-[1560px] px-3 lg:px-5">
          <div className={`flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs ${pvpResultBanner.won ? 'border-[#4cc38a]/50 bg-[#14221b] text-[#86efac]' : 'border-[#e5484d]/50 bg-[#241515] text-[#fecdd3]'}`}>
            <span><b>{pvpResultBanner.won ? '🏆 Chiến thắng!' : 'Thất bại!'}</b> {pvpResultBanner.text}</span>
            <button onClick={() => store.clearPvpResultBanner()} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      )}
      {worldEvent && !worldEvent.claimedByName && (
        <div className="mx-auto mt-2 w-full max-w-[1560px] px-3 lg:px-5">
          <div className="rounded-xl border border-[#c084fc]/40 bg-[#1d1526] px-3.5 py-1.5 text-[11px] text-[#e9d5ff]">
            ✨ Sự kiện toàn server: <b>{worldEvent.title}</b> tại {ZONES[worldEvent.zone]?.name ?? worldEvent.zone}
          </div>
        </div>
      )}

      {/* Main Responsive Dashboard Grid */}
      <main className="mx-auto w-full max-w-[1560px] flex-1 px-3 py-3 lg:px-5 pb-20 lg:pb-6">
        {/* Desktop 3-Column */}
        <div className="hidden lg:grid lg:grid-cols-[310px_minmax(0,1fr)_350px] gap-3.5 items-start">
          {leftPanelContent}
          {centerPanelContent}
          {rightPanelContent}
        </div>

        {/* Mobile Tabbed View */}
        <div className="lg:hidden">
          {mobileTab === 'stats' && leftPanelContent}
          {mobileTab === 'control' && centerPanelContent}
          {mobileTab === 'log' && rightPanelContent}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex border-t border-[rgba(239,233,222,0.12)] bg-[#161310]/95 backdrop-blur lg:hidden">
        {[
          { id: 'stats' as MobileTab, label: 'Chỉ Số', icon: '📊' },
          { id: 'control' as MobileTab, label: 'Điều Khiển', icon: '⚔️' },
          { id: 'log' as MobileTab, label: 'Nhật Ký RNG', icon: '🎲' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setMobileTab(t.id)}
            className={`flex-1 py-2.5 text-xs font-bold cursor-pointer ${
              mobileTab === t.id ? 'text-[#d4a853] bg-[#211c16]' : 'text-[#aba294]'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </nav>

      {/* Toast Stack */}
      <div className="fixed right-3 top-20 z-40 flex flex-col gap-1.5 pointer-events-none max-w-xs">
        {toasts.slice(0, 4).map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto rounded-xl border border-[rgba(239,233,222,0.14)] bg-[#1b1815]/95 px-3 py-2 text-xs shadow-xl"
          >
            <div className="font-bold text-[#d4a853]">{t.title}</div>
            <div className="text-[11px] text-[#d6cfc3]">{t.body}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
