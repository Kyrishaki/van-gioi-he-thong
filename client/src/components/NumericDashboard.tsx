import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  LayoutGrid,
  Lock,
  LogOut,
  MessageSquare,
  Pause,
  PawPrint,
  Play,
  ScrollText,
  Send,
  Shield,
  Sparkles,
  Sprout,
  Stethoscope,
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
  isDepthTierUnlocked,
  isFeatureUnlocked,
  PROGRESSION_MILESTONES,
  rollSerendipityFate,
} from '../../../shared/milestones';
import type { FeatureUnlockId } from '../../../shared/types';
import { applyExpGain, computeNextLevelExp, MAX_LEVEL } from '../../../shared/stats';
import { SYSTEM_MAP } from '../../../shared/systems';
import { ZONES } from '../../../shared/zones';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';
import { type ModalId, useGameStore } from '../store/useGameStore';
import { RankBadge } from './RankBadge';
import { ActionStage, type ActionVisualEvent } from './ActionStage';
import { BeginnerGuide } from './BeginnerGuide';
import { OnboardingTour } from './OnboardingTour';
import { NextStepCard } from './NextStepCard';
import { LockedFeatureCard } from './UiStates';
import { useLayoutMode } from '../utils/useLayoutMode';
import { CurrencyBadge } from './CurrencyBadge';
import { DiceRollSpinner } from './DiceRollSpinner';

type RightTab = 'log' | 'chat';
type MobileTab = 'play' | 'menu' | 'log';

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

function stripEmoji(text: string): string {
  return text.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, '').trim();
}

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
  const cls = 'h-3.5 w-3.5 stroke-[1.5]';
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
  const [mobileTab, setMobileTab] = useState<MobileTab>('play');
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
  const [tourOpen, setTourOpen] = useState(false);
  const [showLockedNav, setShowLockedNav] = useState(false);
  const layout = useLayoutMode();
  const [lockedNotice, setLockedNotice] = useState<{ label: string; guide: string } | null>(null);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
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

  // Tutorial steps that depend on character state rather than on one action.
  // Checking state also completes them for characters created before this existed.
  const autoPilotEarned = Boolean(char?.progression?.unlockedFeatures.includes('auto_pilot'));
  const canGraduate = Boolean(char && (char.level >= 3 || (char.kills ?? 0) >= 10));
  useEffect(() => {
    if (!char?.id) return;
    const s = useGameStore.getState();
    if (autoPilotEarned) s.completeTutorialStep('tut_progression_c1');
    if (canGraduate) s.completeTutorialStep('tut_rest_graduate');
  }, [char?.id, autoPilotEarned, canGraduate]);

  // Hands-on tour for a brand-new character (same key as the old guide, so nobody sees it twice)
  useEffect(() => {
    setTourOpen(false);
    if (!char) return;
    let seen: string | null = null;
    try {
      seen = localStorage.getItem(`vg_guide_seen_v1:${char.id}`);
    } catch {
      // ignore storage errors
    }
    if (!seen && char.level <= 1 && (char.kills ?? 0) === 0) setTourOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [char?.id]);

  const handleFinishTour = (completed: boolean) => {
    setTourOpen(false);
    if (char) {
      try {
        localStorage.setItem(`vg_guide_seen_v1:${char.id}`, '1');
      } catch {
        // ignore storage errors
      }
    }
    if (!completed) store.pushToast('Đã bỏ qua hướng dẫn', 'Mở lại bất cứ lúc nào ở nút Hướng dẫn.', 'system');
  };

  const handleCloseGuide = useCallback(() => setGuideOpen(false), []);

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
    setMobileTab('play');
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
    setMobileTab('play');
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
    let res = rollWildEncounter(char.currentZone, selectedDepth, char.level, false);
    if (tourOpen) {
      // The guided first fight must be a fight, against one weak enemy
      const isGentle = () => res.enemies?.length === 1 && res.enemies[0].rank === 'F';
      for (let i = 0; i < 80 && !isGentle(); i++) {
        const retry = rollWildEncounter(char.currentZone, WILD_DEPTH_TIERS[0], char.level, false);
        if (retry.enemies?.length) res = retry;
      }
    }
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
  }, [char, derived, enemies, selectedDepth, store, triggerFx, appendLog, tourOpen]);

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
        const expRes = applyExpGain(c.level, c.exp, c.expToNext || computeNextLevelExp(c.level), totalExp);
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
          ? { kind: 'skill', color: skillDef?.color ?? '#d4a853', isSupport: Boolean(res.playerDelta.shieldHp > 0 && !dmgRoll), isCrit: res.didCrit, label: hitLabel, success: res.tone !== 'warn' }
          : command === 'system_skill'
            ? { kind: 'system', color: '#d4a853', isCrit: true, label: hitLabel }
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
        setMobileTab('play');
        return;
      }
    }
    setLockedNotice(null);
    store.setActiveModal(id);
    setMobileTab('play');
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
  const unlockedFeatureCount = PROGRESSION_MILESTONES.filter(
    (m) => getMilestoneStatus(char, m.id, isAdminBypass).unlocked
  ).length;

  const currentCitadel = getCitadelForZone(char.currentZone);
  const autoWinEstimate = estimateAutoCombatWinChance({
    char,
    derived: effectiveDerived,
    enemies,
    config: autoPilot,
    hpPotCount,
  });

  const expTarget = char.expToNext || computeNextLevelExp(char.level);
  const headerBtn =
    'inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] px-2.5 text-[11px] font-medium text-[#d6cfc3] hover:border-[#d4a853]/50 hover:text-[#f4f2ee] cursor-pointer lg:h-8 lg:min-w-8';
  const ic = 'h-4 w-4 stroke-[1.5]';
  const allNavGroups: Array<{ title: string; items: NavItemDef[] }> = [
    {
      title: 'Phiêu lưu',
      items: [
        { id: null, label: 'Chiến đấu', icon: <Swords className={ic} /> },
        { id: 'city', label: 'Thành trì', icon: <Building2 className={ic} /> },
        { id: 'rift', label: 'Bản đồ', icon: <Compass className={ic} /> },
        { id: 'expedition', label: 'Thám hiểm đội', icon: <Users className={ic} /> },
        { id: 'pvp', label: 'Đấu trường PvP', icon: <Trophy className={ic} /> },
      ],
    },
    {
      title: 'Nhân vật',
      items: [
        { id: 'inventory', label: 'Nhân vật', icon: <Backpack className={ic} /> },
        { id: 'system', label: 'Hệ thống', icon: <Sparkles className={ic} /> },
        { id: 'pets', label: 'Thú cưng', icon: <PawPrint className={ic} /> },
      ],
    },
    {
      title: 'Mục tiêu',
      items: [
        { id: 'guild', label: 'Nhiệm vụ', icon: <ScrollText className={ic} /> },
        { id: 'progress', label: 'Tiến trình', icon: <Flag className={ic} /> },
      ],
    },
    {
      title: 'Nghề và chợ',
      items: [
        { id: 'market', label: 'Chợ giao dịch', icon: <Store className={ic} /> },
        { id: 'craft', label: 'Chế tạo', icon: <Hammer className={ic} /> },
        { id: 'fishing', label: 'Câu cá', icon: <Fish className={ic} /> },
        { id: 'farm', label: 'Trồng trọt', icon: <Sprout className={ic} /> },
      ],
    },
    {
      title: 'Cộng đồng',
      items: [
        { id: 'faction', label: 'Bang hội', icon: <Shield className={ic} /> },
        { id: 'leaderboard', label: 'Bảng xếp hạng', icon: <Crown className={ic} /> },
        ...(authUser?.role === 'admin'
          ? [{ id: 'admin' as ModalId, label: 'Quản trị', icon: <Wrench className={ic} /> }]
          : []),
      ],
    },
  ];
  const isNavLocked = (id: ModalId): boolean => {
    const req = id !== null ? modalFeatureMap[id] : undefined;
    return Boolean(req && !isFeatureUnlocked(char, req, isAdminBypass));
  };
  const lockedNavItems = allNavGroups.flatMap((g) => g.items.filter((i) => isNavLocked(i.id)));
  const navGroups = allNavGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => !isNavLocked(i.id)) }))
    .filter((g) => g.items.length > 0);
  const claimableTutorialCount = (char.tutorial?.completedIds ?? []).filter(
    (id) => !(char.tutorial?.claimedIds ?? []).includes(id)
  ).length;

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
        return <Lock className="h-3.5 w-3.5 text-[#9c968c]" />;
      }
    }
    if (id === 'progress') {
      if (readyMilestoneCount > 0) {
        return <span className="rounded bg-[#d4a853] px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-[#12100e]">+{readyMilestoneCount}</span>;
      }
      return <span className="font-mono-num text-[11px] text-[#9c968c]">{unlockedFeatureCount}/{PROGRESSION_MILESTONES.length}</span>;
    }
    if (id === 'guild' && claimableTutorialCount > 0) {
      return <span className="rounded bg-[#d4a853] px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-[#12100e]">+{claimableTutorialCount}</span>;
    }
    if (id === 'inventory' && char.unspentStatPoints > 0) {
      return <span className="font-mono-num text-[11px] text-[#d4a853]">+{char.unspentStatPoints}</span>;
    }
    if (id === 'pets') {
      return <span className="font-mono-num text-[11px] text-[#9c968c]">{activePetsCount}/{derived.maxActivePets}</span>;
    }
    if (id === null && inBattle) {
      return <span className="h-1.5 w-1.5 rounded-full bg-[#dc4c4c]" />;
    }
    return null;
  };

  const renderBar = (label: string, cur: number, max: number, color: string) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#b5b0a6]">{label}</span>
        <span className="font-mono-num text-[#f4f2ee]">
          {Math.round(cur).toLocaleString()}
          <span className="text-[#9c968c]">/{Math.round(max).toLocaleString()}</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-[4px] bg-[#0f0f11]">
        <div className="h-full rounded-[4px]" style={{ width: `${pct(cur, max)}%`, backgroundColor: color }} />
      </div>
    </div>
  );

  const renderNavItem = (item: NavItemDef) => {
    const locked = isNavLocked(item.id);
    const active = !lockedNotice && activeModal === item.id;
    return (
      <button
        key={item.id ?? 'home'}
        data-tour={`nav-${item.id ?? 'home'}`}
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() => navigate(item.id)}
        className={`flex h-10 w-full items-center justify-between rounded-[7px] px-2 text-xs font-medium transition-colors cursor-pointer lg:h-8 ${
          active
            ? 'bg-[#26221a] text-[#f4f2ee]'
            : locked
              ? 'text-[#a39d93] hover:bg-[#1a1a1e] hover:text-[#e0dbd2]'
              : 'text-[#d6cfc3] hover:bg-[#1a1a1e] hover:text-[#f4f2ee]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className={`shrink-0 ${active ? 'text-[#d4a853]' : 'text-[#b0a89b]'}`}>{item.icon}</span>
          <span className="truncate">{item.label}</span>
        </span>
        <span className="shrink-0">{renderBadge(item.id)}</span>
      </button>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-2">
      <nav aria-label="Điều hướng chính" className="space-y-2.5">
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-0.5">
            <div className="px-2 pb-0.5 text-[11px] font-medium text-[#b0a89b]">{group.title}</div>
            {group.items.map((item) => renderNavItem(item))}
          </div>
        ))}
        {lockedNavItems.length > 0 && (
          <div className="space-y-0.5">
            <button
              type="button"
              aria-expanded={showLockedNav}
              onClick={() => setShowLockedNav((v) => !v)}
              className="flex h-10 w-full items-center justify-between rounded-[7px] px-2 text-xs text-[#a39d93] hover:bg-[#1a1a1e] hover:text-[#e0dbd2] cursor-pointer lg:h-8"
            >
              <span className="flex items-center gap-2">
                <Lock className="h-4 w-4 stroke-[1.5]" />
                <span>Chưa mở khóa ({lockedNavItems.length})</span>
              </span>
              {showLockedNav ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {showLockedNav && lockedNavItems.map((item) => renderNavItem(item))}
          </div>
        )}
      </nav>

      {/* Character Stats & Active Injuries Card */}
      <div className="rounded-[9px] border border-[rgba(244,242,238,0.08)] bg-[#141417] p-2.5 text-[11px] space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-medium text-[#9c968c]">
          <span>Chỉ số nhân vật</span>
          <span className="font-mono-num text-[#d4a853]">LC {derived.powerScore.toLocaleString()}</span>
        </div>
        <div className="space-y-0.5 font-mono-num">
          <div className="flex justify-between">
            <span className="font-sans text-[#9c968c]">ATK / DEF</span>
            <span className="text-[#f4f2ee]">
              {Math.round(effectiveDerived.physAtk * injury.atkMult)} / {Math.round(effectiveDerived.defense)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="font-sans text-[#9c968c]">INT / AGI / LUK</span>
            <span className="text-[#e0dbd2]">
              {totalInt} / {totalAgi} / {totalLuk}
            </span>
          </div>
          <div className="flex justify-between items-center gap-1 whitespace-nowrap">
            <span className="font-sans text-[#9c968c] text-[11px]">Trúng/Bạo/Né</span>
            <span className="text-[#3ea875] text-[11px]">
              {basicPreview.hitChancePct}%·{Math.round(derived.critRate * 100)}%·{liveDodgePct}%
            </span>
          </div>
        </div>

        <div className="border-t border-[rgba(244,242,238,0.07)] pt-1.5 space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9c968c]">
              <Stethoscope className="h-3 w-3 text-[#d4a853]" />
              <span>Chấn thương</span>
            </span>
            {injury.activeLabels.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  store.treatPlayerInjuries();
                  store.completeTutorialStep('tut_treat_or_rest');
                }}
                className="rounded-[5px] border border-[#3ea875]/45 bg-[#121e18] px-1.5 py-0.5 text-[11px] font-medium text-[#3ea875] hover:bg-[#17281f] cursor-pointer whitespace-nowrap"
              >
                {treatLabel}
              </button>
            )}
          </div>
          {injury.activeLabels.length === 0 ? (
            <div className="rounded-[6px] border border-[#3ea875]/25 bg-[#121c17] px-2 py-1 text-[11px] text-[#3ea875]">
              Thể trạng ổn định
            </div>
          ) : (
            <div className="space-y-1">
              {injury.activeLabels.map((lbl) => (
                <div
                  key={lbl.id}
                  className={`flex items-start gap-1.5 rounded-[6px] border px-2 py-1 text-[11px] ${
                    lbl.severity === 'danger'
                      ? 'border-[#dc4c4c]/40 bg-[#201214] text-[#fca5a5]'
                      : 'border-[#d4a853]/40 bg-[#201c13] text-[#f0cb78]'
                  }`}
                >
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  <div className="min-w-0 leading-tight">
                    <div className="font-semibold truncate">{lbl.label}</div>
                    <div className="text-[11px] opacity-85">{lbl.penalty}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const combatHomeContent = (
    <div className="space-y-2.5">
      {!inBattle && (
        <>
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#161619] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h1 className="text-sm font-semibold text-[#f4f2ee] shrink-0">
            {ZONES[char.currentZone]?.name ?? 'Đại Lục Vạn Giới'}
          </h1>
          {(() => {
            const hz = getZoneEnvironmentHazard(char.currentZone);
            return hz ? (
              <span
                title={`${hz.label}: ${hz.summary}. ${hz.counterHint}`}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[#e5484d]/40 bg-[#231416] px-2 py-0.5 text-[11px] font-medium text-[#f2a3a6] cursor-help"
              >
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{hz.label} ({hz.summary})</span>
              </span>
            ) : null;
          })()}
        </div>
        <div className="flex items-center flex-wrap gap-1.5">
          {coopPartner && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-[6px] border border-[#3ea875]/40 bg-[#121e18] px-2 py-1 text-[11px] font-medium text-[#3ea875]">
              Đội: {coopPartner.name} (+15%)
            </span>
          )}
          <button
            onClick={() => navigate('city')}
            className="inline-flex items-center gap-1 rounded-[7px] border border-[#d4a853]/40 bg-[#201d17] min-h-9 px-2.5 text-[11px] lg:min-h-8 font-medium text-[#d4a853] hover:bg-[#2a251c] cursor-pointer"
          >
            <Building2 className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>{currentCitadel.shortName}</span>
          </button>
          <button
            data-tour="rest"
            onClick={handleQuickRest}
            title="Nghỉ tạm dã ngoại chỉ hồi +25% HP/MP/TL (CD 20s). Vào Quán Trọ Thành Trì để hồi đầy 100%."
            className="inline-flex items-center gap-1 rounded-[7px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] min-h-9 px-2.5 text-[11px] lg:min-h-8 font-medium text-[#f4f2ee] hover:border-[#3ea875]/60 cursor-pointer"
          >
            <Heart className="h-3.5 w-3.5 stroke-[1.5] text-[#3ea875]" />
            <span>Nghỉ +25%</span>
          </button>
          <button
            onClick={() => navigate('rift')}
            className="inline-flex items-center gap-1 rounded-[7px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] min-h-9 px-2.5 text-[11px] lg:min-h-8 font-medium text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Đổi vùng</span>
          </button>
        </div>
      </section>

      <NextStepCard
        char={char}
        maxHp={derived.maxHp}
        innFee={currentCitadel.innFee}
        bypassGates={isAdminBypass}
        onNavigate={navigate}
        onRestInn={() => store.restAtCitadelInn(currentCitadel.innFee)}
        onRestField={handleQuickRest}
        onClaimTutorial={store.claimTutorialReward}
        onClaimMilestone={store.claimProgressionMilestone}
        onOpenGuide={() => setGuideOpen(true)}
      />
        </>
      )}

      {autoPilotUnlocked && (
      <section className={`flex flex-wrap items-center justify-between gap-2 rounded-[10px] border px-3 py-1.5 transition-colors ${
        autoPilot.enabled
          ? 'border-[#3ea875]/45 bg-[#121916]'
          : 'border-[rgba(244,242,238,0.08)] bg-[#161619]'
      }`}>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setAutoPilot((p) => ({ ...p, enabled: !p.enabled }))}
            className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              autoPilot.enabled
                ? 'bg-[#3ea875] text-[#0c120f] hover:bg-[#4ec088]'
                : 'border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] text-[#f4f2ee] hover:border-[#d4a853]/60'
            }`}
          >
            {autoPilot.enabled ? <Pause className="h-3.5 w-3.5 stroke-[2]" /> : <Bot className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />}
            <span>{autoPilot.enabled ? 'Auto-Pilot: BẬT' : 'Auto-Pilot: TẮT'}</span>
            <span className={`rounded px-1 py-0.5 text-[11px] font-mono-num ${
              autoPilot.enabled ? 'bg-black/20 text-[#0c120f]' : 'bg-[#2a2a30] text-[#b5b0a6]'
            }`}>F8</span>
          </button>

          <div className="inline-flex rounded-[7px] bg-[#0f0f11] p-0.5 border border-[rgba(244,242,238,0.08)]">
            {([1, 2, 3] as AutoPilotSpeed[]).map((spd) => (
              <button
                key={spd}
                onClick={() => setAutoPilot((p) => ({ ...p, speed: spd }))}
                className={`rounded-[5px] px-2 py-1 text-[11px] font-mono-num font-medium cursor-pointer ${
                  autoPilot.speed === spd
                    ? 'bg-[#26262b] text-[#d4a853]'
                    : 'text-[#9c968c] hover:text-[#f4f2ee]'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {([
              { key: 'useSkills', label: 'Chiêu' },
              { key: 'autoCapture', label: 'Bắt thú' },
              { key: 'autoFleeLowHp', label: 'An toàn' },
            ] as const).map((opt) => {
              const active = autoPilot[opt.key];
              return (
                <button
                  key={opt.key}
                  onClick={() => setAutoPilot((p) => ({ ...p, [opt.key]: !p[opt.key] }))}
                  className={`rounded-[6px] border px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[#d4a853]/45 bg-[#201d17] text-[#e9cb87]'
                      : 'border-[rgba(244,242,238,0.08)] bg-[#141417] text-[#9c968c] hover:text-[#f4f2ee]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
          {isRiskyAutoContext && (
            <span
              className="inline-flex items-center gap-1 rounded-[6px] border border-[#e5484d]/45 bg-[#241417] px-2 py-0.5 text-[11px] font-medium text-[#f2a3a6]"
              title="Độ khó hoặc tỉ lệ thua cao — cân nhắc đánh tay hoặc hồi phục trước khi bật Auto."
            >
              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Rủi ro cao</span>
            </span>
          )}
          {inBattle && (
            <span
              title={autoWinEstimate.hint}
              className="inline-flex items-center gap-1 rounded-[6px] border px-2 py-0.5 text-[11px] font-semibold cursor-help"
              style={{
                borderColor: `${autoWinEstimate.color}66`,
                backgroundColor: `${autoWinEstimate.color}16`,
                color: autoWinEstimate.color,
              }}
            >
              <span>Tỉ lệ thắng Auto: {autoWinEstimate.winChancePct}%</span>
              <span className="font-sans font-normal">· {autoWinEstimate.verdict}</span>
            </span>
          )}
          {autoPilot.enabled ? (
            <>
              <span className="h-2 w-2 rounded-full bg-[#3ea875] animate-pulse" />
              <span className="text-[#3ea875] max-w-[180px] truncate">{autoStatus || 'Đang hỗ trợ'}</span>
              <span className="text-[#9c968c]">· {autoActionCount} lượt</span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#9c968c]" title="Chống treo máy: Auto chỉ hỗ trợ trong trận đang đánh, không tự tìm quái.">
              <Play className="h-3 w-3 stroke-[1.5]" />
              <span>{inBattle ? 'Sẵn sàng hỗ trợ trận' : 'Chỉ hỗ trợ trong trận (chống AFK)'}</span>
            </span>
          )}
        </div>
      </section>
      )}

      <ActionStage
        zoneId={char.currentZone}
        avatar={char.avatar}
        activePetsCount={activePetsCount}
        enemies={enemies}
        selectedEnemyUid={selectedEnemyUid}
        depthLabel={DEPTH_SHORT_LABEL[selectedDepth.id]}
        actionFx={actionFx}
      />

      {inBattle ? (
        <section data-tour="combat" className="rounded-[10px] border border-[rgba(212,168,83,0.28)] bg-[#161619] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[rgba(244,242,238,0.08)]">
            <h2 className="text-xs font-semibold text-[#f4f2ee]">
              {activePvp
                ? `PvP · Lượt ${turnNumber}`
                : activeDungeon
                  ? `Dungeon ${activeDungeon.rank} · Lượt ${turnNumber}`
                  : `Lượt ${turnNumber}`}
            </h2>
            <span className="font-mono-num text-[11px] text-[#9c968c]">{aliveCount} mục tiêu</span>
          </div>

          <div data-tour="enemy" className={`grid gap-2 ${enemies.length >= 2 ? 'grid-cols-2' : 'grid-cols-1'} ${enemies.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
            {enemies.map((e) => {
              const selected = targetEnemy?.uid === e.uid;
              const intent = ENEMY_INTENT_META[e.intent];
              return (
                <button
                  key={e.uid}
                  onClick={() => setSelectedEnemyUid(e.uid)}
                  className={`rounded-[9px] border p-2.5 text-left transition-colors cursor-pointer space-y-1.5 ${
                    selected ? 'border-[#d4a853]/75 bg-[#201d17]' : 'border-[rgba(244,242,238,0.08)] bg-[#121214] hover:border-[rgba(244,242,238,0.2)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-medium text-[#f4f2ee] truncate">{e.name}</span>
                      {e.isCitadelExclusive && (
                        <span className="shrink-0 rounded bg-[#241e12] border border-[#d4a853]/40 px-1 py-0.5 text-[11px] text-[#f0cb78]">
                          Thành Trì
                        </span>
                      )}
                    </div>
                    <RankBadge rank={e.rank} size="sm" />
                  </div>
                  {renderBar(`Lv.${e.level}`, e.hp, e.maxHp, '#dc4c4c')}
                  <div className="flex flex-wrap items-center justify-between gap-x-2 font-mono-num text-[11px] text-[#b5b0a6]">
                    <span>ATK {e.atk} · DEF {e.def}</span>
                    <span className="inline-flex items-center gap-1 text-[#d4a853]">
                      <IntentIcon kind={e.intent} />
                      {intent.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {lastTelemetry && (
            <div className="rounded-[8px] border border-[rgba(244,242,238,0.08)] bg-[#121214] px-2.5 py-2">
              {primaryGaugeRoll ? (
                <DiceRollSpinner roll={primaryGaugeRoll} rollKey={rollSeq} />
              ) : (
                <div className="text-xs text-[#f4f2ee]">{lastTelemetry.summary}</div>
              )}
            </div>
          )}

          <div className="combat-actions sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-10 -mx-3 -mb-3 space-y-1.5 rounded-b-[10px] border-t border-[rgba(244,242,238,0.08)] bg-[#161619] p-2 lg:static lg:m-0 lg:border-0 lg:p-0">
            <div className="grid grid-cols-5 gap-1.5">
              <button
                data-tour="attack"
                onClick={() => executeCommand('basic_attack')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[#d4a853]/55 bg-[#201d17] min-h-[52px] min-w-0 p-2 lg:p-2.5 text-left hover:bg-[#2a251c] disabled:opacity-45 cursor-pointer space-y-0.5"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#f4f2ee]">
                  <span>Đánh</span>
                  <span className="sys-keycap">A</span>
                </div>
                <div className="font-mono-num text-[11px] text-[#b5b0a6]">
                  <span className="hidden sm:inline">{basicPreview.hitChancePct}% · </span>{basicPreview.minDmg}–{basicPreview.maxDmg}
                </div>
              </button>

              {(() => {
                const canParryHeavy = enemies.some((e) => e.hp > 0 && (e.intent === 'heavy' || e.intent === 'charge'));
                return (
                  <button
                    onClick={() => executeCommand('defend')}
                    disabled={combatBusy}
                    title={canParryHeavy ? 'Địch sắp tung trọng kích! Bấm Thủ [D] để đỡ hoàn hảo (-45% ST) và phản kích!' : 'Tăng DEF, né đòn và hồi MP'}
                    className={`rounded-[10px] border min-h-[52px] min-w-0 p-2 lg:p-2.5 text-left hover:bg-[#232328] disabled:opacity-45 cursor-pointer space-y-0.5 ${
                      canParryHeavy
                        ? 'border-[#d4a853]/70 bg-[#231e13]'
                        : 'border-[rgba(244,242,238,0.12)] bg-[#1b1b1f]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-medium text-[#f4f2ee]">
                      <span>Thủ</span>
                      <span className="sys-keycap">D</span>
                    </div>
                    <div className={`font-mono-num text-[11px] ${canParryHeavy ? 'font-semibold text-[#f0cb78]' : 'text-[#3ea875]'}`}>
                      {canParryHeavy ? 'Phản kích!' : layout === 'mobile' ? '+DEF' : '+DEF · +MP'}
                    </div>
                  </button>
                );
              })()}

              <button
                onClick={() => executeCommand('system_skill')}
                disabled={combatBusy || systemTurnCd > 0 || char.mp < sysSkillPreview.mpCost}
                title={`Tuyệt kỹ hệ thống: ${sysSkillPreview.mpCost} MP · CD ${sysSkillPreview.cdTurns} lượt · +${sysSkillPreview.healAmt} HP`}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] min-h-[52px] min-w-0 p-2 lg:p-2.5 text-left hover:bg-[#232328] disabled:opacity-40 cursor-pointer space-y-0.5"
              >
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-[#f4f2ee]">
                  <span className="truncate">{layout === 'mobile' ? 'Tuyệt kỹ' : sysDef?.activeSkillName ?? 'Hệ thống'}</span>
                  <span className="sys-keycap shrink-0">Z</span>
                </div>
                <div className="font-mono-num text-[11px] text-[#d4a853]">
                  {systemTurnCd > 0
                    ? `Hồi ${systemTurnCd}L`
                    : char.mp < sysSkillPreview.mpCost
                      ? `Cần ${sysSkillPreview.mpCost} MP`
                      : `${sysSkillPreview.mpCost} MP`}
                </div>
              </button>

              <button
                onClick={() => executeCommand('capture')}
                disabled={combatBusy || !petsUnlocked || !targetEnemy || Boolean(targetEnemy.isPvp)}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] min-h-[52px] min-w-0 p-2 lg:p-2.5 text-left hover:border-[#3ea875]/60 disabled:opacity-40 cursor-pointer space-y-0.5"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#f4f2ee]">
                  <span>Bắt</span>
                  <span className="sys-keycap">C</span>
                </div>
                <div className={`font-mono-num text-[11px] ${petsUnlocked ? 'text-[#3ea875]' : 'text-[#b0a89b]'}`}>
                  {!petsUnlocked
                    ? 'Chưa mở'
                    : targetEnemy?.isPvp
                      ? 'Không bắt PvP'
                      : targetEnemy
                        ? `${Math.min(92, Math.max(8, Math.round((targetEnemy.captureBaseRate + (1 - targetEnemy.hp / Math.max(1, targetEnemy.maxHp)) * 0.45 + (derived.captureBonus ?? 0)) * 100)))}%`
                        : 'Chưa chọn địch'}
                </div>
              </button>

              <button
                onClick={() => executeCommand('flee')}
                disabled={combatBusy}
                title={injury.fleePenaltyPct > 0 ? `Bị trừ ${injury.fleePenaltyPct}% do chấn thương` : 'Rút lui khỏi giao tranh'}
                className={`rounded-[10px] border min-h-[52px] min-w-0 p-2 lg:p-2.5 text-left hover:bg-[#232328] disabled:opacity-45 cursor-pointer space-y-0.5 ${
                  injury.fleePenaltyPct > 0
                    ? 'border-[#dc4c4c]/45 bg-[#1e1517]'
                    : 'border-[rgba(244,242,238,0.12)] bg-[#1b1b1f]'
                }`}
              >
                <div className="text-xs font-medium text-[#f4f2ee]">Chạy</div>
                <div className={`font-mono-num text-[11px] ${injury.fleePenaltyPct > 0 ? 'text-[#f87171]' : 'text-[#9c968c]'}`}>
                  {liveFleePct}%{injury.fleePenaltyPct > 0 ? ` (-${injury.fleePenaltyPct}%)` : ''}
                </div>
              </button>
            </div>

            <div data-tour="skills" className="grid grid-cols-2 gap-1.5 lg:grid-cols-4">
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
                    onClick={() => executeCommand('skill', slotIdx)}
                    disabled={!sk || cd > 0 || lowMp || combatBusy}
                    className="rounded-[10px] border border-[rgba(244,242,238,0.09)] bg-[#121214] min-h-[52px] min-w-0 p-2 lg:p-2.5 text-left hover:border-[#d4a853]/50 disabled:opacity-45 cursor-pointer space-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-1 text-xs font-medium text-[#f4f2ee]">
                      <span className="truncate leading-snug">{sk ? sk.name : 'Ô kỹ năng trống'}</span>
                      <span className="sys-keycap shrink-0">{keyCap}</span>
                    </div>
                    {sk && preview ? (
                      <div className={`font-mono-num text-[11px] ${lowMp ? 'text-[#f2a3a6]' : 'text-[#b0a89b]'}`}>
                        {cd > 0
                          ? `Hồi ${cd} lượt`
                          : lowMp
                            ? `Thiếu MP (cần ${preview.mpCost})`
                            : preview.isSupport
                              ? `Hỗ trợ · ${preview.mpCost} MP`
                              : `${preview.minDmg}–${preview.maxDmg} · ${preview.mpCost} MP`}
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#b0a89b]">Gắn ở mục Nhân vật</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-3 space-y-2.5">
          {lastLootSummary && (
            <div className="rounded-[8px] border border-[#3ea875]/35 bg-[#121916] px-3 py-2.5 font-mono-num text-xs text-[#3ea875]">
              <span className="font-sans font-semibold">Thắng trận</span> · +{lastLootSummary.exp} EXP · +{lastLootSummary.gold} LT
              {lastLootSummary.items.length > 0 && (
                <span className="font-sans text-[#b5b0a6]"> · {lastLootSummary.items.join(', ')}</span>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {WILD_DEPTH_TIERS.map((d) => {
              const active = selectedDepthId === d.id;
              const gate = isDepthTierUnlocked(char, d.id, isAdminBypass);
              return (
                <button
                  key={d.id}
                  disabled={!gate.unlocked}
                  onClick={() => setSelectedDepthId(d.id)}
                  className={`rounded-[9px] border p-2.5 text-left transition-colors space-y-0.5 ${
                    !gate.unlocked
                      ? 'border-[rgba(244,242,238,0.06)] bg-[#101013] opacity-75 cursor-not-allowed'
                      : active
                        ? 'border-[#d4a853]/65 bg-[#201d17] cursor-pointer'
                        : 'border-[rgba(244,242,238,0.08)] bg-[#121214] hover:border-[rgba(244,242,238,0.2)] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#f4f2ee]">
                      {!gate.unlocked && <Lock className="h-3 w-3 text-[#9c968c]" />}
                      <span>{DEPTH_SHORT_LABEL[d.id]}</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-[#d4a853]">{d.rankRange}</span>
                  </div>
                  <div className="font-mono-num text-[11px] text-[#9c968c]">
                    {!gate.unlocked ? (
                      <span className="font-sans text-[#9c968c]">{gate.reason}</span>
                    ) : (
                      <>
                        Quái {d.monsterChancePct}% · <span className="text-[#3ea875]">x{d.rewardMult.toFixed(1)}</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              data-tour="explore"
              onClick={handleExplore}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[9px] bg-[#d4a853] px-8 text-sm font-semibold text-[#12100e] cursor-pointer hover:brightness-105 sm:w-auto"
            >
              <Dices className="h-4 w-4 stroke-[1.5]" />
              <span>{lastLootSummary ? 'Dò tìm tiếp' : 'Dò tìm (1d100)'}</span>
            </button>
            <button
              onClick={handleChallengeZoneBoss}
              title="Thủ lĩnh mạnh hơn quái thường nhiều. Gục ngã khi không có bùa thế mạng là mất nhân vật."
              className="inline-flex items-center gap-2 rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] min-h-12 flex-1 justify-center px-4 text-xs sm:flex-none font-medium text-[#f4f2ee] cursor-pointer hover:border-[#d4a853]/60"
            >
              <Crown className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
              <span className="text-left leading-tight">
                Boss vùng
                <span className="block text-[11px] font-normal text-[#f2a3a6]">Rất nguy hiểm</span>
              </span>
            </button>
            {worldBoss && worldBoss.hp > 0 && (
              <button
                onClick={handleHitWorldBoss}
                className="inline-flex items-center gap-2 rounded-[8px] border border-[#d4a853]/40 bg-[#d4a853]/10 min-h-12 flex-1 justify-center px-4 text-xs sm:flex-none font-medium text-[#d4a853] cursor-pointer"
              >
                <Flame className="h-4 w-4 stroke-[1.5]" />
                <span className="font-mono-num">World Boss · {Math.round(worldBoss.hp).toLocaleString()}</span>
              </button>
            )}
          </div>

          {lastTelemetry && !lastLootSummary && (
            <div className="rounded-[8px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-3 space-y-2">
              <div className="text-xs font-medium text-[#f4f2ee]">{lastTelemetry.title}</div>
              {primaryGaugeRoll && <DiceRollSpinner roll={primaryGaugeRoll} rollKey={rollSeq} />}
            </div>
          )}
        </section>
      )}
    </div>
  );

  const pageContent = lockedNotice ? (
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
  ) : activeModal === null ? (
    combatHomeContent
  ) : (
    renderPage(activeModal)
  );

  const rightPanel = (
    <div className="flex h-full flex-col rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.08)] px-3 py-2 shrink-0">
        <div className="inline-flex rounded-[8px] bg-[#0f0f11] p-1 gap-1">
          <button
            onClick={() => setRightTab('log')}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
              rightTab === 'log' ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#9c968c] hover:text-[#f4f2ee]'
            }`}
          >
            <Dices className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Nhật ký</span>
          </button>
          <button
            onClick={() => setRightTab('chat')}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
              rightTab === 'chat' ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#9c968c] hover:text-[#f4f2ee]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Chat</span>
            <span className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[#3ea875]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#3ea875]" />
              {Math.max(1, onlinePlayers.length)}
            </span>
          </button>
        </div>
        <div className="flex items-center gap-2">
          {rightTab === 'log' && (
            <button onClick={() => setLogs([])} className="text-[11px] font-medium text-[#b0a89b] hover:text-[#f4f2ee] cursor-pointer">
              Xóa
            </button>
          )}
          {drawerOpenLg && (
            <button
              type="button"
              onClick={() => setDrawerOpenLg(false)}
              aria-label="Đóng nhật ký"
              className="hidden lg:inline-flex xl:hidden rounded-[6px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] p-1 text-[#d6cfc3] hover:text-[#f4f2ee] cursor-pointer"
            >
              <X className="h-3.5 w-3.5 stroke-[1.7]" />
            </button>
          )}
        </div>
      </div>

      {rightTab === 'log' ? (
        <>
          <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.08)] px-3 py-1.5 font-mono-num text-[11px] text-[#b0a89b] shrink-0">
            <span>Tung <b className="text-[#f4f2ee] font-medium">{sessionStats.rolls}</b></span>
            <span>Bạo <b className="text-[#d4a853] font-medium">{sessionStats.crits}</b></span>
            <span>Hạ <b className="text-[#3ea875] font-medium">{sessionStats.kills}</b></span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
            {logs.length === 0 ? (
              <div className="rounded-[8px] border border-dashed border-[rgba(244,242,238,0.12)] p-4 text-center text-xs text-[#b0a89b]">
                Chưa có nhật ký. Bấm Dò tìm để bắt đầu.
              </div>
            ) : logs.map((entry) => {
              const dotColor =
                entry.tone === 'crit' ? '#d4a853' : entry.tone === 'danger' ? '#dc4c4c' : entry.tone === 'good' ? '#3ea875' : '#b0a89b';
              const isExpanded = Boolean(expandedLogIds[entry.id]);
              return (
                <div key={entry.id} className="rounded-[8px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-2.5 text-xs space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#f4f2ee] leading-snug">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} />
                      {entry.title}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#b0a89b] shrink-0">{entry.gameClock}</span>
                  </div>
                  {entry.summary && <div className="text-[11px] text-[#d6cfc3]">{entry.summary}</div>}
                  {entry.rolls.length > 0 && (
                    <div className="pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedLogIds((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))
                        }
                        aria-expanded={isExpanded}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#d4a853] hover:underline cursor-pointer"
                      >
                        {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        <span>{isExpanded ? 'Thu gọn 1d100' : `Chi tiết 1d100 (${entry.rolls.length})`}</span>
                      </button>
                      {isExpanded && (
                        <div className="mt-1.5 space-y-0.5 pt-1 border-t border-[rgba(244,242,238,0.07)] font-mono-num text-[11px]">
                          {entry.rolls.map((r, i) => (
                            <div key={i} className="flex flex-wrap justify-between gap-x-2">
                              <span className="text-[#b0a89b]">{r.label}</span>
                              <span className={r.success === true ? 'text-[#7ed9ae]' : r.success === false ? 'text-[#f2a3a6]' : 'text-[#d4a853]'}>
                                {r.rolled} ({r.formula})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs min-h-0">
            {worldChat.length === 0 ? (
              <div className="text-[#9c968c] p-2">Chưa có tin nhắn</div>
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
              placeholder="Nhắn tin..."
              className="lg-input flex-1 rounded-[8px] px-3 py-2 text-xs"
            />
            <button type="submit" aria-label="Gửi" className="rounded-[8px] bg-[#f4f2ee] px-3 py-2 text-[#0f0f11] cursor-pointer">
              <Send className="h-4 w-4 stroke-[1.5]" />
            </button>
          </form>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] w-full bg-[#0f0f11] text-[#f4f2ee] flex flex-col lg:overflow-hidden">
      <header className="sticky top-0 z-30 shrink-0 border-b border-[rgba(244,242,238,0.08)] bg-[#141417] px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] lg:py-1.5">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-4 gap-y-2 lg:flex-nowrap">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate text-sm font-semibold text-[#f4f2ee]">{char.name}</span>
            <div className="w-[76px] shrink-0 space-y-1" title={`Kinh nghiệm: ${Math.round(char.exp)}/${Math.round(expTarget)}`}>
              <div className="flex justify-between font-mono-num text-[11px] leading-none text-[#d4a853]">
                <span>Lv.{char.level}</span>
                <span className="text-[#b0a89b]">{Math.floor(pct(char.exp, expTarget))}%</span>
              </div>
              <div className="h-1 overflow-hidden rounded-[4px] bg-[#26262b]">
                <div className="h-full bg-[#d4a853]" style={{ width: `${pct(char.exp, expTarget)}%` }} />
              </div>
            </div>
            {autoPilot.enabled && (
              <button
                onClick={() => setAutoPilot((p) => ({ ...p, enabled: false }))}
                title="Nhấn để tắt Auto-Pilot [F8]"
                className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-[#3ea875]/45 bg-[#121e18] px-2 py-1 text-[11px] font-medium text-[#3ea875] cursor-pointer hover:bg-[#17281f]"
              >
                <Bot className="h-3 w-3 stroke-[1.8]" />
                <span className="font-mono-num">{autoPilot.speed}x</span>
                {activeModal !== null && <span className="text-[#d4a853]">Tạm dừng</span>}
              </button>
            )}
          </div>

          <div data-tour="vitals" className="order-3 flex w-full items-center gap-2 font-mono-num lg:order-2 lg:w-auto">
            {([
              { key: 'HP', name: 'Máu', cur: char.hp, max: derived.maxHp, color: '#dc4c4c', ink: '#f87171' },
              { key: 'MP', name: 'Năng lượng', cur: char.mp, max: derived.maxMp, color: '#5b9bd5', ink: '#7db4e6' },
              { key: 'TL', name: 'Thể lực', cur: curStamina, max: maxStamina, color: '#3ea875', ink: '#5cc795' },
            ] as const).map((v) => (
              <div key={v.key} className="min-w-0 flex-1 space-y-1 lg:w-[112px] lg:flex-none" title={`${v.name}: ${Math.round(v.cur)}/${Math.round(v.max)}`}>
                <div className="flex items-center justify-between text-[11px] leading-none">
                  <span className="font-sans font-semibold" style={{ color: v.ink }}>{v.key}</span>
                  <span className="text-[#f4f2ee]">
                    {Math.round(v.cur)}
                    <span className="text-[#b0a89b]">/{Math.round(v.max)}</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-[4px] bg-[#26262b]">
                  <div className="h-full transition-all duration-150" style={{ width: `${pct(v.cur, v.max)}%`, backgroundColor: v.color }} />
                </div>
              </div>
            ))}
            {([
              { kind: 'hp' as const, label: 'Uống đan HP [1]', count: hpPotCount, color: '#f87171' },
              { kind: 'mp' as const, label: 'Uống đan MP [2]', count: mpPotCount, color: '#7db4e6' },
            ]).map((b) => (
              <button
                key={b.kind}
                type="button"
                onClick={() => useQuickPotion(b.kind)}
                aria-label={`${b.label}, còn ${b.count}`}
                title={b.label}
                className={`inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] px-2 text-[11px] font-medium text-[#f4f2ee] hover:border-[#d4a853]/50 cursor-pointer lg:h-8 ${b.count === 0 ? 'opacity-50' : ''}`}
              >
                <FlaskConical className="h-3.5 w-3.5 stroke-[1.6]" style={{ color: b.color }} />
                {b.count}
              </button>
            ))}
          </div>

          <div className="order-2 flex shrink-0 items-center gap-1.5 lg:order-3">
            <CurrencyBadge amount={char.gold} compact />
            {layout !== 'mobile' && (
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className={headerBtn}
              >
                <BookOpen className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Hướng dẫn</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (layout === 'xl') setRightPanelCollapsed((v) => !v);
                else if (layout === 'lg') setDrawerOpenLg((v) => !v);
                else setMobileTab((t) => (t === 'log' ? 'play' : 'log'));
              }}
              aria-label="Nhật ký và chat"
              title="Nhật ký và chat"
              aria-pressed={layout === 'xl' ? !rightPanelCollapsed : layout === 'lg' ? drawerOpenLg : mobileTab === 'log'}
              className={headerBtn}
            >
              <MessageSquare className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
            {layout !== 'mobile' && (
              <>
                <button type="button" onClick={() => store.toggleMute()} aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'} className={headerBtn}>
                  {muted ? <VolumeX className="h-3.5 w-3.5 stroke-[1.5]" /> : <Volume2 className="h-3.5 w-3.5 stroke-[1.5]" />}
                </button>
                <button type="button" onClick={() => store.logoutCharacter()} aria-label="Đổi nhân vật" title="Đổi nhân vật" className={headerBtn}>
                  <LogOut className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Incoming Co-op Expedition Invite Banner */}
      {incomingExpeditionInvite && (
        <div className="shrink-0 border-b border-[#3ea875]/35 bg-[#121e18] px-4 py-1.5">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#7ed9ae]">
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
                className="rounded-[6px] bg-[#3ea875] px-2.5 py-1 text-[11px] font-semibold text-[#0b120e] cursor-pointer"
              >
                Tham gia ngay
              </button>
              <button
                type="button"
                onClick={() => store.setIncomingExpeditionInvite(null)}
                className="rounded-[6px] border border-[rgba(244,242,238,0.16)] px-2 py-1 text-[11px] text-[#d6cfc3] cursor-pointer"
              >
                Từ chối
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Only show banner for active event alert or PvP result */}
      {((globalBanner && globalBanner.expiresAt > Date.now()) || pvpResultBanner) && (
        <div className="shrink-0 border-b border-[rgba(244,242,238,0.06)] bg-[#141417] px-4 py-1.5">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 text-xs">
            {globalBanner && globalBanner.expiresAt > Date.now() ? (
              <>
                <span className="text-[#d4a853] truncate">{stripEmoji(globalBanner.title)}: {stripEmoji(globalBanner.message)}</span>
                <button onClick={() => store.clearGlobalBanner()} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
              </>
            ) : pvpResultBanner ? (
              <>
                <span className={pvpResultBanner.won ? 'text-[#3ea875]' : 'text-[#dc4c4c]'}>{pvpResultBanner.text}</span>
                <button onClick={() => store.clearPvpResultBanner()} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Main Workspace: exactly one layout is mounted, so panels never run their effects twice */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 pt-2.5 pb-[calc(4.5rem+env(safe-area-inset-bottom))] lg:overflow-hidden lg:pb-2.5">
        {layout === 'mobile' ? (
          <div>
            {mobileTab === 'play' && pageContent}
            {mobileTab === 'menu' && (
              <div className="space-y-3 rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-3">
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" onClick={() => setGuideOpen(true)} className={headerBtn}>
                    <BookOpen className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Hướng dẫn</span>
                  </button>
                  <button type="button" onClick={() => store.toggleMute()} className={headerBtn}>
                    {muted ? <VolumeX className="h-3.5 w-3.5 stroke-[1.5]" /> : <Volume2 className="h-3.5 w-3.5 stroke-[1.5]" />}
                    <span>{muted ? 'Bật tiếng' : 'Tắt tiếng'}</span>
                  </button>
                  <button type="button" onClick={() => store.logoutCharacter()} className={headerBtn}>
                    <LogOut className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Đổi nhân vật</span>
                  </button>
                </div>
                {sidebarContent}
              </div>
            )}
            {mobileTab === 'log' && (
              <div className="flex h-[calc(100dvh-190px)] min-h-[360px] flex-col">{rightPanel}</div>
            )}
          </div>
        ) : (
          <div
            className={`relative grid h-full gap-3 ${
              layout === 'lg' || activeModal === 'rift' || rightPanelCollapsed
                ? 'grid-cols-[216px_minmax(0,1fr)]'
                : 'grid-cols-[216px_minmax(0,1fr)_316px]'
            }`}
          >
            <aside className="h-full overflow-y-auto pr-1">{sidebarContent}</aside>
            <div className="h-full overflow-y-auto pr-1">{pageContent}</div>
            {layout === 'xl' && activeModal !== 'rift' && !rightPanelCollapsed && (
              <div className="h-full overflow-hidden">{rightPanel}</div>
            )}
            {layout === 'lg' && drawerOpenLg && (
              <div className="absolute inset-y-0 right-0 z-20 w-[320px] shadow-2xl">{rightPanel}</div>
            )}
          </div>
        )}
      </main>

      <nav
        aria-label="Điều hướng nhanh"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[rgba(244,242,238,0.1)] bg-[#141417] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {([
          { key: 'home', modal: null, label: 'Chiến đấu', icon: <Swords className="h-5 w-5 stroke-[1.5]" />, dot: inBattle },
          { key: 'city', modal: 'city', label: 'Thành trì', icon: <Building2 className="h-5 w-5 stroke-[1.5]" />, dot: false },
          { key: 'inventory', modal: 'inventory', label: 'Nhân vật', icon: <Backpack className="h-5 w-5 stroke-[1.5]" />, dot: char.unspentStatPoints > 0 },
          { key: 'guild', modal: 'guild', label: 'Nhiệm vụ', icon: <ScrollText className="h-5 w-5 stroke-[1.5]" />, dot: claimableTutorialCount > 0 },
          { key: 'menu', modal: undefined, label: 'Tất cả', icon: <LayoutGrid className="h-5 w-5 stroke-[1.5]" />, dot: readyMilestoneCount > 0 },
        ] as Array<{ key: string; modal: ModalId | undefined; label: string; icon: React.ReactNode; dot: boolean }>).map((t) => {
          const isMenu = t.modal === undefined;
          const quickIds: ModalId[] = [null, 'city', 'inventory', 'guild'];
          const active = isMenu
            ? mobileTab === 'menu' || (mobileTab === 'play' && !quickIds.includes(activeModal))
            : mobileTab === 'play' && activeModal === t.modal;
          return (
            <button
              key={t.key}
              data-tour={`nav-${t.key}`}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => (t.modal === undefined ? setMobileTab('menu') : navigate(t.modal))}
              className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#d4a853]' : 'text-[#a39d93]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.dot && <span className="absolute right-[calc(50%-16px)] top-2 h-2 w-2 rounded-full bg-[#d4a853]" />}
            </button>
          );
        })}
      </nav>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 top-[104px] z-40 flex flex-col gap-2 sm:left-auto sm:w-80 lg:bottom-3 lg:left-3 lg:right-auto lg:top-auto lg:w-[212px] xl:left-auto xl:right-4 xl:w-80">
        {!tourOpen && toasts.slice(layout === 'mobile' ? -1 : -3).map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start justify-between gap-2 rounded-[10px] border border-[rgba(244,242,238,0.14)] bg-[#1b1b1f] px-3 py-2 text-xs shadow-lg"
          >
            <div className="min-w-0">
              <div className="font-medium text-[#f4f2ee]">{stripEmoji(t.title)}</div>
              {t.body && <div className="text-[11px] text-[#b5b0a6]">{stripEmoji(t.body)}</div>}
            </div>
            <button onClick={() => store.dismissToast(t.id)} aria-label="Đóng" className="text-[#9c968c] hover:text-[#f4f2ee] shrink-0 cursor-pointer">
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>
        ))}
      </div>

      {tourOpen && !char.isDead && (
        <OnboardingTour
          char={char}
          activeModal={activeModal}
          inBattle={inBattle}
          turnNumber={turnNumber}
          onFinish={handleFinishTour}
        />
      )}

      <BeginnerGuide
        onStartTour={inBattle ? undefined : () => {
          handleCloseGuide();
          navigate(null);
          setTourOpen(true);
        }}
        open={guideOpen}
        onClose={handleCloseGuide}
        recommendedAction={recommendedGuideAction}
        onJumpModal={(m) => {
          handleCloseGuide();
          navigate(m);
        }}
      />
    </div>
  );
};
