import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Bot,
  Building2,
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
  Store,
  Swords,
  Trophy,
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
  type AutoPilotConfig,
  type AutoPilotSpeed,
} from '../../../shared/autoPilot';
import type { ItemInstance } from '../../../shared/types';
import {
  computePlayerAttackPreview,
  ENEMY_INTENT_META,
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
import { applyExpGain, computeNextLevelExp, MAX_LEVEL } from '../../../shared/stats';
import { SYSTEM_MAP } from '../../../shared/systems';
import { ZONES } from '../../../shared/zones';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';
import { type ModalId, useGameStore } from '../store/useGameStore';
import { RankBadge } from './RankBadge';
import { ActionStage, type ActionVisualEvent } from './ActionStage';
import { CurrencyBadge } from './CurrencyBadge';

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

const ProbabilityGauge: React.FC<{ roll: RngRollRecord }> = ({ roll }) => {
  const hasTarget = typeof roll.target === 'number' && roll.formula.includes('1d100');
  const clampedTarget = hasTarget ? Math.max(0, Math.min(100, roll.target!)) : 0;
  const clampedRolled = Math.max(0, Math.min(100, roll.rolled));
  const toneColor =
    roll.success === true ? '#3ea875' : roll.success === false ? '#dc4c4c' : '#d4a853';

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <span className="text-[#b5b0a6]">{roll.label}</span>
        <span className="font-mono-num font-medium" style={{ color: toneColor }}>
          1d100 = {roll.rolled}
          {hasTarget ? ` ≤ ${roll.target}%` : ''}
          {roll.success === true ? ' · Đạt' : roll.success === false ? ' · Trượt' : ''}
        </span>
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
          useSkills: autoPilot.useSkills,
          autoCapture: autoPilot.autoCapture,
          challengeBoss: autoPilot.challengeBoss,
          autoFleeLowHp: autoPilot.autoFleeLowHp,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [autoPilot.speed, autoPilot.useSkills, autoPilot.autoCapture, autoPilot.challengeBoss, autoPilot.autoFleeLowHp]);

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
    store.updateCharacter((prev) => ({ ...prev, hp: derived.maxHp, mp: derived.maxMp }));
    sfx.playSystemDing?.();
    triggerFx({ kind: 'rest', label: '+HP · +MP' });
    appendLog({ category: 'survival', title: 'Hồi đầy HP / MP', summary: '', rolls: [], tone: 'good' });
  }, [char, derived, store, triggerFx, appendLog]);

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
        if (defeated.some((d) => d.isBoss)) s.progressGuildQuests('kill_boss', 1, c.currentZone);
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

      if (command === 'skill') {
        if (skillSlotIdx === undefined || !skillDef) return;
        if (skillTurnCds[skillSlotIdx] > 0) return;
        const prev = computePlayerAttackPreview(char, derived, alive[0], skillDef);
        if (char.mp < prev.mpCost) return store.pushToast('Thiếu MP', `Cần ${prev.mpCost} MP`, 'warn');
      } else if (command === 'system_skill' && systemTurnCd > 0) return;

      setCombatBusy(true);
      const res = resolvePlayerCommand({
        command,
        char,
        derived,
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
        derived,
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

  // Smart Auto-Pilot Bot loop
  useEffect(() => {
    if (!autoPilot.enabled || !autoPilotUnlocked || !char || !derived) return;
    if (char.isDead) {
      setAutoPilot((p) => ({ ...p, enabled: false }));
      setAutoStatus('Đã dừng (nhân vật gục)');
      store.pushToast('Auto-Pilot tạm dừng', 'Nhân vật đã gục', 'warn');
      return;
    }
    if (activeModal !== null || combatBusy) return;

    const timer = window.setTimeout(() => {
      const decision = decideAutoPilotAction({
        config: autoPilot,
        char,
        derived,
        enemies,
        skillTurnCds,
        systemTurnCd,
        hpPotCount,
        mpPotCount,
        inPvp: Boolean(activePvp),
        inDungeon: Boolean(activeDungeon && !activeDungeon.cleared),
      });
      setAutoStatus(decision.reason);
      if (decision.kind !== 'idle') {
        setAutoActionCount((n) => n + 1);
      }
      if (decision.kind === 'rest') handleQuickRest();
      else if (decision.kind === 'explore') handleExplore();
      else if (decision.kind === 'boss') handleChallengeZoneBoss();
      else if (decision.kind === 'potion_hp') useQuickPotion('hp');
      else if (decision.kind === 'potion_mp') useQuickPotion('mp');
      else if (decision.kind === 'command') {
        if (decision.targetUid) setSelectedEnemyUid(decision.targetUid);
        executeCommand(decision.command, decision.skillSlot, decision.targetUid);
      }
    }, AUTO_PILOT_DELAY_MS[autoPilot.speed]);

    return () => window.clearTimeout(timer);
  }, [
    autoPilot,
    autoPilotUnlocked,
    char,
    derived,
    activeModal,
    combatBusy,
    enemies,
    skillTurnCds,
    systemTurnCd,
    hpPotCount,
    mpPotCount,
    activePvp,
    activeDungeon,
    handleQuickRest,
    handleExplore,
    handleChallengeZoneBoss,
    useQuickPotion,
    executeCommand,
    store,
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
        store.pushToast('Tính năng chưa mở khóa', getLockedFeatureUnlockGuide(char, reqFeature), 'warn');
        store.setActiveModal('progress');
        setMobileTab('play');
        return;
      }
    }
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
  const basicPreview = computePlayerAttackPreview(char, derived, targetEnemy, null);
  const pct = (v: number, m: number) => Math.max(0, Math.min(100, (v / Math.max(1, m)) * 100));
  const aliveCount = enemies.filter((e) => e.hp > 0).length;
  const inBattle = aliveCount > 0;
  const primaryGaugeRoll = lastTelemetry?.rolls.find((r) => r.formula.includes('1d100')) ?? null;
  const activePetsCount = char.pets.filter((p) => p.active).length;
  const petsUnlocked = isFeatureUnlocked(char, 'pets', isAdminBypass);
  const readyMilestoneCount = PROGRESSION_MILESTONES.filter(
    (m) => getMilestoneStatus(char, m.id, isAdminBypass).ready
  ).length;
  const unlockedFeatureCount = PROGRESSION_MILESTONES.filter(
    (m) => getMilestoneStatus(char, m.id, isAdminBypass).unlocked
  ).length;
  const nextMilestone = getNextActiveMilestone(char, isAdminBypass);

  const mainNav: NavItemDef[] = [
    { id: null, label: 'Chiến đấu', icon: <Swords className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'progress', label: 'Tiến trình', icon: <Flag className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'rift', label: 'Bản đồ', icon: <Compass className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'pvp', label: 'PvP', icon: <Trophy className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'inventory', label: 'Nhân vật', icon: <Backpack className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'system', label: 'Hệ thống', icon: <Sparkles className="h-4 w-4 stroke-[1.5]" /> },
  ];

  const lifeNav: NavItemDef[] = [
    { id: 'pets', label: 'Thú cưng', icon: <PawPrint className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'farm', label: 'Trồng trọt', icon: <Sprout className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'craft', label: 'Chế tạo', icon: <Hammer className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'market', label: 'Chợ', icon: <Store className="h-4 w-4 stroke-[1.5]" /> },
    { id: 'fishing', label: 'Câu cá', icon: <Fish className="h-4 w-4 stroke-[1.5]" /> },
  ];

  const renderBadge = (id: ModalId) => {
    if (id !== null) {
      const reqFeature = modalFeatureMap[id];
      if (reqFeature && !isFeatureUnlocked(char, reqFeature, isAdminBypass)) {
        return <Lock className="h-3.5 w-3.5 text-[#7c776e]" />;
      }
    }
    if (id === 'progress') {
      if (readyMilestoneCount > 0) {
        return <span className="rounded bg-[#d4a853] px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-[#12100e]">+{readyMilestoneCount}</span>;
      }
      return <span className="font-mono-num text-[11px] text-[#7c776e]">{unlockedFeatureCount}/{PROGRESSION_MILESTONES.length}</span>;
    }
    if (id === 'inventory' && char.unspentStatPoints > 0) {
      return <span className="font-mono-num text-[11px] text-[#d4a853]">+{char.unspentStatPoints}</span>;
    }
    if (id === 'pets') {
      return <span className="font-mono-num text-[11px] text-[#7c776e]">{activePetsCount}/{derived.maxActivePets}</span>;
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
          <span className="text-[#7c776e]">/{Math.round(max).toLocaleString()}</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-[4px] bg-[#0f0f11]">
        <div className="h-full rounded-[4px]" style={{ width: `${pct(cur, max)}%`, backgroundColor: color }} />
      </div>
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-4">
      <nav aria-label="Điều hướng" className="space-y-4">
        <div className="space-y-0.5">
          <div className="px-2.5 pb-1 text-[11px] font-medium text-[#7c776e]">Chính</div>
          {mainNav.map((item) => {
            const active = activeModal === item.id;
            return (
              <button
                key={item.id ?? 'home'}
                onClick={() => navigate(item.id)}
                className={`flex h-9 w-full items-center justify-between rounded-[8px] px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active ? 'bg-[#222227] text-[#f4f2ee] border-l-2 border-[#d4a853]' : 'text-[#b5b0a6] hover:bg-[#1a1a1e] hover:text-[#f4f2ee]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={active ? 'text-[#d4a853]' : 'text-[#7c776e]'}>{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {renderBadge(item.id)}
              </button>
            );
          })}
        </div>

        <div className="space-y-0.5">
          <div className="px-2.5 pb-1 text-[11px] font-medium text-[#7c776e]">Nghề & Chợ</div>
          {lifeNav.map((item) => {
            const active = activeModal === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`flex h-9 w-full items-center justify-between rounded-[8px] px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                  active ? 'bg-[#222227] text-[#f4f2ee] border-l-2 border-[#d4a853]' : 'text-[#b5b0a6] hover:bg-[#1a1a1e] hover:text-[#f4f2ee]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className={active ? 'text-[#d4a853]' : 'text-[#7c776e]'}>{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {renderBadge(item.id)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-1 px-1">
          {[
            { id: 'guild' as ModalId, label: 'NV', icon: <ScrollText className="h-3.5 w-3.5 stroke-[1.5]" /> },
            { id: 'faction' as ModalId, label: 'Bang', icon: <Building2 className="h-3.5 w-3.5 stroke-[1.5]" /> },
            { id: 'leaderboard' as ModalId, label: 'BXH', icon: <Crown className="h-3.5 w-3.5 stroke-[1.5]" /> },
            ...(authUser?.role === 'admin'
              ? [{ id: 'admin' as ModalId, label: 'Admin', icon: <Wrench className="h-3.5 w-3.5 stroke-[1.5]" /> }]
              : []),
          ].map((it) => (
            <button
              key={it.id}
              onClick={() => navigate(it.id)}
              className={`flex-1 inline-flex items-center justify-center gap-1 rounded-[6px] border py-1.5 text-[11px] font-medium cursor-pointer ${
                activeModal === it.id
                  ? 'border-[#d4a853]/50 bg-[#201d17] text-[#d4a853]'
                  : 'border-[rgba(244,242,238,0.08)] bg-[#141417] text-[#b5b0a6] hover:text-[#f4f2ee]'
              }`}
            >
              {it.icon}
              <span>{it.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Compact 4-line stat block */}
      <div className="rounded-[10px] border border-[rgba(244,242,238,0.07)] bg-[#141417] p-3 text-[11px] space-y-1.5 font-mono-num">
        <div className="flex justify-between">
          <span className="font-sans text-[#7c776e]">Lực chiến</span>
          <span className="font-semibold text-[#d4a853]">{derived.powerScore.toLocaleString()}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-[#7c776e]">ATK / DEF</span>
          <span className="text-[#f4f2ee]">{Math.round(derived.physAtk)} / {Math.round(derived.defense)}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-[#7c776e]">Trúng / Bạo</span>
          <span className="text-[#3ea875]">{basicPreview.hitChancePct}% · {Math.round(derived.critRate * 100)}%</span>
        </div>
        <div className="flex justify-between">
          <span className="font-sans text-[#7c776e]">Né đòn</span>
          <span className="text-[#f4f2ee]">{Math.round(derived.dodgeRate * 100)}%</span>
        </div>
      </div>
    </div>
  );

  const combatHomeContent = (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] px-4 py-3">
        <h1 className="text-base font-semibold text-[#f4f2ee]">
          {ZONES[char.currentZone]?.name ?? 'Đại Lục Vạn Giới'}
        </h1>
        <div className="flex items-center gap-2">
          <button
            onClick={handleQuickRest}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] px-3 py-1.5 text-xs font-medium text-[#f4f2ee] hover:border-[#3ea875]/60 cursor-pointer"
          >
            <Heart className="h-3.5 w-3.5 stroke-[1.5] text-[#3ea875]" />
            <span>Hồi đầy</span>
          </button>
          <button
            onClick={() => navigate('rift')}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] px-3 py-1.5 text-xs font-medium text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Đổi Map</span>
          </button>
        </div>
      </section>

      {/* Active Progression Tracker Strip */}
      {nextMilestone && (
        <section
          className={`flex flex-wrap items-center justify-between gap-2.5 rounded-[12px] border px-3.5 py-2.5 text-xs ${
            nextMilestone.status.ready
              ? 'border-[#d4a853]/60 bg-[#201d15]'
              : 'border-[rgba(244,242,238,0.08)] bg-[#141417]'
          }`}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Flag className="h-3.5 w-3.5 text-[#d4a853] shrink-0" />
              <span className="font-medium text-[#d4a853]">Chương {nextMilestone.def.chapter}</span>
              <span className="font-medium text-[#f4f2ee] truncate">{nextMilestone.def.title}</span>
              <span className="font-mono-num text-[11px] text-[#9c968c]">
                · {nextMilestone.status.current}/{nextMilestone.status.target}
              </span>
            </div>
            <div className="h-1 w-full max-w-sm rounded bg-[#0c0c0f] overflow-hidden">
              <div
                className="h-full bg-[#d4a853] transition-all"
                style={{ width: `${nextMilestone.status.percent}%` }}
              />
            </div>
          </div>

          {nextMilestone.status.ready ? (
            <button
              onClick={() => store.claimProgressionMilestone(nextMilestone.def.id)}
              className="rounded-[8px] bg-[#d4a853] px-3 py-1.5 text-xs font-semibold text-[#12100e] cursor-pointer hover:brightness-105 shrink-0"
            >
              Nhận & Mở {nextMilestone.def.featureLabel}
            </button>
          ) : (
            <button
              onClick={() => navigate('progress')}
              className="rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] px-3 py-1.5 text-[11px] font-medium text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer shrink-0"
            >
              Xem tiến trình
            </button>
          )}
        </section>
      )}

      {/* Auto-Pilot Bot Control Strip (gated by progression/fate) */}
      {!autoPilotUnlocked ? (
        <section className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#141417] px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-[#9c968c]">
            <Lock className="h-3.5 w-3.5 text-[#7c776e] shrink-0" />
            <span>
              <b className="text-[#d6cfc3]">Auto-Pilot [F8] đang khóa</b> — {getLockedFeatureUnlockGuide(char, 'auto_pilot')}
            </span>
          </div>
          <button
            onClick={() => navigate('progress')}
            className="rounded-[7px] border border-[#d4a853]/35 bg-[#201d17] px-2.5 py-1 text-[11px] font-medium text-[#d4a853] cursor-pointer shrink-0"
          >
            Mở Tiến trình
          </button>
        </section>
      ) : (
      <section className={`flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2.5 transition-colors ${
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
            <span className={`rounded px-1 py-0.5 text-[10px] font-mono-num ${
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
                    : 'text-[#7c776e] hover:text-[#f4f2ee]'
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
              { key: 'challengeBoss', label: 'Boss' },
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
                      : 'border-[rgba(244,242,238,0.08)] bg-[#141417] text-[#7c776e] hover:text-[#f4f2ee]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 font-mono-num text-[11px]">
          {autoPilot.enabled ? (
            <>
              <span className="h-2 w-2 rounded-full bg-[#3ea875] animate-pulse" />
              <span className="text-[#3ea875] max-w-[200px] truncate">{autoStatus || 'Đang chạy'}</span>
              <span className="text-[#7c776e]">· {autoActionCount} lượt</span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#7c776e]">
              <Play className="h-3 w-3 stroke-[1.5]" />
              <span>Bot tự dò & đánh</span>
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
        <section className="rounded-[12px] border border-[rgba(212,168,83,0.28)] bg-[#161619] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[rgba(244,242,238,0.08)]">
            <h2 className="text-sm font-medium text-[#f4f2ee]">
              {activePvp
                ? `PvP · Lượt ${turnNumber}`
                : activeDungeon
                  ? `Dungeon ${activeDungeon.rank} · Lượt ${turnNumber}`
                  : `Lượt ${turnNumber}`}
            </h2>
            <span className="font-mono-num text-xs text-[#7c776e]">{aliveCount} mục tiêu</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {enemies.map((e) => {
              const selected = targetEnemy?.uid === e.uid;
              const intent = ENEMY_INTENT_META[e.intent];
              return (
                <button
                  key={e.uid}
                  onClick={() => setSelectedEnemyUid(e.uid)}
                  className={`rounded-[10px] border p-3.5 text-left transition-colors cursor-pointer space-y-2 ${
                    selected ? 'border-[#d4a853]/75 bg-[#201d17]' : 'border-[rgba(244,242,238,0.08)] bg-[#121214] hover:border-[rgba(244,242,238,0.2)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-medium text-[#f4f2ee]">{e.name}</span>
                    <RankBadge rank={e.rank} size="sm" />
                  </div>
                  {renderBar(`Lv.${e.level}`, e.hp, e.maxHp, '#dc4c4c')}
                  <div className="flex items-center justify-between font-mono-num text-[11px] text-[#b5b0a6]">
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
            <div className="rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-3 space-y-2">
              {primaryGaugeRoll ? (
                <ProbabilityGauge roll={primaryGaugeRoll} />
              ) : (
                <div className="text-xs text-[#f4f2ee]">{lastTelemetry.summary}</div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
              <button
                onClick={() => executeCommand('basic_attack')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[#d4a853]/55 bg-[#201d17] p-2.5 text-left hover:bg-[#2a251c] disabled:opacity-45 cursor-pointer space-y-0.5"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#f4f2ee]">
                  <span>Đánh</span>
                  <span className="sys-keycap">A</span>
                </div>
                <div className="font-mono-num text-[11px] text-[#b5b0a6]">
                  {basicPreview.hitChancePct}% · {basicPreview.minDmg}–{basicPreview.maxDmg}
                </div>
              </button>

              <button
                onClick={() => executeCommand('defend')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-2.5 text-left hover:bg-[#232328] disabled:opacity-45 cursor-pointer space-y-0.5"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#f4f2ee]">
                  <span>Thủ</span>
                  <span className="sys-keycap">D</span>
                </div>
                <div className="font-mono-num text-[11px] text-[#3ea875]">+DEF · +MP</div>
              </button>

              <button
                onClick={() => executeCommand('system_skill')}
                disabled={combatBusy || systemTurnCd > 0}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-2.5 text-left hover:bg-[#232328] disabled:opacity-40 cursor-pointer space-y-0.5"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#f4f2ee]">
                  <span className="truncate">{sysDef?.activeSkillName ?? 'Hệ thống'}</span>
                  <span className="sys-keycap shrink-0">Z</span>
                </div>
                <div className="font-mono-num text-[11px] text-[#d4a853]">
                  {systemTurnCd > 0 ? `Hồi ${systemTurnCd}L` : 'Toàn bộ'}
                </div>
              </button>

              <button
                onClick={() => executeCommand('capture')}
                disabled={combatBusy || !petsUnlocked || !targetEnemy || Boolean(targetEnemy.isPvp)}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-2.5 text-left hover:border-[#3ea875]/60 disabled:opacity-40 cursor-pointer space-y-0.5"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#f4f2ee]">
                  <span>Bắt</span>
                  <span className="sys-keycap">C</span>
                </div>
                <div className={`font-mono-num text-[11px] ${petsUnlocked ? 'text-[#3ea875]' : 'text-[#7c776e]'}`}>
                  {!petsUnlocked
                    ? 'Khóa'
                    : targetEnemy && !targetEnemy.isPvp
                      ? `${Math.min(92, Math.max(8, Math.round((targetEnemy.captureBaseRate + (1 - targetEnemy.hp / Math.max(1, targetEnemy.maxHp)) * 0.45 + (derived.captureBonus ?? 0)) * 100)))}%`
                      : '—'}
                </div>
              </button>

              <button
                onClick={() => executeCommand('flee')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-2.5 text-left hover:bg-[#232328] disabled:opacity-45 cursor-pointer space-y-0.5"
              >
                <div className="text-xs font-medium text-[#f4f2ee]">Chạy</div>
                <div className="font-mono-num text-[11px] text-[#7c776e]">
                  {Math.min(92, Math.max(20, Math.round(52 + (char.baseStats?.agi ?? 10) * 0.65)))}%
                </div>
              </button>
            </div>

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
                    className="rounded-[10px] border border-[rgba(244,242,238,0.09)] bg-[#121214] p-2.5 text-left hover:border-[#d4a853]/50 disabled:opacity-40 cursor-pointer space-y-0.5"
                  >
                    <div className="flex items-start justify-between gap-1 text-xs font-medium text-[#f4f2ee]">
                      <span className="leading-snug">{sk ? sk.name : 'Trống'}</span>
                      <span className="sys-keycap shrink-0">{keyCap}</span>
                    </div>
                    {sk && preview ? (
                      <div className="font-mono-num text-[11px] text-[#7c776e]">
                        {cd > 0
                          ? `Hồi ${cd}L`
                          : preview.isSupport
                            ? `Hỗ trợ · ${preview.mpCost} MP`
                            : `${preview.minDmg}–${preview.maxDmg} · ${preview.mpCost} MP`}
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#7c776e]">—</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {WILD_DEPTH_TIERS.map((d) => {
              const active = selectedDepthId === d.id;
              const gate = isDepthTierUnlocked(char, d.id, isAdminBypass);
              return (
                <button
                  key={d.id}
                  disabled={!gate.unlocked}
                  onClick={() => setSelectedDepthId(d.id)}
                  className={`rounded-[10px] border p-3.5 text-left transition-colors space-y-1 ${
                    !gate.unlocked
                      ? 'border-[rgba(244,242,238,0.06)] bg-[#101013] opacity-55 cursor-not-allowed'
                      : active
                        ? 'border-[#d4a853]/65 bg-[#201d17] cursor-pointer'
                        : 'border-[rgba(244,242,238,0.08)] bg-[#121214] hover:border-[rgba(244,242,238,0.2)] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#f4f2ee]">
                      {!gate.unlocked && <Lock className="h-3.5 w-3.5 text-[#7c776e]" />}
                      <span>{DEPTH_SHORT_LABEL[d.id]}</span>
                    </span>
                    <span className="font-mono-num text-xs text-[#d4a853]">{d.rankRange}</span>
                  </div>
                  <div className="font-mono-num text-xs text-[#7c776e]">
                    {!gate.unlocked ? (
                      <span className="font-sans text-[11px] text-[#9c968c]">{gate.reason}</span>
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
              onClick={handleExplore}
              className="inline-flex items-center gap-2 rounded-[8px] bg-[#f4f2ee] px-5 py-2.5 text-xs font-medium text-[#0f0f11] cursor-pointer hover:bg-[#e5e2dc]"
            >
              <Dices className="h-4 w-4 stroke-[1.5]" />
              <span>Dò tìm (1d100)</span>
            </button>
            <button
              onClick={handleChallengeZoneBoss}
              className="inline-flex items-center gap-2 rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-4 py-2.5 text-xs font-medium text-[#f4f2ee] cursor-pointer hover:border-[#d4a853]/60"
            >
              <Crown className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
              <span>Boss vùng</span>
            </button>
            {worldBoss && worldBoss.hp > 0 && (
              <button
                onClick={handleHitWorldBoss}
                className="inline-flex items-center gap-2 rounded-[8px] border border-[#d4a853]/40 bg-[#d4a853]/10 px-4 py-2.5 text-xs font-medium text-[#d4a853] cursor-pointer"
              >
                <Flame className="h-4 w-4 stroke-[1.5]" />
                <span className="font-mono-num">World Boss · {Math.round(worldBoss.hp).toLocaleString()}</span>
              </button>
            )}
          </div>

          {lastLootSummary && (
            <div className="rounded-[8px] border border-[#3ea875]/35 bg-[#121916] px-3 py-2.5 font-mono-num text-xs text-[#3ea875]">
              +{lastLootSummary.exp} EXP · +{lastLootSummary.gold} LT
              {lastLootSummary.items.length > 0 && (
                <span className="font-sans text-[#b5b0a6]"> · {lastLootSummary.items.join(', ')}</span>
              )}
            </div>
          )}

          {lastTelemetry && !lastLootSummary && (
            <div className="rounded-[8px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-3 space-y-2">
              <div className="text-xs font-medium text-[#f4f2ee]">{lastTelemetry.title}</div>
              {primaryGaugeRoll && <ProbabilityGauge roll={primaryGaugeRoll} />}
            </div>
          )}
        </section>
      )}
    </div>
  );

  const rightPanel = (
    <div className="flex h-full flex-col rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.08)] px-3 py-2 shrink-0">
        <div className="inline-flex rounded-[8px] bg-[#0f0f11] p-1 gap-1">
          <button
            onClick={() => setRightTab('log')}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
              rightTab === 'log' ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
            }`}
          >
            <Dices className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Nhật ký</span>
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
          <button onClick={() => setLogs([])} className="text-[11px] text-[#7c776e] hover:text-[#f4f2ee] cursor-pointer">
            Xóa
          </button>
        )}
      </div>

      {rightTab === 'log' ? (
        <>
          <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.08)] px-3 py-1.5 font-mono-num text-[11px] text-[#7c776e] shrink-0">
            <span>Tung <b className="text-[#f4f2ee] font-medium">{sessionStats.rolls}</b></span>
            <span>Bạo <b className="text-[#d4a853] font-medium">{sessionStats.crits}</b></span>
            <span>Hạ <b className="text-[#3ea875] font-medium">{sessionStats.kills}</b></span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
            {logs.map((entry) => {
              const dotColor =
                entry.tone === 'crit' ? '#d4a853' : entry.tone === 'danger' ? '#dc4c4c' : entry.tone === 'good' ? '#3ea875' : '#7c776e';
              return (
                <div key={entry.id} className="rounded-[8px] border border-[rgba(244,242,238,0.06)] bg-[#121214] p-2.5 text-xs space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#f4f2ee] leading-snug">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} />
                      {entry.title}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#7c776e] shrink-0">{entry.gameClock}</span>
                  </div>
                  {entry.summary && <div className="text-[11px] text-[#b5b0a6]">{entry.summary}</div>}
                  {entry.rolls.length > 0 && (
                    <div className="space-y-0.5 pt-1 border-t border-[rgba(244,242,238,0.05)] font-mono-num text-[11px]">
                      {entry.rolls.map((r, i) => (
                        <div key={i} className="flex flex-wrap justify-between gap-x-2">
                          <span className="text-[#7c776e]">{r.label}</span>
                          <span className={r.success === true ? 'text-[#3ea875]' : r.success === false ? 'text-[#dc4c4c]' : 'text-[#d4a853]'}>
                            {r.rolled} ({r.formula})
                          </span>
                        </div>
                      ))}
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
              <div className="text-[#7c776e] p-2">Chưa có tin nhắn</div>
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
      {/* Calm Single-Line Header */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-[rgba(244,242,238,0.08)] bg-[#141417]/95 backdrop-blur px-4 py-2">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold text-[#f4f2ee]">{char.name}</span>
            <span className="rounded-[4px] bg-[#1e1e22] px-1.5 py-0.5 font-mono-num text-[11px] text-[#d4a853]">
              Lv.{char.level}
            </span>
            {autoPilot.enabled && (
              <button
                onClick={() => setAutoPilot((p) => ({ ...p, enabled: false }))}
                title="Nhấn để tắt Auto-Pilot [F8]"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[#3ea875]/45 bg-[#121e18] px-2 py-0.5 text-[11px] font-medium text-[#3ea875] cursor-pointer hover:bg-[#17281f]"
              >
                <Bot className="h-3 w-3 stroke-[1.8]" />
                <span className="font-mono-num">Auto {autoPilot.speed}x</span>
                {activeModal !== null && <span className="text-[#d4a853]">· Tạm dừng</span>}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 font-mono-num text-xs">
            <span className="inline-flex items-center gap-1 text-[#f4f2ee]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#dc4c4c]" />
              {Math.round(char.hp)}/{Math.round(derived.maxHp)}
            </span>
            <span className="inline-flex items-center gap-1 text-[#f4f2ee]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5b9bd5]" />
              {Math.round(char.mp)}/{Math.round(derived.maxMp)}
            </span>
            <CurrencyBadge amount={char.gold} compact />

            <div className="flex items-center gap-1 font-sans">
              <button
                onClick={() => useQuickPotion('hp')}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2 py-1 text-[11px] font-medium hover:border-[#dc4c4c]/60 cursor-pointer"
              >
                HP <span className="font-mono-num text-[#7c776e]">{hpPotCount}</span>
              </button>
              <button
                onClick={() => useQuickPotion('mp')}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2 py-1 text-[11px] font-medium hover:border-[#5b9bd5]/60 cursor-pointer"
              >
                MP <span className="font-mono-num text-[#7c776e]">{mpPotCount}</span>
              </button>
              <button
                onClick={() => setDrawerOpenLg((v) => !v)}
                className="hidden lg:inline-flex xl:hidden items-center gap-1 rounded-[6px] border border-[#d4a853]/40 bg-[#201d17] px-2 py-1 text-[11px] font-medium text-[#d4a853] cursor-pointer"
              >
                <Dices className="h-3.5 w-3.5 stroke-[1.5]" />
                Log
              </button>
              <button
                onClick={() => store.toggleMute()}
                aria-label="Âm thanh"
                className="inline-flex rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] p-1.5 text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5 stroke-[1.5]" /> : <Volume2 className="h-3.5 w-3.5 stroke-[1.5] text-[#3ea875]" />}
              </button>
              <button
                onClick={() => store.logoutCharacter()}
                aria-label="Đổi nhân vật"
                className="inline-flex rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] p-1.5 text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Only show banner for active event alert or PvP result */}
      {((globalBanner && globalBanner.expiresAt > Date.now()) || pvpResultBanner) && (
        <div className="shrink-0 border-b border-[rgba(244,242,238,0.06)] bg-[#141417] px-4 py-1.5">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 text-xs">
            {globalBanner && globalBanner.expiresAt > Date.now() ? (
              <>
                <span className="text-[#d4a853] truncate">{globalBanner.title}: {globalBanner.message}</span>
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

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 lg:overflow-hidden px-4 pt-4 pb-20 lg:pb-4">
        <div
          className={`hidden xl:grid gap-4 h-full ${
            activeModal === 'rift'
              ? 'xl:grid-cols-[216px_minmax(0,1fr)]'
              : 'xl:grid-cols-[216px_minmax(0,1fr)_316px]'
          }`}
        >
          <aside className="h-full overflow-y-auto pr-1">{sidebarContent}</aside>
          <div className="h-full overflow-y-auto pr-1">
            {activeModal === null ? combatHomeContent : renderPage(activeModal)}
          </div>
          {activeModal !== 'rift' && (
            <div className="h-full overflow-hidden">{rightPanel}</div>
          )}
        </div>

        <div className="hidden lg:grid xl:hidden lg:grid-cols-[208px_minmax(0,1fr)] gap-4 h-full relative">
          <aside className="h-full overflow-y-auto pr-1">{sidebarContent}</aside>
          <div className="h-full overflow-y-auto pr-1">
            {activeModal === null ? combatHomeContent : renderPage(activeModal)}
          </div>
          {drawerOpenLg && (
            <div className="absolute inset-y-0 right-0 z-20 w-[320px] shadow-2xl">
              <div className="relative h-full">
                <button
                  onClick={() => setDrawerOpenLg(false)}
                  aria-label="Đóng"
                  className="absolute right-2.5 top-2.5 z-10 rounded-[6px] p-1 text-[#7c776e] hover:text-[#f4f2ee] cursor-pointer"
                >
                  <X className="h-4 w-4 stroke-[1.5]" />
                </button>
                {rightPanel}
              </div>
            </div>
          )}
        </div>

        <div className="lg:hidden">
          {mobileTab === 'play' && (activeModal === null ? combatHomeContent : renderPage(activeModal))}
          {mobileTab === 'menu' && (
            <div className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4">
              {sidebarContent}
            </div>
          )}
          {mobileTab === 'log' && (
            <div className="h-[calc(100dvh-180px)] min-h-[360px] flex flex-col">
              {rightPanel}
            </div>
          )}
        </div>
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-30 flex border-t border-[rgba(244,242,238,0.1)] bg-[#141417]/95 backdrop-blur lg:hidden">
        {[
          { id: 'play' as MobileTab, label: activeModal ? 'Trang' : 'Chiến đấu', icon: <Swords className="h-4 w-4 stroke-[1.5]" /> },
          { id: 'menu' as MobileTab, label: 'Menu', icon: <LayoutGrid className="h-4 w-4 stroke-[1.5]" /> },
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

      <div className="fixed bottom-16 right-4 lg:bottom-4 z-40 flex flex-col gap-2 max-w-xs w-[calc(100vw-2rem)] sm:w-80 pointer-events-none">
        {toasts.slice(0, 3).map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start justify-between gap-2 rounded-[10px] border border-[rgba(244,242,238,0.14)] bg-[#1b1b1f]/95 px-3 py-2 text-xs shadow-lg"
          >
            <div className="min-w-0">
              <div className="font-medium text-[#f4f2ee]">{t.title}</div>
              {t.body && <div className="text-[11px] text-[#b5b0a6]">{t.body}</div>}
            </div>
            <button onClick={() => store.dismissToast(t.id)} aria-label="Đóng" className="text-[#7c776e] hover:text-[#f4f2ee] shrink-0 cursor-pointer">
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
