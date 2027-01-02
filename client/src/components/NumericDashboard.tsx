import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { JourneyCard } from './JourneyCard';
import { isAwaitingTribulation } from '../../../shared/leveling';
import {
  AlertTriangle,
  Backpack,
  BookOpen,
  Bot,
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Dices,
  Droplets,
  Fish,
  Flag,
  Flame,
  FlaskConical,
  Footprints,
  Hammer,
  Heart,
  Lock,
  MapPin,
  LogOut,
  MessageSquare,
  Pause,
  PawPrint,
  ScrollText,
  Send,
  Shield,
  Sparkles,
  Sprout,
  Store,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  AUTO_PILOT_DELAY_MS,
  DEFAULT_AUTO_PILOT_CONFIG,
  decideAutoPilotAction,
  estimateAutoCombatWinChance,
  type AutoPilotConfig,
  type AutoPilotSpeed,
} from '../../../shared/autoPilot';
import { getCitadelForZone } from '../../../shared/citadels';
import type { ItemInstance } from '../../../shared/types';
import {
  computePlayerAttackPreview,
  ENEMY_INTENT_META,
  getPlayerInjuryPenalties,
  getSystemSkillPreview,
  getZoneEnvironmentHazard,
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
  spawnTribulationEncounter,
  spawnZoneBossEncounter,
  WILD_DEPTH_TIERS,
  type WildDepthTier,
} from '../../../shared/numericCombat';
import {
  FISHING_BAITS,
  getDailyAutoFishStatus,
  getFishingLocationForZone,
} from '../../../shared/fishing';
import { SKILL_MAP } from '../../../shared/skills';
import {
  getLockedFeatureUnlockGuide,
  getMilestoneStatus,
  getNextActiveMilestone,
  isDepthTierUnlocked,
  isFeatureUnlocked,
  PROGRESSION_MILESTONES,
  rollSerendipityFate,
} from '../../../shared/milestones';
import type { FeatureUnlockId } from '../../../shared/types';
import { applyExpGain, getRealmName, MAX_LEVEL } from '../../../shared/stats';
import { SYSTEM_MAP } from '../../../shared/systems';
import { ZONES } from '../../../shared/zones';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';
import { type ModalId, useGameStore } from '../store/useGameStore';
import { RankBadge } from './RankBadge';
import { HeroSprite } from './BattleSprites';
import { ActionStage, type ActionVisualEvent } from './ActionStage';
import { BeginnerGuide } from './BeginnerGuide';
import { LockedFeatureCard } from './UiStates';
import { CurrencyBadge } from './CurrencyBadge';
import { DiceRollSpinner } from './DiceRollSpinner';

type RightTab = 'log' | 'chat' | 'stats';

interface NavItemDef {
  id: ModalId;
  label: string;
  icon: React.ReactNode;
}

const DEPTH_SHORT_LABEL: Record<WildDepthTier['id'], string> = {
  tutorial: 'Gần thành',
  outskirts: 'Rừng ven',
  deep_wild: 'Hoang dã',
  abyss: 'Tuyệt địa',
};

function makeLogId(): string {
  return `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function countTemplate(inv: ItemInstance[], predicate: (i: ItemInstance) => boolean): number {
  let n = 0;
  for (const it of inv) {
    if (predicate(it)) n += Math.max(1, it.quantity ?? 1);
  }
  return n;
}

const IntentIcon: React.FC<{ kind: string }> = ({ kind }) => {
  const cls = 'h-3.5 w-3.5 stroke-2';
  switch (kind) {
    case 'heavy': return <Zap className={cls} />;
    case 'bleed_claw': return <Droplets className={cls} />;
    case 'poison_spit': return <FlaskConical className={cls} />;
    case 'guard': return <Shield className={cls} />;
    case 'charge': return <Footprints className={cls} />;
    default: return <Swords className={cls} />;
  }
};

interface Props {
  renderPage: (modal: Exclude<ModalId, null>) => React.ReactNode;
}

export const NumericDashboard: React.FC<Props> = ({ renderPage }) => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const activeModal = useGameStore((s) => s.activeModal);
  const activeDungeon = useGameStore((s) => s.activeDungeon);
  const activePvp = useGameStore((s) => s.activePvp);
  const onlinePlayers = useGameStore((s) => s.onlinePlayers);
  const worldChat = useGameStore((s) => s.worldChat);
  const worldBoss = useGameStore((s) => s.worldBoss);
  const muted = useGameStore((s) => s.muted);
  const authUser = useGameStore((s) => s.authUser);
  const toasts = useGameStore((s) => s.toasts);
  const pvpResultBanner = useGameStore((s) => s.pvpResultBanner);
  const globalBanner = useGameStore((s) => s.globalBanner);
  const coopPartner = useGameStore((s) => s.coopPartner);
  const incomingExpeditionInvite = useGameStore((s) => s.incomingExpeditionInvite);
  const store = useGameStore();

  const [selectedDepthId, setSelectedDepthId] = useState<WildDepthTier['id']>('tutorial');
  const [rightTab, setRightTab] = useState<RightTab>('log');
  const [drawerOpenLg, setDrawerOpenLg] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);
  const [chatText, setChatText] = useState('');

  const [enemies, setEnemies] = useState<NumericEnemy[]>([]);
  const [selectedEnemyUid, setSelectedEnemyUid] = useState<string | null>(null);
  const [turnNumber, setTurnNumber] = useState(1);
  const [skillTurnCds, setSkillTurnCds] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [systemTurnCd, setSystemTurnCd] = useState(0);
  const [defendBuff, setDefendBuff] = useState(false);
  const [shieldHp, setShieldHp] = useState(0);
  const [combatBusy, setCombatBusy] = useState(false);
  const [lastTelemetry, setLastTelemetry] = useState<{
    title: string;
    summary: string;
    rolls: RngRollRecord[];
    tone?: NumericCombatLogEntry['tone'];
  } | null>(null);
  const [lastLootSummary, setLastLootSummary] = useState<{
    exp: number;
    gold: number;
    items: string[];
  } | null>(null);
  const [rollSeq, setRollSeq] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);
  const [lockedNotice, setLockedNotice] = useState<{ label: string; guide: string } | null>(null);
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>({});
  const [fieldRestCdUntil, setFieldRestCdUntil] = useState(0);
  const [actionFx, setActionFx] = useState<ActionVisualEvent | null>(null);
  const fxIdRef = useRef(1);
  const triggerFx = useCallback((fx: Omit<ActionVisualEvent, 'id'>) => {
    setActionFx({ ...fx, id: fxIdRef.current++ });
  }, []);
  const lastDungeonWaveRef = useRef<string>('');
  const lastPvpRoomRef = useRef<string>('');

  const [logs, setLogs] = useState<NumericCombatLogEntry[]>([]);
  const [sessionStats, setSessionStats] = useState({ rolls: 0, crits: 0, kills: 0 });
  const [autoPilot, setAutoPilot] = useState<AutoPilotConfig>(() => {
    try {
      const raw = localStorage.getItem('vg_autopilot_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AutoPilotConfig>;
        return {
          ...DEFAULT_AUTO_PILOT_CONFIG,
          speed: parsed.speed === 1 || parsed.speed === 2 || parsed.speed === 3 ? parsed.speed : 1,
          autoCombat: typeof parsed.autoCombat === 'boolean' ? parsed.autoCombat : true,
          autoFish: typeof parsed.autoFish === 'boolean' ? parsed.autoFish : false,
          autoFarm: typeof parsed.autoFarm === 'boolean' ? parsed.autoFarm : false,
          autoCraft: typeof parsed.autoCraft === 'boolean' ? parsed.autoCraft : false,
          autoTrade: typeof parsed.autoTrade === 'boolean' ? parsed.autoTrade : false,
          useSkills: typeof parsed.useSkills === 'boolean' ? parsed.useSkills : true,
          autoCapture: typeof parsed.autoCapture === 'boolean' ? parsed.autoCapture : false,
          challengeBoss: typeof parsed.challengeBoss === 'boolean' ? parsed.challengeBoss : false,
          autoFleeLowHp: typeof parsed.autoFleeLowHp === 'boolean' ? parsed.autoFleeLowHp : true,
          enabled: false,
        };
      }
    } catch {
      // ignore storage errors
    }
    return { ...DEFAULT_AUTO_PILOT_CONFIG };
  });
  const [autoStatus, setAutoStatus] = useState<string>('');
  const [autoActionCount, setAutoActionCount] = useState<number>(0);

  useEffect(() => {
    try {
      localStorage.setItem(
        'vg_autopilot_v1',
        JSON.stringify({
          speed: autoPilot.speed,
          autoCombat: autoPilot.autoCombat,
          autoFish: autoPilot.autoFish,
          autoFarm: autoPilot.autoFarm,
          autoCraft: autoPilot.autoCraft,
          autoTrade: autoPilot.autoTrade,
          useSkills: autoPilot.useSkills,
          autoCapture: autoPilot.autoCapture,
          challengeBoss: autoPilot.challengeBoss,
          autoFleeLowHp: autoPilot.autoFleeLowHp,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    autoPilot.speed,
    autoPilot.autoCombat,
    autoPilot.autoFish,
    autoPilot.autoFarm,
    autoPilot.autoCraft,
    autoPilot.autoTrade,
    autoPilot.useSkills,
    autoPilot.autoCapture,
    autoPilot.challengeBoss,
    autoPilot.autoFleeLowHp,
  ]);

  useEffect(() => {
    if (!char) return;
    try {
      const key = `vg_guide_seen_v1:${char.id}`;
      const seen = localStorage.getItem(key);
      if (!seen && char.level <= 1 && (char.kills ?? 0) === 0) {
        setGuideOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [char?.id]);

  const handleCloseGuide = useCallback(
    (markCompleted = true) => {
      if (markCompleted && char) {
        try {
          localStorage.setItem(`vg_guide_seen_v1:${char.id}`, '1');
        } catch {
          // ignore
        }
      }
      setGuideOpen(false);
    },
    [char]
  );

  const selectedDepth = useMemo(
    () => WILD_DEPTH_TIERS.find((d) => d.id === selectedDepthId) ?? WILD_DEPTH_TIERS[0],
    [selectedDepthId]
  );

  const hpPotCount = useMemo(
    () => countTemplate(char?.inventory ?? [], (i) => i.category === 'consumable' && Boolean(i.effect?.healHp && i.effect.healHp > 0)),
    [char?.inventory]
  );
  const mpPotCount = useMemo(
    () => countTemplate(char?.inventory ?? [], (i) => i.category === 'consumable' && Boolean(i.effect?.healMp && i.effect.healMp > 0)),
    [char?.inventory]
  );

  const appendLog = useCallback((entry: Omit<NumericCombatLogEntry, 'id' | 'ts' | 'gameClock'>) => {
    const now = new Date();
    const clk = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const full: NumericCombatLogEntry = {
      ...entry,
      id: makeLogId(),
      ts: Date.now(),
      gameClock: clk,
    };
    setLogs((prev) => [full, ...prev].slice(0, 80));
    if (entry.rolls.length > 0) {
      setSessionStats((prev) => ({ ...prev, rolls: prev.rolls + entry.rolls.length }));
    }
  }, []);

  useEffect(() => {
    if (!char) return;
    setLogs([
      {
        id: makeLogId(),
        ts: Date.now(),
        gameClock: new Date().toTimeString().slice(0, 5),
        category: 'system',
        title: `Sẵn sàng · Lực chiến ${(derived?.powerScore ?? 0).toLocaleString()}`,
        summary: '',
        rolls: [],
        tone: 'neutral',
      },
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char?.id]);

  // Dungeon wave spawn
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
        ).enemies ?? [];
    const scaled = generated.map((e) => ({
      ...e,
      maxHp: Math.round(e.maxHp * activeDungeon.enemyHpMult),
      hp: Math.round(e.maxHp * activeDungeon.enemyHpMult),
      atk: Math.round(e.atk * activeDungeon.enemyAtkMult),
      appraised: true,
    }));
    setEnemies(scaled);
    setSelectedEnemyUid(scaled[0]?.uid ?? null);
    setTurnNumber(1);
    setSkillTurnCds([0, 0, 0, 0]);
    setSystemTurnCd(0);
    setLastLootSummary(null);
    appendLog({
      category: 'combat',
      title: `Dungeon ${activeDungeon.rank} · ${activeDungeon.wave}/${activeDungeon.totalWaves}`,
      summary: isBossWave ? 'Thủ lĩnh xuất hiện' : `${scaled.length} mục tiêu`,
      rolls: [],
      tone: isBossWave ? 'danger' : 'warn',
    });
  }, [activeDungeon, char?.currentZone, char?.level, appendLog]);

  // PvP spawn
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
    setLastLootSummary(null);
    appendLog({
      category: 'combat',
      title: `PvP · ${activePvp.opponentName}`,
      summary: `Lv.${activePvp.opponentLevel}`,
      rolls: [],
      tone: 'warn',
    });
  }, [activePvp, appendLog]);

  const useQuickPotion = useCallback((kind: 'hp' | 'mp') => {
    const s = useGameStore.getState();
    const c = s.character;
    if (!c) return;
    const item = c.inventory.find(
      (i) =>
        i.category === 'consumable' &&
        (kind === 'hp' ? Boolean(i.effect?.healHp && i.effect.healHp > 0) : Boolean(i.effect?.healMp && i.effect.healMp > 0))
    );
    if (!item) {
      s.pushToast(kind === 'hp' ? 'Hết đan HP' : 'Hết đan MP', 'Mua ở mục Chợ', 'warn');
      return;
    }
    s.useItem(item.uid);
  }, []);

  const handleQuickRest = useCallback(() => {
    if (!char || !derived) return;
    const now = Date.now();
    if (now < fieldRestCdUntil) {
      const left = Math.ceil((fieldRestCdUntil - now) / 1000);
      store.pushToast('Chưa thể nghỉ tạm', `Chờ ${left}s hoặc vào Quán Trọ Thành Trì để hồi đầy 100%.`, 'warn');
      return;
    }
    const hpGain = Math.max(10, Math.round(derived.maxHp * 0.25));
    const mpGain = Math.max(10, Math.round(derived.maxMp * 0.25));
    const stGain = Math.max(10, Math.round(derived.maxStamina * 0.25));
    store.updateCharacter((prev) => ({
      ...prev,
      hp: Math.min(derived.maxHp, prev.hp + hpGain),
      mp: Math.min(derived.maxMp, prev.mp + mpGain),
      stamina: Math.min(derived.maxStamina, (prev.stamina ?? 0) + stGain),
    }));
    setFieldRestCdUntil(now + 20_000);
    sfx.playSystemDing?.();
    triggerFx({ kind: 'rest', label: '+25% HP/MP/TL' });
    appendLog({ category: 'survival', title: 'Nghỉ tạm dã ngoại (+25%)', summary: 'Vào Quán Trọ Thành Trì để hồi đầy 100%', rolls: [], tone: 'good' });
    store.completeTutorialStep('tut_treat_or_rest');
  }, [char, derived, fieldRestCdUntil, store, triggerFx, appendLog]);

  const handleExplore = useCallback(() => {
    if (!char || !derived || enemies.some((e) => e.hp > 0)) return;
    setLastLootSummary(null);
    const res = rollWildEncounter(char.currentZone, selectedDepth, char.level, false);
    if (res.kind === 'event' && res.event) {
      const fateHit = rollSerendipityFate(char);
      if (fateHit) {
        store.triggerSerendipityFate(fateHit.milestone.id);
        triggerFx({ kind: 'explore', label: 'CƠ DUYÊN!', success: true, isCrit: true });
        const fateRolls = [
          {
            label: 'Cơ duyên kỳ ngộ',
            formula: `1d100 ≤ ${fateHit.chancePct}%`,
            rolled: fateHit.rolled,
            target: fateHit.chancePct,
            success: true,
          },
          ...res.rolls,
        ];
        setLastTelemetry({
          title: `Cơ duyên · ${fateHit.milestone.fateTitle}`,
          summary: `${fateHit.milestone.fateStory} (Mở khóa: ${fateHit.milestone.featureLabel})`,
          rolls: fateRolls,
          tone: 'crit',
        });
        setRollSeq((n) => n + 1);
        appendLog({
          category: 'explore',
          title: `Cơ duyên · ${fateHit.milestone.fateTitle}`,
          summary: `Mở khóa ${fateHit.milestone.featureLabel}`,
          rolls: fateRolls,
          tone: 'crit',
        });
        return;
      }

      const ev = res.event;
      if (ev.goldDelta && ev.goldDelta > 0) store.grantGold(ev.goldDelta, ev.title);
      if (ev.items) ev.items.forEach((it) => store.addItemToInventory(it));
      if (ev.hpDelta) {
        store.updateCharacter((prev) => ({
          ...prev,
          hp: Math.max(1, Math.min(derived.maxHp, prev.hp + ev.hpDelta!)),
        }));
      }
      triggerFx({ kind: 'explore', label: ev.title, success: !(ev.hpDelta && ev.hpDelta < 0) });
      setLastTelemetry({ title: ev.title, summary: ev.desc, rolls: res.rolls, tone: ev.hpDelta && ev.hpDelta < 0 ? 'danger' : 'good' });
      setRollSeq((n) => n + 1);
      appendLog({ category: 'explore', title: ev.title, summary: ev.desc, rolls: res.rolls, tone: ev.hpDelta && ev.hpDelta < 0 ? 'danger' : 'good' });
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
      triggerFx({ kind: 'explore', label: `Gặp ${res.enemies.length} quái` });
      setLastTelemetry({ title: DEPTH_SHORT_LABEL[selectedDepth.id], summary: `${res.enemies.length} quái`, rolls: res.rolls, tone: 'warn' });
      setRollSeq((n) => n + 1);
      sfx.playSystemDing?.();
      appendLog({ category: 'combat', title: `Gặp ${res.enemies.length} quái`, summary: '', rolls: res.rolls, tone: 'warn' });
    }
  }, [char, derived, enemies, selectedDepth, store, triggerFx, appendLog]);

  const handleChallengeZoneBoss = useCallback(() => {
    if (!char || enemies.some((e) => e.hp > 0)) return;
    setLastLootSummary(null);
    const boss = spawnZoneBossEncounter(char.currentZone, char.level);
    setEnemies([boss]);
    setSelectedEnemyUid(boss.uid);
    setTurnNumber(1);
    setDefendBuff(false);
    setShieldHp(0);
    setLastTelemetry({ title: 'Boss vùng', summary: boss.name, rolls: [], tone: 'danger' });
    appendLog({ category: 'combat', title: `Boss · ${boss.name}`, summary: '', rolls: [], tone: 'danger' });
  }, [char, enemies, appendLog]);

  const handleTribulation = useCallback(() => {
    if (!char || enemies.some((e) => e.hp > 0) || !isAwaitingTribulation(char.level, char.exp)) return;
    setLastLootSummary(null);
    const trib = spawnTribulationEncounter(char.level, char.tribulationFails);
    setEnemies([trib]);
    setSelectedEnemyUid(trib.uid);
    setTurnNumber(1);
    setDefendBuff(false);
    setShieldHp(0);
    setSkillTurnCds([0, 0, 0, 0]);
    setSystemTurnCd(0);
    setLastTelemetry({ title: 'Độ kiếp', summary: trib.name, rolls: [], tone: 'danger' });
    appendLog({ category: 'combat', title: trib.name, summary: trib.description, rolls: [], tone: 'danger' });
  }, [char, enemies, appendLog]);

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
      triggerFx({ kind: 'attack', isCrit, label: isCrit ? `BẠO -${dmg}` : `-${dmg}` });
      setLastTelemetry({ title: 'World Boss', summary: `${dmg.toLocaleString()} DMG`, rolls, tone: isCrit ? 'crit' : 'good' });
      setRollSeq((n) => n + 1);
      appendLog({ category: 'combat', title: `World Boss · ${dmg.toLocaleString()} DMG`, summary: '', rolls, tone: isCrit ? 'crit' : 'good' });
    } catch {
      store.pushToast('Lỗi kết nối', 'Thử lại sau', 'warn');
    }
  };

  const processDefeatedEnemies = useCallback(
    (defeated: NumericEnemy[], remainingAlive: NumericEnemy[]) => {
      const s = useGameStore.getState();
      const c = s.character;
      if (!c) return;
      if (defeated.some((d) => d.isTribulation)) {
        s.completeTribulation();
        appendLog({ category: 'system', title: 'Độ kiếp thành công', summary: getRealmName(c.level + 1), rolls: [], tone: 'crit' });
        return;
      }
      let totalExp = 0;
      let totalGold = 0;
      const itemNames: string[] = [];
      const lootRolls: RngRollRecord[] = [];

      for (const d of defeated) {
        totalExp += d.expReward;
        const r = rollEnemyLootDrops(d, selectedDepth.rewardMult, c.baseStats?.luk ?? 10);
        lootRolls.push(...r.rolls);
        for (const entry of r.loot) {
          if (entry.kind === 'gold' && entry.goldAmount) {
            totalGold += entry.goldAmount;
            s.grantGold(entry.goldAmount, 'Chiến lợi phẩm');
          } else if (entry.item) {
            s.addItemToInventory(entry.item);
            itemNames.push(entry.item.name);
          }
        }
      }

      if (totalExp > 0) {
        const expRes = applyExpGain(c.level, c.exp, c.expToNext, totalExp);
        const bossDefeatedCount = defeated.filter((d) => d.isBoss).length;
        s.updateCharacter((prev) => ({
          ...prev,
          level: Math.min(MAX_LEVEL, expRes.level),
          exp: expRes.exp,
          expToNext: expRes.expToNext,
          unspentStatPoints: prev.unspentStatPoints + expRes.gainedLevels * 5,
          skillPoints: (prev.skillPoints ?? 0) + expRes.gainedLevels,
          kills: prev.kills + defeated.length,
          bossKills: (prev.bossKills ?? 0) + bossDefeatedCount,
        }));
        if (expRes.gainedLevels > 0) {
          sfx.playLevelUp?.();
          s.pushToast('Thăng cấp', `Lv.${expRes.level} (+${expRes.gainedLevels * 5} điểm)`, 'system');
        }
      }

      for (const d of defeated) {
        if (d.journeyStageId) s.claimJourneyStage(d.journeyStageId);
      }

      setLastLootSummary({ exp: totalExp, gold: totalGold, items: itemNames });
      setSessionStats((prev) => ({ ...prev, kills: prev.kills + defeated.length }));

      appendLog({
        category: 'loot',
        title: `+${totalExp} EXP · +${totalGold} LT`,
        summary: itemNames.join(', '),
        rolls: lootRolls,
        tone: 'good',
      });

      if (defeated.some((d) => !d.isPvp)) {
        s.progressGuildQuests('kill_monsters', defeated.length, c.currentZone);
        s.progressSystemMission('kills', defeated.length);
        s.completeTutorialStep('tut_first_explore');
        const bossCnt = defeated.filter((d) => d.isBoss).length;
        if (bossCnt > 0) {
          s.progressGuildQuests('kill_boss', bossCnt, c.currentZone);
        }
      }

      if (remainingAlive.length === 0) {
        if (s.activePvp) {
          const wonReward = 120 + (s.activePvp.opponentLevel ?? 1) * 15;
          s.endPvpSession(true, `+${wonReward} LT, +22 Elo`, c.gold + wonReward, c.pvpRating + 22);
        } else if (s.activeDungeon && !s.activeDungeon.cleared) {
          if (s.activeDungeon.wave < s.activeDungeon.totalWaves) {
            s.advanceDungeonWave();
          } else {
            s.claimDungeonBossChest();
            appendLog({ category: 'loot', title: 'Xong Dungeon', summary: 'Đã nhận rương', rolls: [], tone: 'crit' });
          }
        }
      }
    },
    [selectedDepth.rewardMult, appendLog]
  );

  const executeCommand = useCallback(
    (command: PlayerCommandKind, skillSlotIdx?: 0 | 1 | 2 | 3, targetUidOverride?: string) => {
      if (!char || !derived || combatBusy) return;
      const alive = enemies.filter((e) => e.hp > 0);
      if (alive.length === 0) return;

      const skillId = skillSlotIdx !== undefined ? char.equippedSkills[skillSlotIdx] : null;
      const skillDef = skillId ? SKILL_MAP[skillId] ?? null : null;

      const partner = useGameStore.getState().coopPartner;
      const combatDerived = partner
        ? {
            ...derived,
            physAtk: Math.round(derived.physAtk * 1.15),
            magAtk: Math.round(derived.magAtk * 1.15),
            defense: Math.round(derived.defense * 1.15),
          }
        : derived;

      if (command === 'skill') {
        if (skillSlotIdx === undefined || !skillDef) return;
        if (skillTurnCds[skillSlotIdx] > 0) return;
        const prev = computePlayerAttackPreview(char, combatDerived, alive[0], skillDef);
        if (char.mp < prev.mpCost) return store.pushToast('Thiếu MP', `Cần ${prev.mpCost} MP`, 'warn');
        store.completeTutorialStep('tut_use_skill');
        store.progressSystemMission('casts', 1);
      } else if (command === 'system_skill') {
        if (systemTurnCd > 0) return;
        const sysPrev = getSystemSkillPreview(char, combatDerived);
        if (char.mp < sysPrev.mpCost) return store.pushToast('Thiếu MP', `Tuyệt kỹ hệ thống cần ${sysPrev.mpCost} MP`, 'warn');
        store.completeTutorialStep('tut_use_skill');
        store.progressSystemMission('casts', 1);
      }

      setCombatBusy(true);
      const res = resolvePlayerCommand({
        command,
        char,
        derived: combatDerived,
        enemies,
        targetUid: targetUidOverride ?? selectedEnemyUid,
        skillDef,
        stamina: 100,
        isOverloaded: false,
      });

      if (res.didCrit) setSessionStats((p) => ({ ...p, crits: p.crits + 1 }));
      const mpRecover = command === 'defend' ? Math.round(derived.maxMp * 0.14) : 0;
      if (res.playerDelta.hp !== 0 || res.playerDelta.mp !== 0 || mpRecover > 0 || res.capturedPet) {
        store.updateCharacter((prev) => ({
          ...prev,
          hp: Math.max(1, Math.min(derived.maxHp, prev.hp + res.playerDelta.hp)),
          mp: Math.max(0, Math.min(derived.maxMp, prev.mp + res.playerDelta.mp + mpRecover)),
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

      setLastTelemetry({ title: `Lượt ${turnNumber}`, summary: res.logSummary, rolls: res.rolls, tone: res.tone });
      setRollSeq((n) => n + 1);
      appendLog({
        category: command === 'capture' ? 'rng' : 'combat',
        title: `Lượt ${turnNumber}`,
        summary: mpRecover > 0 ? `${res.logSummary} (+${mpRecover} MP)` : res.logSummary,
        rolls: res.rolls,
        tone: res.tone,
      });

      const dmgRoll = res.rolls.find((r) => r.label.includes('Sát thương') || r.label.includes('BẠO KÍCH'));
      const hitLabel =
        command === 'defend'
          ? '+DEF · +MP'
          : command === 'capture'
            ? res.capturedPet
              ? 'BẮT ĐƯỢC'
              : 'TRƯỢT'
            : command === 'system_skill'
              ? `-${res.rolls[0]?.rolled ?? 0}`
              : dmgRoll
                ? `${res.didCrit ? 'BẠO ' : ''}-${dmgRoll.rolled}`
                : res.tone === 'good' && res.playerDelta.shieldHp > 0
                  ? `+${res.playerDelta.shieldHp} KHIÊN`
                  : 'TRƯỢT';

      const baseFx: Omit<ActionVisualEvent, 'id'> =
        command === 'skill'
          ? { kind: 'skill', color: skillDef?.color ?? '#b57a00', isSupport: Boolean(res.playerDelta.shieldHp > 0 && !dmgRoll), isCrit: res.didCrit, label: hitLabel, success: res.tone !== 'warn' }
          : command === 'system_skill'
            ? { kind: 'system', color: '#b57a00', isCrit: true, label: hitLabel }
            : command === 'defend'
              ? { kind: 'defend', label: hitLabel }
              : command === 'capture'
                ? { kind: 'capture', label: hitLabel, success: Boolean(res.capturedPet) }
                : { kind: 'attack', isCrit: res.didCrit, label: hitLabel, success: Boolean(dmgRoll) };

      if (res.escaped) {
        triggerFx({ kind: 'dodge', label: 'RÚT LUI' });
        setEnemies([]);
        setSelectedEnemyUid(null);
        setDefendBuff(false);
        setShieldHp(0);
        setCombatBusy(false);
        if (alive.some((e) => e.isTribulation)) store.failTribulation();
        if (store.activePvp) {
          store.endPvpSession(false, 'Đã rút lui', char.gold, Math.max(800, char.pvpRating - 10));
        }
        return;
      }

      const aliveAfterPlayer = res.enemies.filter((e) => e.hp > 0);
      if (res.defeatedEnemies.length > 0) processDefeatedEnemies(res.defeatedEnemies, aliveAfterPlayer);

      if (aliveAfterPlayer.length === 0) {
        triggerFx(baseFx);
        setEnemies([]);
        setSelectedEnemyUid(null);
        setDefendBuff(false);
        setShieldHp(0);
        setCombatBusy(false);
        return;
      }

      const eTurn = resolveEnemyAndPetTurn({
        char: useGameStore.getState().character ?? char,
        derived: combatDerived,
        enemies: res.enemies,
        defendBuff: defendBuff || res.playerDelta.defendBuff,
        shieldHp: shieldHp + res.playerDelta.shieldHp,
        isNight: false,
      });

      triggerFx({
        ...baseFx,
        subLabel: eTurn.playerHpLoss > 0 ? `-${eTurn.playerHpLoss} HP` : eTurn.dodges > 0 ? 'NÉ' : undefined,
      });

      const defeatedSide = [...eTurn.defeatedByDot, ...eTurn.defeatedByPet];
      const finalAlive = eTurn.enemies.filter((e) => e.hp > 0);
      if (defeatedSide.length > 0) processDefeatedEnemies(defeatedSide, finalAlive);

      if (eTurn.playerHpLoss > 0) {
        const curHpAfter = (useGameStore.getState().character?.hp ?? char.hp) - eTurn.playerHpLoss;
        if (curHpAfter <= 0) {
          if (store.activePvp) {
            store.endPvpSession(false, `Thua ${store.activePvp.opponentName}`, char.gold, Math.max(800, char.pvpRating - 14));
            store.updateCharacter((p) => ({ ...p, hp: Math.max(20, Math.round(derived.maxHp * 0.25)) }));
            setEnemies([]);
            setCombatBusy(false);
            return;
          }
          if (enemies.some((e) => e.isTribulation)) {
            store.failTribulation();
            appendLog({ category: 'system', title: 'Độ kiếp thất bại', summary: '', rolls: [], tone: 'danger' });
            setEnemies([]);
            setSelectedEnemyUid(null);
            setDefendBuff(false);
            setShieldHp(0);
            setCombatBusy(false);
            return;
          }
          const ward = store.tryNearDeathOrRevive('revive');
          if (!ward.triggered) {
            store.markCharacterDead('Gục ngã trong giao tranh');
            setEnemies([]);
            setCombatBusy(false);
            return;
          }
        } else {
          store.updateCharacter((prev) => ({ ...prev, hp: Math.max(1, prev.hp - eTurn.playerHpLoss) }));
        }
      }

      if (eTurn.woundProcs && (eTurn.woundProcs.fracture || eTurn.woundProcs.bleedDelta > 0 || eTurn.woundProcs.infectionDelta > 0 || eTurn.woundProcs.painDelta > 0)) {
        store.applyCombatWounds(eTurn.woundProcs);
      }

      if (eTurn.summaryLines.length > 0) {
        appendLog({
          category: 'combat',
          title: eTurn.summaryLines.join(' · '),
          summary: '',
          rolls: eTurn.rolls,
          tone: eTurn.tone,
        });
      }

      setEnemies(finalAlive);
      setSelectedEnemyUid((prevUid) => (finalAlive.some((e) => e.uid === prevUid) ? prevUid : finalAlive[0]?.uid ?? null));
      setDefendBuff(false);
      setShieldHp(0);
      setSkillTurnCds((prev) => prev.map((v) => Math.max(0, v - 1)) as [number, number, number, number]);
      setSystemTurnCd((v) => Math.max(0, v - 1));
      setTurnNumber((n) => n + 1);
      store.drainActivePetsHunger(1);
      setCombatBusy(false);
    },
    [char, derived, combatBusy, enemies, skillTurnCds, systemTurnCd, selectedEnemyUid, appendLog, turnNumber, defendBuff, shieldHp, processDefeatedEnemies, store, triggerFx]
  );

  const isAdminBypass = Boolean(store.adminBypassGates && authUser?.role === 'admin');
  const autoPilotUnlocked = char ? isFeatureUnlocked(char, 'auto_pilot', isAdminBypass) : false;
  const fishingUnlocked = char ? isFeatureUnlocked(char, 'fishing', isAdminBypass) : false;
  const farmUnlocked = char ? isFeatureUnlocked(char, 'farm', isAdminBypass) : false;
  const craftUnlocked = char ? isFeatureUnlocked(char, 'craft', isAdminBypass) : false;

  // Smart Modular Auto-Pilot Bot loop (ref-stabilized so store re-renders never cancel the timer!)
  const autoStepRef = useRef<() => void>(() => {});
  autoStepRef.current = () => {
    const s = useGameStore.getState();
    const curChar = s.character;
    const curDerived = s.derived;
    if (!curChar || !curDerived) return;
    if (curChar.isDead) {
      setAutoPilot((p) => ({ ...p, enabled: false }));
      setAutoStatus('Đã dừng (nhân vật gục)');
      s.pushToast('Auto-Pilot tạm dừng', 'Nhân vật đã gục', 'warn');
      return;
    }
    if (s.activeModal !== null || combatBusy) return;

    const fishLoc = getFishingLocationForZone(curChar.currentZone);
    const autoFishSt = getDailyAutoFishStatus(curChar.fishing);
    const firstAvailBait = FISHING_BAITS.find((b) => s.countTemplateInInventory(b.templateId) > 0);
    const hasRod = s.countTemplateInInventory('tool_fishing_rod') > 0 || (curChar.fishing?.rodRank ?? 'F') !== 'F';
    const canAutoFish =
      fishingUnlocked &&
      fishLoc.canFish &&
      hasRod &&
      Boolean(firstAvailBait) &&
      autoFishSt.remaining > 0 &&
      (curChar.stamina ?? 0) >= 15;

    const now = Date.now();
    const hasSeedInBag = curChar.inventory.some((i) => i.category === 'seed' && i.quantity > 0);
    const hasHoe = s.countTemplateInInventory('tool_farm_hoe') > 0;
    const hasFarmWork =
      farmUnlocked &&
      (curChar.farm?.plots ?? []).some((p) => {
        if (!p.unlocked) return false;
        if (!p.seedId) return hasSeedInBag && hasHoe;
        return Boolean(p.ready || now >= p.plantedAt + p.growDurationMs || !p.watered);
      });
    const curHpPots = countTemplate(curChar.inventory, (i) => i.category === 'consumable' && Boolean(i.effect?.healHp && i.effect.healHp > 0));
    const curMpPots = countTemplate(curChar.inventory, (i) => i.category === 'consumable' && Boolean(i.effect?.healMp && i.effect.healMp > 0));
    const canAutoCraft = craftUnlocked && s.countTemplateInInventory('mat_thao_duoc') >= 2 && curHpPots < 5;
    const hasTradeItems = curChar.inventory.some((i) => i.category === 'fish' || i.category === 'crop');

    const decision = decideAutoPilotAction({
      config: autoPilot,
      char: curChar,
      derived: curDerived,
      enemies,
      skillTurnCds,
      systemTurnCd,
      hpPotCount: curHpPots,
      mpPotCount: curMpPots,
      inPvp: Boolean(s.activePvp),
      inDungeon: Boolean(s.activeDungeon && !s.activeDungeon.cleared),
      canAutoFish,
      hasFarmWork,
      canAutoCraft,
      hasTradeItems,
    });
    setAutoStatus(decision.reason);
    if (decision.kind !== 'idle') {
      setAutoActionCount((n) => n + 1);
    }
    if (decision.kind === 'idle') {
      // STRICT ANTI-AFK: automatically switch Auto-Pilot OFF after battle ends
      setAutoPilot((p) => ({ ...p, enabled: false }));
      setAutoStatus('Xong trận — tự bấm Dò tìm thủ công');
      return;
    }
    if (decision.kind === 'rest') handleQuickRest();
    else if (decision.kind === 'explore') handleExplore();
    else if (decision.kind === 'boss') handleChallengeZoneBoss();
    else if (decision.kind === 'auto_fish') {
      const spot = fishLoc.allowedSpotIds[0] ?? 'spot_hub_lake';
      const caught = s.completeFishingCatch({
        spotId: spot,
        mode: 'bait',
        baitId: firstAvailBait?.templateId ?? 'bait_worm',
        lureId: null,
        manualBonus: false,
      });
      const rolled = caught ? 1 + Math.floor(Math.random() * 70) : 71 + Math.floor(Math.random() * 30);
      setLastTelemetry({
        title: caught ? `Auto Câu cá · ${caught.fishName}` : 'Auto Câu cá trượt',
        summary: caught ? `Còn ${Math.max(0, autoFishSt.remaining - 1)}/50 lượt tự động hôm nay` : 'Cá thoát câu',
        rolls: [{ label: 'Tự động câu (1d100)', formula: '1d100 ≤ 70%', rolled, target: 70, success: Boolean(caught) }],
        tone: caught ? 'good' : 'warn',
      });
      setRollSeq((n) => n + 1);
      appendLog({
        category: 'loot',
        title: caught ? `Auto Câu · ${caught.fishName}` : 'Auto Câu trượt',
        summary: `Lượt ${autoFishSt.used + 1}/50 hôm nay`,
        rolls: [],
        tone: caught ? 'good' : 'warn',
      });
    } else if (decision.kind === 'auto_farm') {
      const msg = s.runAutoFarmStep();
      if (msg) {
        triggerFx({ kind: 'explore', label: msg, success: true });
        appendLog({ category: 'survival', title: `Auto Trồng · ${msg}`, summary: '', rolls: [], tone: 'good' });
      }
    } else if (decision.kind === 'auto_craft') {
      const msg = s.runAutoCraftStep();
      if (msg) {
        triggerFx({ kind: 'rest', label: msg });
        appendLog({ category: 'survival', title: `Auto Chế · ${msg}`, summary: '', rolls: [], tone: 'good' });
      }
    } else if (decision.kind === 'auto_trade') {
      const msg = s.runAutoTradeStep();
      if (msg) {
        triggerFx({ kind: 'explore', label: msg, success: true });
        appendLog({ category: 'loot', title: `Auto Bán · ${msg}`, summary: 'Chợ Đen 0% thuế', rolls: [], tone: 'good' });
      }
    } else if (decision.kind === 'potion_hp') useQuickPotion('hp');
    else if (decision.kind === 'potion_mp') useQuickPotion('mp');
    else if (decision.kind === 'command') {
      if (decision.targetUid) setSelectedEnemyUid(decision.targetUid);
      executeCommand(decision.command, decision.skillSlot, decision.targetUid);
    }
  };

  useEffect(() => {
    if (!autoPilot.enabled || !autoPilotUnlocked || !char?.id || char?.isDead) return;
    if (activeModal !== null || combatBusy) return;
    const delay = AUTO_PILOT_DELAY_MS[autoPilot.speed];
    const timer = window.setTimeout(() => {
      autoStepRef.current();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [
    autoPilot.enabled,
    autoPilot.speed,
    autoPilotUnlocked,
    activeModal,
    combatBusy,
    char?.id,
    char?.isDead,
    enemies,
    turnNumber,
    autoActionCount,
  ]);

  const modalFeatureMap: Partial<Record<Exclude<ModalId, null>, FeatureUnlockId>> = useMemo(
    () => ({
      fishing: 'fishing',
      farm: 'farm',
      pets: 'pets',
      craft: 'craft',
      rift: 'rift',
      pvp: 'pvp',
      faction: 'faction',
    }),
    []
  );

  const navigate = useCallback((id: ModalId) => {
    if (id !== null && char) {
      const reqFeature = modalFeatureMap[id];
      if (reqFeature && !isFeatureUnlocked(char, reqFeature, isAdminBypass)) {
        const labelMap: Partial<Record<Exclude<ModalId, null>, string>> = {
          fishing: 'Câu cá',
          farm: 'Trồng trọt',
          pets: 'Thú cưng',
          craft: 'Chế tạo',
          rift: 'Bản đồ & Phó bản',
          pvp: 'Đấu trường PvP',
          faction: 'Bang hội & Thành trì',
        };
        setLockedNotice({
          label: labelMap[id] ?? 'Tính năng',
          guide: getLockedFeatureUnlockGuide(char, reqFeature),
        });
        store.setActiveModal(null);
        return;
      }
    }
    setLockedNotice(null);
    store.setActiveModal(id);
  }, [store, char, modalFeatureMap, isAdminBypass]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const tag = el?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement)?.isContentEditable) return;
      if (e.key === 'F1') { e.preventDefault(); store.toggleHotkeysModal(); return; }
      if (e.key === 'F8') {
        e.preventDefault();
        if (!autoPilotUnlocked) {
          store.pushToast('Auto-Pilot chưa mở khóa', char ? getLockedFeatureUnlockGuide(char, 'auto_pilot') : '', 'warn');
          navigate('progress');
          return;
        }
        setAutoPilot((p) => ({ ...p, enabled: !p.enabled }));
        return;
      }
      if (e.key === 'F9' && authUser?.role === 'admin') { e.preventDefault(); navigate(activeModal === 'admin' ? null : 'admin'); return; }
      if (e.key === 'Escape') {
        if (drawerOpenLg) return setDrawerOpenLg(false);
        if (activeModal) navigate(null);
        return;
      }
      const k = e.key.toLowerCase();
      if (k === '1') return useQuickPotion('hp');
      if (k === '2') return useQuickPotion('mp');
      if (k === 'i') return navigate('inventory');
      if (k === 'h') return navigate('system');
      if (k === 'b') return navigate('rift');
      if (k === 'p') return navigate('pets');
      if (k === 'g') return navigate('farm');
      if (k === 'k') return navigate('craft');
      if (k === 'm') return navigate('market');
      if (k === 'v') return navigate('pvp');
      if (k === 'n') return navigate('fishing');
      if (activeModal !== null) return;
      if (k === 'a') executeCommand('basic_attack');
      else if (k === 'q') executeCommand('skill', 0);
      else if (k === 'e') executeCommand('skill', 1);
      else if (k === 'r') executeCommand('skill', 2);
      else if (k === 't') executeCommand('skill', 3);
      else if (k === 'z') executeCommand('system_skill');
      else if (k === 'd') executeCommand('defend');
      else if (k === 'c') {
        if (char && isFeatureUnlocked(char, 'pets', isAdminBypass)) {
          executeCommand('capture');
        } else {
          store.pushToast('Ngự thú chưa mở khóa', char ? getLockedFeatureUnlockGuide(char, 'pets') : '', 'warn');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, authUser?.role, autoPilotUnlocked, char, drawerOpenLg, executeCommand, isAdminBypass, navigate, store, useQuickPotion]);

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    wsClient.send({ type: 'chat:send', text: chatText.trim() });
    setChatText('');
  };

  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [activeModal]);

  if (!char || !derived) return null;

  const sysDef = SYSTEM_MAP[char.systemId];
  const targetEnemy = enemies.find((e) => e.uid === selectedEnemyUid) ?? enemies[0] ?? null;
  const effectiveDerived = coopPartner
    ? {
        ...derived,
        physAtk: Math.round(derived.physAtk * 1.15),
        magAtk: Math.round(derived.magAtk * 1.15),
        defense: Math.round(derived.defense * 1.15),
      }
    : derived;
  const basicPreview = computePlayerAttackPreview(char, effectiveDerived, targetEnemy, null);
  const pct = (v: number, m: number) => Math.max(0, Math.min(100, (v / Math.max(1, m)) * 100));
  const aliveCount = enemies.filter((e) => e.hp > 0).length;
  const inBattle = aliveCount > 0;
  const primaryGaugeRoll = lastTelemetry?.rolls.find((r) => r.formula.includes('1d100')) ?? null;
  const activePetsCount = char.pets.filter((p) => p.active).length;
  const petsUnlocked = isFeatureUnlocked(char, 'pets', isAdminBypass);
  const injury = getPlayerInjuryPenalties(char);
  const sysSkillPreview = getSystemSkillPreview(char, derived);
  const totalInt = Math.round((char.baseStats?.int ?? 10) + (char.allocatedStats?.int ?? 0) + (char.permBonusStats?.int ?? 0));
  const totalAgi = Math.round((char.baseStats?.agi ?? 10) + (char.allocatedStats?.agi ?? 0) + (char.permBonusStats?.agi ?? 0));
  const totalLuk = Math.round((char.baseStats?.luk ?? 10) + (char.allocatedStats?.luk ?? 0) + (char.permBonusStats?.luk ?? 0));
  const bandageCount = countTemplate(char.inventory, (i) => i.templateId === 'bandage_cloth');
  const detoxCount = countTemplate(char.inventory, (i) => i.templateId === 'pot_detox');
  const treatLabel = bandageCount > 0 ? 'Sơ cứu (Băng)' : detoxCount > 0 ? 'Sơ cứu (Đan)' : 'Sơ cứu (25 LT)';

  const liveFleePct = Math.min(
    92,
    Math.max(8, Math.round(52 + totalAgi * 0.65 - injury.fleePenaltyPct))
  );
  const liveDodgePct = Math.max(3, Math.round(derived.dodgeRate * 100) - injury.dodgePenaltyPct);
  const maxStamina = Math.round(derived.maxStamina ?? 100);
  const curStamina = Math.round(char.stamina ?? maxStamina);
  const readyMilestoneCount = PROGRESSION_MILESTONES.filter(
    (m) => getMilestoneStatus(char, m.id, isAdminBypass).ready
  ).length;
  const nextMilestone = getNextActiveMilestone(char, isAdminBypass);

  const currentCitadel = getCitadelForZone(char.currentZone);
  const autoWinEstimate = estimateAutoCombatWinChance({
    char,
    derived: effectiveDerived,
    enemies,
    config: autoPilot,
    hpPotCount,
  });

  const navGroups: Array<{ title: string; short: string; items: NavItemDef[] }> = [
    {
      title: 'Chiến đấu',
      short: 'Đánh',
      items: [
        { id: null, label: 'Chiến đấu', icon: <Swords className="h-4 w-4 stroke-2" /> },
        { id: 'pvp', label: 'Đấu trường PvP', icon: <Trophy className="h-4 w-4 stroke-2" /> },
      ],
    },
    {
      title: 'Nhân vật',
      short: 'Nhân vật',
      items: [
        { id: 'inventory', label: 'Nhân vật', icon: <Backpack className="h-4 w-4 stroke-2" /> },
        { id: 'system', label: 'Hệ thống', icon: <Sparkles className="h-4 w-4 stroke-2" /> },
        { id: 'progress', label: 'Tiến trình', icon: <Flag className="h-4 w-4 stroke-2" /> },
      ],
    },
    {
      title: 'Thế giới',
      short: 'Thế giới',
      items: [
        { id: 'rift', label: 'Bản đồ', icon: <Compass className="h-4 w-4 stroke-2" /> },
        { id: 'city', label: 'Thành trì', icon: <Building2 className="h-4 w-4 stroke-2" /> },
        { id: 'expedition', label: 'Thám hiểm đội', icon: <Users className="h-4 w-4 stroke-2" /> },
      ],
    },
    {
      title: 'Nghề nghiệp',
      short: 'Nghề',
      items: [
        { id: 'pets', label: 'Thú cưng', icon: <PawPrint className="h-4 w-4 stroke-2" /> },
        { id: 'farm', label: 'Trồng trọt', icon: <Sprout className="h-4 w-4 stroke-2" /> },
        { id: 'craft', label: 'Chế tạo', icon: <Hammer className="h-4 w-4 stroke-2" /> },
        { id: 'fishing', label: 'Câu cá', icon: <Fish className="h-4 w-4 stroke-2" /> },
      ],
    },
    {
      title: 'Giao thương',
      short: 'Chợ',
      items: [
        { id: 'market', label: 'Chợ giao dịch', icon: <Store className="h-4 w-4 stroke-2" /> },
      ],
    },
    {
      title: 'Xã hội',
      short: 'Xã hội',
      items: [
        { id: 'guild', label: 'Nhiệm vụ', icon: <ScrollText className="h-4 w-4 stroke-2" /> },
        { id: 'faction', label: 'Bang hội', icon: <Building2 className="h-4 w-4 stroke-2" /> },
        { id: 'leaderboard', label: 'Bảng xếp hạng', icon: <Crown className="h-4 w-4 stroke-2" /> },
        ...(authUser?.role === 'admin'
          ? [{ id: 'admin' as ModalId, label: 'Quản trị', icon: <Wrench className="h-4 w-4 stroke-2" /> }]
          : []),
      ],
    },
  ];

  const isRiskyAutoContext =
    selectedDepth.id === 'deep_wild' ||
    selectedDepth.id === 'abyss' ||
    (ZONES[char.currentZone]?.baseThreat ?? 1) >= 1.5 ||
    (inBattle && autoWinEstimate.winChancePct < 55);

  const recommendedGuideAction: { label: string; hint: string; modal: ModalId } =
    readyMilestoneCount > 0
      ? { label: 'Mở Tiến trình', hint: `Có ${readyMilestoneCount} mốc tiến trình đã sẵn sàng nhận thưởng và mở khóa tính năng.`, modal: 'progress' }
      : char.unspentStatPoints > 0
        ? { label: 'Cộng chỉ số', hint: `Bạn còn ${char.unspentStatPoints} điểm thuộc tính tự do chưa phân bổ.`, modal: 'inventory' }
        : (char.kills ?? 0) === 0
          ? { label: 'Vào Chiến đấu', hint: 'Bấm Dò tìm (1d100) để gặp trận quái đầu tiên và nhận EXP + Linh Thạch.', modal: null }
          : { label: 'Xem Nhiệm vụ', hint: 'Mở Công hội để nhận nhiệm vụ tân thủ hoặc nhiệm vụ ngày tăng tiến độ.', modal: 'guild' };

  const renderBadge = (id: ModalId) => {
    if (id !== null) {
      const reqFeature = modalFeatureMap[id];
      if (reqFeature && !isFeatureUnlocked(char, reqFeature, isAdminBypass)) {
        return <Lock className="h-3.5 w-3.5 text-ink-3" aria-label="Chưa mở" />;
      }
    }
    if (id === 'progress' && readyMilestoneCount > 0) {
      return <span className="rounded-full bg-gold px-1.5 text-2xs font-semibold text-ink">{readyMilestoneCount}</span>;
    }
    if (id === 'inventory' && char.unspentStatPoints > 0) {
      return <span className="rounded-full bg-gold px-1.5 text-2xs font-semibold text-ink">+{char.unspentStatPoints}</span>;
    }
    if (id === null && inBattle) {
      return <span className="h-2.5 w-2.5 rounded-full bg-cinnabar" aria-label="Đang giao chiến" />;
    }
    return null;
  };

  const isItemLocked = (id: ModalId): boolean => {
    const req = id !== null ? modalFeatureMap[id] : undefined;
    return Boolean(req && !isFeatureUnlocked(char, req, isAdminBypass));
  };
  const activeGroup = navGroups.find((g) => g.items.some((i) => i.id === activeModal)) ?? navGroups[0];
  const onHome = activeModal === null && !lockedNotice;

  const openGroup = (group: (typeof navGroups)[number]) => {
    const first = group.items.find((i) => !isItemLocked(i.id)) ?? group.items[0];
    navigate(first.id);
  };

  const vitals = [
    { key: 'hp', label: 'Máu', cur: Math.round(char.hp), max: Math.round(derived.maxHp), fill: '#ef5b4c' },
    { key: 'mp', label: 'Mana', cur: Math.round(char.mp), max: Math.round(derived.maxMp), fill: '#57b3e6' },
    { key: 'tl', label: 'Thể lực', cur: curStamina, max: maxStamina, fill: '#5cc48d' },
  ];

  const tabCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
      active ? 'bg-azure text-white' : 'text-ink-2 hover:bg-azure-wash'
    }`;

  const quickPotions = (
    <>
      <button
        type="button"
        onClick={() => useQuickPotion('hp')}
        disabled={hpPotCount === 0}
        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs disabled:opacity-50 cursor-pointer"
      >
        <FlaskConical className="h-4 w-4 stroke-2 text-cinnabar" aria-hidden="true" />
        Hồi máu <span className="font-mono-num text-ink-3">{hpPotCount}</span>
        <span className="sys-keycap max-lg:hidden">1</span>
      </button>
      <button
        type="button"
        onClick={() => useQuickPotion('mp')}
        disabled={mpPotCount === 0}
        className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs disabled:opacity-50 cursor-pointer"
      >
        <FlaskConical className="h-4 w-4 stroke-2 text-azure" aria-hidden="true" />
        Hồi mana <span className="font-mono-num text-ink-3">{mpPotCount}</span>
        <span className="sys-keycap max-lg:hidden">2</span>
      </button>
    </>
  );

  const injuryNotice = injury.activeLabels.length > 0 && (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-cinnabar-wash px-4 py-2.5">
      <div className="flex min-w-0 items-start gap-2 text-xs text-cinnabar-ink">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <ul className="space-y-0.5">
          {injury.activeLabels.map((lbl) => (
            <li key={lbl.id}>
              <b className="font-semibold">{lbl.label}:</b> {lbl.penalty}
            </li>
          ))}
        </ul>
      </div>
      <button
        type="button"
        onClick={() => {
          store.treatPlayerInjuries();
          store.completeTutorialStep('tut_treat_or_rest');
        }}
        className="lg-btn-ghost rounded-md px-3 py-1.5 text-xs cursor-pointer"
      >
        {treatLabel}
      </button>
    </div>
  );

  const autoPilotStrip = !autoPilotUnlocked ? (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-2xs text-ink-3">
      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Tự động đánh chưa mở. {getLockedFeatureUnlockGuide(char, 'auto_pilot')}</span>
      <button type="button" onClick={() => navigate('progress')} className="font-semibold text-azure-ink underline underline-offset-2 cursor-pointer">
        Xem tiến trình
      </button>
    </p>
  ) : (
    <section aria-label="Tự động đánh" className={`flex flex-wrap items-center gap-2 rounded-md px-3 py-2 ${autoPilot.enabled ? 'bg-jade-wash' : 'bg-panel'}`}>
      <button
        type="button"
        aria-pressed={autoPilot.enabled}
        onClick={() => setAutoPilot((p) => ({ ...p, enabled: !p.enabled }))}
        className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
          autoPilot.enabled ? 'bg-jade text-white hover:bg-jade-2' : 'lg-btn-ghost'
        }`}
      >
        {autoPilot.enabled ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Bot className="h-4 w-4 text-azure" aria-hidden="true" />}
        {autoPilot.enabled ? 'Dừng tự động' : 'Tự động đánh'}
        <span className="sys-keycap max-lg:hidden">F8</span>
      </button>
      <div className="inline-flex gap-0.5 rounded-sm bg-raise p-0.5">
        {([1, 2, 3] as AutoPilotSpeed[]).map((spd) => (
          <button
            key={spd}
            type="button"
            aria-pressed={autoPilot.speed === spd}
            onClick={() => setAutoPilot((p) => ({ ...p, speed: spd }))}
            className={`rounded-sm px-2.5 py-1 text-xs font-semibold cursor-pointer ${autoPilot.speed === spd ? 'bg-azure text-white' : 'text-ink-2'}`}
          >
            {spd}x
          </button>
        ))}
      </div>
      {([
        { key: 'useSkills', label: 'Dùng chiêu' },
        { key: 'autoCapture', label: 'Bắt thú' },
        { key: 'autoFleeLowHp', label: 'Chạy khi yếu máu' },
      ] as const).map((opt) => (
        <label key={opt.key} className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-2">
          <input
            type="checkbox"
            className="h-4 w-4 accent-azure"
            checked={autoPilot[opt.key]}
            onChange={() => setAutoPilot((p) => ({ ...p, [opt.key]: !p[opt.key] }))}
          />
          {opt.label}
        </label>
      ))}
      <span className="ml-auto text-2xs text-ink-3">
        {autoPilot.enabled ? (
          <>{autoStatus || 'Đang hỗ trợ'}, {autoActionCount} lượt</>
        ) : inBattle ? (
          <span title={autoWinEstimate.hint} className={isRiskyAutoContext ? 'font-semibold text-cinnabar-ink' : undefined}>
            Tỉ lệ thắng {autoWinEstimate.winChancePct}% ({autoWinEstimate.verdict})
          </span>
        ) : (
          'Chỉ hỗ trợ khi đang trong trận'
        )}
      </span>
    </section>
  );

  const hazard = getZoneEnvironmentHazard(char.currentZone);
  const chip = 'inline-flex items-center gap-1.5 rounded-md bg-panel px-2.5 py-1.5 text-xs font-semibold text-ink shadow-[0_2px_0_rgba(13,63,95,0.25)]';

  const sceneHeader = (
    <section aria-label="Khu vực hiện tại" className={`relative ${inBattle ? 'h-[210px] sm:h-[clamp(216px,33dvh,360px)]' : 'h-[210px] sm:h-[clamp(232px,40dvh,420px)]'} w-full shrink-0 overflow-hidden bg-azure-wash`}>
      <ActionStage
        zoneId={char.currentZone}
        avatar={char.avatar}
        activePetsCount={activePetsCount}
        enemies={enemies}
        selectedEnemyUid={selectedEnemyUid}
        depthLabel={DEPTH_SHORT_LABEL[selectedDepth.id]}
        actionFx={actionFx}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-start justify-between gap-3 px-4 pt-3 lg:px-6 lg:pt-4">
          <div className="min-w-0">
            <h1 className="scene-title font-display text-[clamp(1.5rem,3.4vw,2.75rem)] leading-none text-azure-deep">
              {ZONES[char.currentZone]?.name ?? 'Đại Lục Vạn Giới'}
            </h1>
            <div className="pointer-events-auto mt-2 flex flex-wrap items-center gap-1.5 max-sm:hidden">
              {nextMilestone && (
                <button
                  type="button"
                  onClick={() => (nextMilestone.status.ready ? store.claimProgressionMilestone(nextMilestone.def.id) : navigate('progress'))}
                  className={`${chip} cursor-pointer ${nextMilestone.status.ready ? '!bg-gold' : 'hover:bg-azure-wash'}`}
                >
                  <Flag className="h-4 w-4 shrink-0 text-cinnabar" aria-hidden="true" />
                  <span className="max-w-[240px] truncate">{nextMilestone.status.ready ? `Nhận thưởng: ${nextMilestone.def.title}` : nextMilestone.def.title}</span>
                  <span className="font-mono-num text-ink-3">{nextMilestone.status.current}/{nextMilestone.status.target}</span>
                </button>
              )}
              {hazard && (
                <span title={hazard.counterHint} className={`${chip} text-cinnabar-ink`}>
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {hazard.label}: {hazard.summary}
                </span>
              )}
              {coopPartner && <span className={`${chip} text-jade-ink`}>Cùng {coopPartner.name}, sức mạnh +15%</span>}
            </div>
          </div>
          <div className="pointer-events-auto flex gap-1.5">
            <button type="button" onClick={() => navigate('city')} className={`${chip} cursor-pointer hover:bg-azure-wash`}>
              <Building2 className="h-4 w-4 text-azure" aria-hidden="true" />
              {currentCitadel.shortName}
            </button>
            <button type="button" onClick={() => navigate('rift')} className={`${chip} cursor-pointer hover:bg-azure-wash`}>
              <Compass className="h-4 w-4 text-azure" aria-hidden="true" />
              <span className="max-sm:hidden">Đổi vùng</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );

  const commandCls =
    'flex min-h-[62px] flex-col justify-center rounded-md px-3 py-2 text-left cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 disabled:saturate-50';
  const canParryHeavy = enemies.some((e) => e.hp > 0 && (e.intent === 'heavy' || e.intent === 'charge'));
  const capturePct = targetEnemy
    ? Math.min(92, Math.max(8, Math.round((targetEnemy.captureBaseRate + (1 - targetEnemy.hp / Math.max(1, targetEnemy.maxHp)) * 0.45 + (derived.captureBonus ?? 0)) * 100)))
    : 0;

  const battlePanel = (
    <section aria-label="Giao chiến" className="space-y-3 rounded-lg bg-panel p-3 sm:p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-display text-xl">
          {activePvp ? 'Đấu trường' : activeDungeon ? `Phó bản hạng ${activeDungeon.rank}` : 'Giao chiến'}, lượt {turnNumber}
        </h2>
        <span className="text-xs text-ink-3">{aliveCount} đối thủ</span>
      </div>

      <div className={`grid gap-2 ${enemies.length >= 3 ? 'md:grid-cols-3' : enemies.length === 2 ? 'md:grid-cols-2' : ''}`}>
        {enemies.map((e) => {
          const selected = targetEnemy?.uid === e.uid;
          return (
            <button
              key={e.uid}
              type="button"
              aria-pressed={selected}
              onClick={() => setSelectedEnemyUid(e.uid)}
              className={`space-y-1.5 rounded-md px-3 py-2.5 text-left cursor-pointer ${
                selected ? 'bg-cinnabar-wash ring-2 ring-cinnabar' : 'bg-well hover:bg-raise'
              } ${e.hp <= 0 ? 'opacity-50' : ''}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-sm font-semibold">{e.name}</span>
                <RankBadge rank={e.rank} size="sm" />
              </span>
              <span className="block h-3 overflow-hidden rounded-full bg-white ring-1 ring-line-2">
                <span className="block h-full bg-cinnabar transition-[width] duration-200" style={{ width: `${pct(e.hp, e.maxHp)}%` }} />
              </span>
              <span className="flex flex-wrap items-center justify-between gap-x-3 text-2xs text-ink-2">
                <span className="font-mono-num">
                  Cấp {e.level}, máu {Math.round(e.hp).toLocaleString()}/{Math.round(e.maxHp).toLocaleString()}, công {e.atk}, thủ {e.def}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-cinnabar-ink">
                  <IntentIcon kind={e.intent} />
                  Sắp: {ENEMY_INTENT_META[e.intent].label}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {lastTelemetry && (
        primaryGaugeRoll ? <DiceRollSpinner roll={primaryGaugeRoll} rollKey={rollSeq} /> : <p className="text-xs text-ink-2">{lastTelemetry.summary}</p>
      )}

      <div className="grid grid-cols-2 gap-2 pb-1 sm:grid-cols-4">
        <button type="button" onClick={() => executeCommand('basic_attack')} disabled={combatBusy} className={`btn-seal ${commandCls}`}>
          <span className="flex w-full items-center justify-between text-sm">Đánh <span className="sys-keycap max-lg:hidden">A</span></span>
          <span className="font-mono-num text-2xs font-normal">Trúng {basicPreview.hitChancePct}%, {basicPreview.minDmg}–{basicPreview.maxDmg}</span>
        </button>
        <button
          type="button"
          onClick={() => executeCommand('defend')}
          disabled={combatBusy}
          title={canParryHeavy ? 'Địch sắp tung đòn nặng. Thủ lúc này sẽ đỡ hoàn hảo và phản kích.' : 'Tăng thủ, né đòn và hồi mana'}
          className={`${canParryHeavy ? 'bg-gold text-ink shadow-[0_3px_0_var(--color-gold-2)]' : 'lg-btn-ghost'} ${commandCls}`}
        >
          <span className="flex w-full items-center justify-between text-sm font-semibold">Thủ <span className="sys-keycap max-lg:hidden">D</span></span>
          <span className="text-2xs font-normal">{canParryHeavy ? 'Phản kích ngay' : 'Tăng thủ, hồi mana'}</span>
        </button>
        <button
          type="button"
          onClick={() => executeCommand('capture')}
          disabled={combatBusy || !petsUnlocked || !targetEnemy || Boolean(targetEnemy.isPvp)}
          className={`lg-btn-ghost ${commandCls}`}
        >
          <span className="flex w-full items-center justify-between text-sm">Bắt thú <span className="sys-keycap max-lg:hidden">C</span></span>
          <span className="text-2xs font-normal text-ink-3">
            {!petsUnlocked ? 'Chưa mở Ngự thú' : targetEnemy?.isPvp ? 'Không bắt được người' : targetEnemy ? `Cơ hội ${capturePct}%` : 'Chưa chọn đối thủ'}
          </span>
        </button>
        <button type="button" onClick={() => executeCommand('flee')} disabled={combatBusy} className={`lg-btn-ghost ${commandCls}`}>
          <span className="text-sm">Chạy</span>
          <span className={`text-2xs font-normal ${injury.fleePenaltyPct > 0 ? 'text-cinnabar-ink' : 'text-ink-3'}`}>
            Cơ hội {liveFleePct}%{injury.fleePenaltyPct > 0 ? `, chấn thương trừ ${injury.fleePenaltyPct}%` : ''}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {(['Q', 'E', 'R', 'T'] as const).map((keyCap, idx) => {
          const slotIdx = idx as 0 | 1 | 2 | 3;
          const skId = char.equippedSkills[slotIdx];
          const sk = skId ? SKILL_MAP[skId] : null;
          const cd = skillTurnCds[slotIdx];
          const preview = sk ? computePlayerAttackPreview(char, effectiveDerived, targetEnemy, sk) : null;
          const lowMp = Boolean(sk && preview && char.mp < preview.mpCost);
          return (
            <button
              key={keyCap}
              type="button"
              onClick={() => executeCommand('skill', slotIdx)}
              disabled={!sk || cd > 0 || lowMp || combatBusy}
              className={`bg-azure-wash hover:bg-[#c8dfee] ${commandCls}`}
            >
              <span className="flex w-full items-start justify-between gap-1 text-xs font-semibold leading-snug text-azure-deep">
                {sk ? sk.name : 'Ô chiêu trống'} <span className="sys-keycap max-lg:hidden">{keyCap}</span>
              </span>
              <span className={`font-mono-num text-2xs ${lowMp ? 'text-cinnabar-ink' : 'text-ink-2'}`}>
                {!sk || !preview
                  ? 'Gắn ở mục Nhân vật'
                  : cd > 0
                    ? `Hồi chiêu ${cd} lượt`
                    : lowMp
                      ? `Thiếu mana, cần ${preview.mpCost}`
                      : preview.isSupport
                        ? `Hỗ trợ, ${preview.mpCost} mana`
                        : `${preview.minDmg}–${preview.maxDmg}, ${preview.mpCost} mana`}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => executeCommand('system_skill')}
          disabled={combatBusy || systemTurnCd > 0 || char.mp < sysSkillPreview.mpCost}
          title={`Tuyệt kỹ hệ thống: ${sysSkillPreview.mpCost} mana, hồi chiêu ${sysSkillPreview.cdTurns} lượt, hồi ${sysSkillPreview.healAmt} máu`}
          className={`bg-gold-wash hover:bg-[#f9e4a8] max-sm:col-span-2 ${commandCls}`}
        >
          <span className="flex w-full items-start justify-between gap-1 text-xs font-semibold leading-snug text-gold-ink">
            {sysDef?.activeSkillName ?? 'Hệ thống'} <span className="sys-keycap max-lg:hidden">Z</span>
          </span>
          <span className="font-mono-num text-2xs text-ink-2">
            {systemTurnCd > 0
              ? `Hồi chiêu ${systemTurnCd} lượt`
              : char.mp < sysSkillPreview.mpCost
                ? `Thiếu mana, cần ${sysSkillPreview.mpCost}`
                : `${sysSkillPreview.mpCost} mana, hồi chiêu ${sysSkillPreview.cdTurns} lượt`}
          </span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">{quickPotions}</div>
    </section>
  );

  const explorePanel = (
    <section aria-label="Thám hiểm" className="space-y-4 rounded-lg bg-panel p-4">
      <JourneyCard char={char} onTribulation={handleTribulation} onOpenMap={() => navigate('rift')} />

      {/* Đường đi từ gần tới xa: chọn một chặng rồi dò tìm */}
      <div role="radiogroup" aria-label="Chọn độ sâu thám hiểm" className="relative grid grid-cols-4 gap-1">
        <div className="absolute inset-x-[12.5%] top-[17px] border-t-[3px] border-dotted border-line-2" aria-hidden="true" />
        {WILD_DEPTH_TIERS.map((d) => {
          const active = selectedDepthId === d.id;
          const gate = isDepthTierUnlocked(char, d.id, isAdminBypass);
          return (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={!gate.unlocked}
              onClick={() => setSelectedDepthId(d.id)}
              className="group relative flex flex-col items-center gap-1 rounded-md px-1 pb-1.5 text-center cursor-pointer disabled:cursor-not-allowed"
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full border-[3px] ${
                  active
                    ? 'border-cinnabar bg-cinnabar text-white'
                    : gate.unlocked
                      ? 'border-azure bg-panel text-azure group-hover:bg-azure-wash'
                      : 'border-line-2 bg-raise text-ink-3'
                }`}
              >
                {!gate.unlocked ? <Lock className="h-4 w-4" aria-hidden="true" /> : active ? <MapPin className="h-5 w-5" aria-hidden="true" /> : <Footprints className="h-4 w-4" aria-hidden="true" />}
              </span>
              <span className={`text-xs font-semibold sm:text-sm ${active ? 'text-cinnabar-ink' : gate.unlocked ? 'text-ink' : 'text-ink-3'}`}>{DEPTH_SHORT_LABEL[d.id]}</span>
              <span className="text-2xs leading-tight text-ink-3">
                {gate.unlocked ? `Hạng ${d.rankRange}, thưởng x${d.rewardMult.toFixed(1)}` : gate.reason}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pb-1">
        <button type="button" onClick={handleExplore} className="btn-seal inline-flex h-12 items-center justify-center gap-2 rounded-md px-7 text-base cursor-pointer max-sm:w-full">
          <Dices className="h-5 w-5" aria-hidden="true" />
          Dò tìm
        </button>
        <button type="button" onClick={handleChallengeZoneBoss} className="lg-btn-primary inline-flex h-11 items-center gap-2 rounded-md px-4 text-sm cursor-pointer max-sm:flex-1 max-sm:justify-center">
          <Crown className="h-4 w-4" aria-hidden="true" />
          Boss vùng
        </button>
        {worldBoss && worldBoss.hp > 0 && (
          <button type="button" onClick={handleHitWorldBoss} className="lg-btn-ghost inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-md px-4 text-sm cursor-pointer max-sm:flex-1 max-sm:justify-center">
            <Flame className="h-4 w-4 text-cinnabar" aria-hidden="true" />
            Boss thế giới <span className="max-sm:hidden font-mono-num text-xs font-normal text-ink-3">{Math.round(worldBoss.hp).toLocaleString()}</span>
          </button>
        )}
        <span className="hidden flex-1 xl:block" />
        <button
          type="button"
          onClick={handleQuickRest}
          title="Nghỉ tạm hồi 25% máu, mana và thể lực. Vào quán trọ trong thành để hồi đầy."
          className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs cursor-pointer"
        >
          <Heart className="h-4 w-4 text-jade" aria-hidden="true" />
          Nghỉ, hồi 25%
        </button>
        {quickPotions}
      </div>

      {lastLootSummary ? (
        <p className="rounded-md bg-jade-wash px-4 py-2.5 text-xs text-jade-ink">
          <b className="font-semibold">Thắng trận.</b> Nhận {lastLootSummary.exp} kinh nghiệm và {lastLootSummary.gold} linh thạch
          {lastLootSummary.items.length > 0 && <>, kèm {lastLootSummary.items.join(', ')}</>}.
        </p>
      ) : (
        lastTelemetry && (
          <div className="space-y-2 rounded-md bg-well px-4 py-2.5">
            <p className="text-xs font-semibold">{lastTelemetry.title}</p>
            {primaryGaugeRoll && <DiceRollSpinner roll={primaryGaugeRoll} rollKey={rollSeq} />}
          </div>
        )
      )}
    </section>
  );

  const statRows: Array<[string, string]> = [
    ['Lực chiến', derived.powerScore.toLocaleString()],
    ['Công', String(Math.round(effectiveDerived.physAtk * injury.atkMult))],
    ['Thủ', String(Math.round(effectiveDerived.defense))],
    ['Trí tuệ', String(totalInt)],
    ['Nhanh nhẹn', String(totalAgi)],
    ['May mắn', String(totalLuk)],
    ['Đánh trúng', `${basicPreview.hitChancePct}%`],
    ['Bạo kích', `${Math.round(derived.critRate * 100)}%`],
    ['Né tránh', `${liveDodgePct}%`],
  ];

  const sidePanel = (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg bg-panel">
      <div className="flex shrink-0 items-center gap-1 border-b border-line p-2">
        <button type="button" onClick={() => setRightTab('log')} className={tabCls(rightTab === 'log')}>Nhật ký</button>
        <button type="button" onClick={() => setRightTab('chat')} className={tabCls(rightTab === 'chat')}>
          Trò chuyện <span className="font-mono-num font-normal">{Math.max(1, onlinePlayers.length)}</span>
        </button>
        <button type="button" onClick={() => setRightTab('stats')} className={tabCls(rightTab === 'stats')}>Chỉ số</button>
        {drawerOpenLg && (
          <button type="button" onClick={() => setDrawerOpenLg(false)} aria-label="Đóng bảng nhật ký" className="ml-auto rounded-sm p-1.5 text-ink-2 hover:bg-raise cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {rightTab === 'stats' ? (
        <dl className="overflow-y-auto px-4 py-2 text-xs">
          {statRows.map(([k, v]) => (
            <div key={k} className="flex justify-between border-b border-line py-1.5 last:border-0">
              <dt className="text-ink-2">{k}</dt>
              <dd className="font-mono-num font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      ) : rightTab === 'log' ? (
        <>
          <ol className="min-h-0 flex-1 overflow-y-auto px-4 py-1">
            {logs.length === 0 && <li className="py-4 text-xs text-ink-3">Chưa có gì xảy ra. Bấm Dò tìm để lên đường.</li>}
            {logs.map((entry) => {
              const dotCls =
                entry.tone === 'crit' ? 'bg-gold' : entry.tone === 'danger' ? 'bg-cinnabar' : entry.tone === 'good' ? 'bg-jade' : 'bg-line-2';
              const isExpanded = Boolean(expandedLogIds[entry.id]);
              return (
                <li key={entry.id} className="border-b border-line py-2 text-xs last:border-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-start gap-2 font-semibold leading-snug">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${dotCls}`} />
                      {entry.title}
                    </span>
                    <span className="font-mono-num shrink-0 text-2xs text-ink-3">{entry.gameClock}</span>
                  </div>
                  {entry.summary && <p className="mt-0.5 pl-4 text-2xs text-ink-2">{entry.summary}</p>}
                  {entry.rolls.length > 0 && (
                    <div className="pl-4">
                      <button
                        type="button"
                        onClick={() => setExpandedLogIds((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))}
                        aria-expanded={isExpanded}
                        className="inline-flex items-center gap-1 text-2xs font-semibold text-azure-ink cursor-pointer hover:underline"
                      >
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        {isExpanded ? 'Ẩn xúc xắc' : `Xem ${entry.rolls.length} lần tung`}
                      </button>
                      {isExpanded && (
                        <div className="mt-1 space-y-0.5 text-2xs">
                          {entry.rolls.map((r, i) => (
                            <div key={i} className="flex flex-wrap justify-between gap-x-2">
                              <span className="text-ink-2">{r.label}</span>
                              <span className={`font-mono-num ${r.success === true ? 'text-jade-ink' : r.success === false ? 'text-cinnabar-ink' : 'text-gold-ink'}`}>
                                {r.rolled} ({r.formula})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="flex shrink-0 items-center justify-between border-t border-line px-4 py-2 text-2xs text-ink-2">
            <span className="font-mono-num">Tung {sessionStats.rolls}, bạo kích {sessionStats.crits}, hạ {sessionStats.kills}</span>
            <button type="button" onClick={() => setLogs([])} className="font-semibold text-azure-ink hover:underline cursor-pointer">Xóa</button>
          </div>
        </>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3 text-xs">
            {worldChat.length === 0 ? (
              <p className="text-ink-3">Chưa có ai nói gì. Bạn mở lời trước nhé.</p>
            ) : (
              worldChat.map((m) => (
                <p key={m.id} className="leading-snug">
                  <span className="font-semibold text-azure-ink">{m.sender}: </span>
                  {m.text}
                </p>
              ))
            )}
          </div>
          <form onSubmit={sendChat} className="flex shrink-0 gap-2 border-t border-line p-2">
            <input
              id="world-chat-input"
              aria-label="Tin nhắn"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn cho mọi người"
              className="lg-input min-w-0 flex-1 rounded-md px-3 py-2 text-xs"
            />
            <button type="submit" aria-label="Gửi" className="lg-btn-primary rounded-md px-3 cursor-pointer">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );

  const iconBtn = 'inline-flex h-10 w-10 items-center justify-center rounded-md text-white/85 hover:bg-white/15 hover:text-white cursor-pointer focus-visible:outline-gold';

  return (
    <div className="flex min-h-dvh w-full flex-col bg-page text-ink lg:h-dvh lg:overflow-hidden">
      <header className="sticky top-0 z-30 shrink-0 bg-azure-deep text-white lg:static">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-5 gap-y-1.5 px-3 pt-2 lg:flex-nowrap lg:px-6">
          <button type="button" onClick={() => navigate('inventory')} className="flex min-w-0 items-center gap-2.5 text-left cursor-pointer">
            <svg viewBox="-27 -90 54 54" className="h-11 w-11 shrink-0 rounded-full border-2 border-gold bg-[#a9d3d6]" aria-hidden="true">
              <HeroSprite avatar={char.avatar} activePetsCount={0} />
            </svg>
            <span className="min-w-0">
              <span className="block truncate text-base font-semibold leading-tight">{char.name}</span>
              <span className="block truncate text-2xs text-white/80">Cấp {char.level}, {getRealmName(char.level)}</span>
            </span>
          </button>

          <div className="order-last grid w-full grid-cols-3 gap-2.5 pb-2 lg:order-none lg:max-w-[520px] lg:flex-1 lg:gap-4 lg:pb-0">
            {vitals.map((v) => (
              <div key={v.key} role="meter" aria-label={v.label} aria-valuenow={v.cur} aria-valuemin={0} aria-valuemax={v.max}>
                <div className="flex justify-between text-2xs leading-tight">
                  <span className="font-semibold">{v.label}</span>
                  <span className="font-mono-num">{v.cur}<span className="text-white/70">/{v.max}</span></span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-black/35">
                  <div className="h-full rounded-full transition-[width] duration-200" style={{ width: `${pct(v.cur, v.max)}%`, backgroundColor: v.fill }} />
                </div>
              </div>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-0.5">
            <span className="mr-1"><CurrencyBadge amount={char.gold} compact /></span>
            {autoPilot.enabled && (
              <button type="button" onClick={() => setAutoPilot((p) => ({ ...p, enabled: false }))} title="Dừng tự động đánh" className="mr-1 rounded-full bg-jade px-2.5 py-1 text-2xs font-semibold cursor-pointer">
                Tự động {autoPilot.speed}x{activeModal !== null && ', tạm dừng'}
              </button>
            )}
            {!onHome && (
              <button type="button" onClick={() => setDrawerOpenLg((v) => !v)} aria-label="Nhật ký và trò chuyện" title="Nhật ký và trò chuyện" aria-expanded={drawerOpenLg} className={iconBtn}>
                <MessageSquare className="h-5 w-5" />
              </button>
            )}
            <button type="button" onClick={() => setGuideOpen(true)} aria-label="Hướng dẫn" title="Hướng dẫn" className={`${iconBtn} ${onHome ? '' : 'max-sm:hidden'}`}>
              <BookOpen className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => store.toggleMute()} aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'} title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'} className={`${iconBtn} max-sm:hidden`}>
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
            <button type="button" onClick={() => store.logoutCharacter()} aria-label="Đổi nhân vật" title="Đổi nhân vật" className={iconBtn}>
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>

        <nav aria-label="Khu vực chính" className="mx-auto mt-2 hidden max-w-[1440px] gap-1 px-6 lg:flex">
          {navGroups.map((g) => {
            const active = g === activeGroup;
            return (
              <button
                key={g.title}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => openGroup(g)}
                className={`font-display inline-flex items-center gap-2 rounded-t-md px-5 pb-1.5 pt-2 text-[17px] cursor-pointer ${
                  active ? 'bg-panel text-azure-deep' : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {g.title}
                {!active && g.items.map((i) => (i.id === 'inventory' || i.id === 'progress' || i.id === null ? <React.Fragment key={String(i.id)}>{renderBadge(i.id)}</React.Fragment> : null))}
              </button>
            );
          })}
        </nav>
      </header>

      <nav aria-label="Điều hướng chính" className="shrink-0 border-b border-line bg-panel">
        <div className="mx-auto flex max-w-[1440px] gap-1 overflow-x-auto px-3 py-1.5 lg:px-6">
          {activeGroup.items.map((item) => {
            const locked = isItemLocked(item.id);
            const active = !lockedNotice ? activeModal === item.id : lockedNotice.label === item.label;
            return (
              <button
                key={String(item.id)}
                type="button"
                aria-current={active ? 'page' : undefined}
                title={locked && item.id !== null ? getLockedFeatureUnlockGuide(char, modalFeatureMap[item.id]!) : undefined}
                onClick={() => navigate(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold cursor-pointer ${
                  active ? 'bg-azure-wash text-azure-deep' : locked ? 'text-ink-3 hover:bg-well' : 'text-ink-2 hover:bg-well hover:text-ink'
                }`}
              >
                {item.icon}
                {item.label}
                {renderBadge(item.id)}
              </button>
            );
          })}
        </div>
      </nav>

      {incomingExpeditionInvite && (
        <div className="shrink-0 bg-jade-wash px-4 py-2">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-jade-ink">
              <b>{incomingExpeditionInvite.fromName}</b> mời bạn tham gia <b>{incomingExpeditionInvite.expeditionName}</b> ({incomingExpeditionInvite.zoneName})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  store.setPendingJoinExpeditionId(incomingExpeditionInvite.roomId);
                  store.setIncomingExpeditionInvite(null);
                  navigate('expedition');
                }}
                className="lg-btn-primary rounded-md px-3 py-1.5 cursor-pointer"
              >
                Tham gia
              </button>
              <button type="button" onClick={() => store.setIncomingExpeditionInvite(null)} className="lg-btn-ghost rounded-md px-3 py-1.5 cursor-pointer">
                Từ chối
              </button>
            </div>
          </div>
        </div>
      )}

      {((globalBanner && globalBanner.expiresAt > Date.now()) || pvpResultBanner) && (
        <div role="status" className="shrink-0 bg-gold-wash px-4 py-2">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 text-xs">
            {globalBanner && globalBanner.expiresAt > Date.now() ? (
              <>
                <span className="truncate text-gold-ink"><b className="font-semibold">{globalBanner.title}</b> {globalBanner.message}</span>
                <button type="button" aria-label="Đóng thông báo" onClick={() => store.clearGlobalBanner()} className="p-1 cursor-pointer"><X className="h-4 w-4" /></button>
              </>
            ) : pvpResultBanner ? (
              <>
                <span className={pvpResultBanner.won ? 'text-jade-ink' : 'text-cinnabar-ink'}>{pvpResultBanner.text}</span>
                <button type="button" aria-label="Đóng thông báo" onClick={() => store.clearPvpResultBanner()} className="p-1 cursor-pointer"><X className="h-4 w-4" /></button>
              </>
            ) : null}
          </div>
        </div>
      )}

      <main ref={mainRef} className="relative min-h-0 flex-1 pb-20 lg:overflow-y-auto lg:pb-0">
        {onHome ? (
          <>
            {sceneHeader}
            <div className="mx-auto grid max-w-[1440px] gap-3 px-3 py-3 lg:grid-cols-[minmax(0,1fr)_330px] lg:px-6">
              <div className="min-w-0 space-y-3">
                {injuryNotice}
                {inBattle ? battlePanel : explorePanel}
                {autoPilotStrip}
              </div>
              <div className="relative h-[360px] lg:h-auto lg:min-h-[300px]">
                <div className="h-full lg:absolute lg:inset-0">{sidePanel}</div>
              </div>
            </div>
          </>
        ) : (
          <div className="mx-auto max-w-[1180px] px-3 py-3 lg:px-6 lg:py-5">
            {lockedNotice ? (
              <LockedFeatureCard
                featureName={lockedNotice.label}
                requirementText={lockedNotice.guide}
                onGoProgression={() => {
                  setLockedNotice(null);
                  store.setActiveModal('progress');
                }}
                onBackCombat={() => {
                  setLockedNotice(null);
                  store.setActiveModal(null);
                }}
              />
            ) : (
              activeModal !== null && renderPage(activeModal)
            )}
          </div>
        )}
      </main>

      {drawerOpenLg && !onHome && (
        <div className="fixed bottom-[68px] right-0 top-[120px] z-20 w-[min(360px,100vw)] p-2 drop-shadow-xl lg:bottom-0 sys-toast-in">{sidePanel}</div>
      )}

      <nav aria-label="Khu vực" className="fixed inset-x-0 bottom-0 z-30 flex bg-azure-deep pb-[env(safe-area-inset-bottom)] lg:hidden">
        {navGroups.map((g) => {
          const active = g === activeGroup;
          return (
            <button
              key={g.title}
              type="button"
              aria-current={active ? 'true' : undefined}
              onClick={() => openGroup(g)}
              className={`relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-1 text-2xs font-semibold cursor-pointer [&_svg]:h-5 [&_svg]:w-5 ${
                active ? 'bg-panel text-azure-deep' : 'text-white/85'
              }`}
            >
              {g.items[0].icon}
              {g.short}
            </button>
          );
        })}
      </nav>

      <div aria-live="polite" className="pointer-events-none fixed bottom-20 right-4 z-40 flex w-[calc(100vw-2rem)] max-w-xs flex-col gap-2 sm:w-80 lg:bottom-4">
        {toasts.slice(0, 3).map((t) => (
          <div key={t.id} className="sys-toast-in pointer-events-auto flex items-start justify-between gap-2 rounded-md bg-azure-deep px-4 py-3 text-xs text-white">
            <div className="min-w-0">
              <div className="font-semibold">{t.title}</div>
              {t.body && <div className="text-2xs text-white/85">{t.body}</div>}
            </div>
            <button type="button" onClick={() => store.dismissToast(t.id)} aria-label="Đóng" className="shrink-0 cursor-pointer text-white/80 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <BeginnerGuide
        open={guideOpen}
        onClose={handleCloseGuide}
        recommendedAction={recommendedGuideAction}
        onJumpModal={(m) => {
          handleCloseGuide(true);
          navigate(m);
        }}
      />
    </div>
  );
};
