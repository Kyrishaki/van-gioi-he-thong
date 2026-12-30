import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Building2,
  Compass,
  Crown,
  Dices,
  Droplets,
  Fish,
  Flame,
  FlaskConical,
  Footprints,
  Hammer,
  Heart,
  Keyboard,
  LayoutGrid,
  LogOut,
  MessageSquare,
  PawPrint,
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
import { RACES } from '../../../shared/races';
import { SKILL_MAP } from '../../../shared/skills';
import { applyExpGain, computeNextLevelExp, getRealmName, MAX_LEVEL } from '../../../shared/stats';
import { SYSTEM_MAP } from '../../../shared/systems';
import { TITLE_MAP } from '../../../shared/titles';
import { ZONES } from '../../../shared/zones';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';
import { type ModalId, useGameStore } from '../store/useGameStore';
import { RankBadge } from './RankBadge';

type RightTab = 'log' | 'chat';
type LogFilter = 'all' | NumericCombatLogEntry['category'];
type MobileTab = 'play' | 'menu' | 'log';

interface NavItemDef {
  id: ModalId;
  label: string;
  hotkey?: string;
  icon: React.ReactNode;
}

interface NavGroupDef {
  title: string;
  items: NavItemDef[];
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
        <div className="flex items-center gap-2 font-mono-num tabular-nums">
          <span className="text-[11px] text-[#7c776e]">{roll.formula}</span>
          <span className="font-medium" style={{ color: toneColor }}>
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
  const worldEvent = useGameStore((s) => s.worldEvent);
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

  // Combat & RNG State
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
  const lastDungeonWaveRef = useRef<string>('');
  const lastPvpRoomRef = useRef<string>('');

  // RNG Log & Session Counters
  const [logs, setLogs] = useState<NumericCombatLogEntry[]>([]);
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const [sessionStats, setSessionStats] = useState({ rolls: 0, crits: 0, dodges: 0, kills: 0 });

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
    setLogs((prev) => [full, ...prev].slice(0, 120));
    if (entry.rolls.length > 0) {
      setSessionStats((prev) => ({ ...prev, rolls: prev.rolls + entry.rolls.length }));
    }
  }, []);

  // Welcome log
  useEffect(() => {
    if (!char) return;
    setLogs([
      {
        id: makeLogId(),
        ts: Date.now(),
        gameClock: new Date().toTimeString().slice(0, 5),
        category: 'system',
        title: 'Sẵn sàng phiêu lưu',
        summary: 'Mọi tính năng đều mở tự do. Chọn độ sâu và nhấn Dò tìm để tung xúc xắc gặp quái hoặc kỳ ngộ',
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
      title: `Dungeon ${activeDungeon.rank} · Đợt ${activeDungeon.wave}/${activeDungeon.totalWaves}`,
      summary: `${isBossWave ? 'Thủ lĩnh xuất hiện' : `${scaled.length} yêu thú xuất hiện`} (${activeDungeon.modifierName})`,
      rolls: [],
      tone: isBossWave ? 'danger' : 'warn',
    });
  }, [activeDungeon, char?.currentZone, char?.level, appendLog]);

  // PvP opponent spawn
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
      title: `Luận võ: ${activePvp.opponentName}`,
      summary: `Đấu thủ Lv.${activePvp.opponentLevel} · Lực chiến ${activePvp.opponentPowerScore.toLocaleString()}`,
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
      s.pushToast(kind === 'hp' ? 'Hết đan HP' : 'Hết đan MP', 'Mua thêm tại mục Buôn bán & Chợ', 'warn');
      return;
    }
    s.useItem(item.uid);
    appendLog({
      category: 'survival',
      title: `Dùng ${item.name}`,
      summary: kind === 'hp' ? 'Đã hồi phục sinh lực' : 'Đã hồi phục linh lực',
      rolls: [],
      tone: 'good',
    });
  }, [appendLog]);

  const handleQuickRest = () => {
    if (!char || !derived) return;
    store.updateCharacter((prev) => ({
      ...prev,
      hp: derived.maxHp,
      mp: derived.maxMp,
    }));
    sfx.playSystemDing?.();
    appendLog({
      category: 'survival',
      title: 'Nghỉ ngơi điều tức',
      summary: `Hồi đầy ${derived.maxHp.toLocaleString()} HP và ${derived.maxMp.toLocaleString()} MP`,
      rolls: [],
      tone: 'good',
    });
  };

  const handleExplore = () => {
    if (!char || !derived || enemies.some((e) => e.hp > 0)) return;
    setLastLootSummary(null);
    const res = rollWildEncounter(char.currentZone, selectedDepth, char.level, false);
    if (res.kind === 'event' && res.event) {
      const ev = res.event;
      if (ev.goldDelta && ev.goldDelta > 0) store.grantGold(ev.goldDelta, ev.title);
      if (ev.items) ev.items.forEach((it) => store.addItemToInventory(it));
      if (ev.hpDelta) {
        store.updateCharacter((prev) => ({
          ...prev,
          hp: Math.max(1, Math.min(derived.maxHp, prev.hp + ev.hpDelta!)),
        }));
      }
      setLastTelemetry({
        title: ev.title,
        summary: ev.desc,
        rolls: res.rolls,
        tone: ev.hpDelta && ev.hpDelta < 0 ? 'danger' : 'good',
      });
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
        title: `Chạm trán · ${selectedDepth.label}`,
        summary: `${res.enemies.length} mục tiêu xuất hiện`,
        rolls: res.rolls,
        tone: 'warn',
      });
      sfx.playSystemDing?.();
      appendLog({
        category: 'combat',
        title: `Chạm trán · ${selectedDepth.label}`,
        summary: `${res.enemies.length} mục tiêu xuất hiện`,
        rolls: res.rolls,
        tone: 'warn',
      });
    }
  };

  const handleChallengeZoneBoss = () => {
    if (!char || enemies.some((e) => e.hp > 0)) return;
    setLastLootSummary(null);
    const boss = spawnZoneBossEncounter(char.currentZone, char.level);
    setEnemies([boss]);
    setSelectedEnemyUid(boss.uid);
    setTurnNumber(1);
    setDefendBuff(false);
    setShieldHp(0);
    setLastTelemetry({
      title: 'Khiêu chiến thủ lĩnh',
      summary: `${boss.name} (Lv.${boss.level} · Hạng ${boss.rank})`,
      rolls: [],
      tone: 'danger',
    });
    appendLog({
      category: 'combat',
      title: `Khiêu chiến thủ lĩnh`,
      summary: `${boss.name} đã xuất hiện`,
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
      setLastTelemetry({ title: `World Boss: ${worldBoss.name}`, summary: `Gây ${dmg.toLocaleString()} DMG`, rolls, tone: isCrit ? 'crit' : 'good' });
      appendLog({
        category: 'combat',
        title: `Công kích World Boss`,
        summary: `Gây ${dmg.toLocaleString()} sát thương${isCrit ? ' (Bạo kích)' : ''}`,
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
          s.pushToast('Thăng cấp', `Đạt Lv.${expRes.level} (+${expRes.gainedLevels * 5} điểm thuộc tính)`, 'system');
        }
      }

      setLastLootSummary({ exp: totalExp, gold: totalGold, items: itemNames });
      setSessionStats((prev) => ({ ...prev, kills: prev.kills + defeated.length }));

      appendLog({
        category: 'loot',
        title: `Thu hoạch chiến lợi phẩm`,
        summary: `+${totalExp} EXP · +${totalGold} LT${itemNames.length > 0 ? ` · ${itemNames.join(', ')}` : ''}`,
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

      const skillId = skillSlotIdx !== undefined ? char.equippedSkills[skillSlotIdx] : null;
      const skillDef = skillId ? SKILL_MAP[skillId] ?? null : null;

      if (command === 'skill') {
        if (skillSlotIdx === undefined || !skillDef) return;
        if (skillTurnCds[skillSlotIdx] > 0) {
          return store.pushToast('Chiêu đang hồi', `Chờ ${skillTurnCds[skillSlotIdx]} lượt`, 'warn');
        }
        const prev = computePlayerAttackPreview(char, derived, alive[0], skillDef);
        if (char.mp < prev.mpCost) {
          return store.pushToast('Không đủ MP', `Cần ${prev.mpCost} MP`, 'warn');
        }
      } else if (command === 'system_skill' && systemTurnCd > 0) {
        return store.pushToast('Tuyệt kỹ đang hồi', `Chờ ${systemTurnCd} lượt`, 'warn');
      }

      setCombatBusy(true);
      const res = resolvePlayerCommand({
        command,
        char,
        derived,
        enemies,
        targetUid: selectedEnemyUid,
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

      if (res.escaped) {
        setEnemies([]);
        setSelectedEnemyUid(null);
        setDefendBuff(false);
        setShieldHp(0);
        setCombatBusy(false);
        if (store.activePvp) {
          store.endPvpSession(false, 'Đã rút lui khỏi đấu trường', char.gold, Math.max(800, char.pvpRating - 10));
        }
        return;
      }

      const aliveAfterPlayer = res.enemies.filter((e) => e.hp > 0);
      if (res.defeatedEnemies.length > 0) {
        processDefeatedEnemies(res.defeatedEnemies, aliveAfterPlayer);
      }

      if (aliveAfterPlayer.length === 0) {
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

      if (eTurn.dodges > 0) setSessionStats((p) => ({ ...p, dodges: p.dodges + eTurn.dodges }));

      const defeatedSide = [...eTurn.defeatedByDot, ...eTurn.defeatedByPet];
      const finalAlive = eTurn.enemies.filter((e) => e.hp > 0);
      if (defeatedSide.length > 0) {
        processDefeatedEnemies(defeatedSide, finalAlive);
      }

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
          store.updateCharacter((prev) => ({
            ...prev,
            hp: Math.max(1, prev.hp - eTurn.playerHpLoss),
          }));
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
      skillTurnCds,
      systemTurnCd,
      selectedEnemyUid,
      appendLog,
      turnNumber,
      defendBuff,
      shieldHp,
      processDefeatedEnemies,
      store,
    ]
  );

  const navigate = useCallback(
    (id: ModalId) => {
      store.setActiveModal(id);
      setMobileTab('play');
    },
    [store]
  );

  // Clean keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const tag = el?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement)?.isContentEditable) {
        return;
      }
      if (e.key === 'F1') {
        e.preventDefault();
        store.toggleHotkeysModal();
        return;
      }
      if (e.key === 'F9' && authUser?.role === 'admin') {
        e.preventDefault();
        navigate(activeModal === 'admin' ? null : 'admin');
        return;
      }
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
      else if (k === 'c') executeCommand('capture');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, authUser?.role, drawerOpenLg, executeCommand, navigate, store, useQuickPotion]);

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
  const primaryGaugeRoll = lastTelemetry?.rolls.find((r) => r.formula.includes('1d100')) ?? null;
  const activePetsCount = char.pets.filter((p) => p.active).length;

  const navGroups: NavGroupDef[] = [
    {
      title: 'Phiêu lưu & Chiến đấu',
      items: [
        { id: null, label: 'Chiến đấu & Dò tìm', icon: <Swords className="h-4 w-4 stroke-[1.5]" /> },
        { id: 'rift', label: 'Chạy Map & Phó bản', hotkey: 'B', icon: <Compass className="h-4 w-4 stroke-[1.5]" /> },
        { id: 'pvp', label: 'Đấu trường PvP', hotkey: 'V', icon: <Trophy className="h-4 w-4 stroke-[1.5]" /> },
      ],
    },
    {
      title: 'Nhân vật & Build tự do',
      items: [
        { id: 'inventory', label: 'Nhân vật & Kỹ năng', hotkey: 'I', icon: <Backpack className="h-4 w-4 stroke-[1.5]" /> },
        { id: 'system', label: 'Hệ thống', hotkey: 'H', icon: <Sparkles className="h-4 w-4 stroke-[1.5]" /> },
      ],
    },
    {
      title: 'Đời sống & Kinh tế',
      items: [
        { id: 'pets', label: 'Bắt quái & Linh thú', hotkey: 'P', icon: <PawPrint className="h-4 w-4 stroke-[1.5]" /> },
        { id: 'farm', label: 'Trồng trọt', hotkey: 'G', icon: <Sprout className="h-4 w-4 stroke-[1.5]" /> },
        { id: 'craft', label: 'Chế tạo & Luyện đan', hotkey: 'K', icon: <Hammer className="h-4 w-4 stroke-[1.5]" /> },
        { id: 'market', label: 'Buôn bán & Chợ', hotkey: 'M', icon: <Store className="h-4 w-4 stroke-[1.5]" /> },
        { id: 'fishing', label: 'Câu cá', hotkey: 'N', icon: <Fish className="h-4 w-4 stroke-[1.5]" /> },
      ],
    },
    {
      title: 'Mở rộng',
      items: [
        { id: 'guild', label: 'Công hội & Nhiệm vụ', icon: <ScrollText className="h-4 w-4 stroke-[1.5]" /> },
        { id: 'faction', label: 'Bang hội & Thành trì', icon: <Building2 className="h-4 w-4 stroke-[1.5]" /> },
        { id: 'leaderboard', label: 'Bảng xếp hạng', icon: <Crown className="h-4 w-4 stroke-[1.5]" /> },
        ...(authUser?.role === 'admin'
          ? [{ id: 'admin' as ModalId, label: 'Quản trị', hotkey: 'F9', icon: <Wrench className="h-4 w-4 stroke-[1.5]" /> }]
          : []),
      ],
    },
  ];

  const renderBadgeForNav = (id: ModalId) => {
    if (id === 'inventory' && char.unspentStatPoints > 0) {
      return <span className="font-mono-num tabular-nums text-[11px] text-[#d4a853]">+{char.unspentStatPoints}</span>;
    }
    if (id === 'pets') {
      return <span className="font-mono-num tabular-nums text-[11px] text-[#7c776e]">{activePetsCount}/{derived.maxActivePets}</span>;
    }
    if (id === null && inBattle) {
      return <span className="h-1.5 w-1.5 rounded-full bg-[#dc4c4c]" />;
    }
    return null;
  };

  const statRow = (label: string, value: string, color = '#f4f2ee') => (
    <div className="flex items-center justify-between py-1 text-[11px]">
      <span className="text-[#7c776e]">{label}</span>
      <span className="font-mono-num tabular-nums font-medium" style={{ color }}>{value}</span>
    </div>
  );

  const renderBar = (label: string, cur: number, max: number, color: string) => (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-[#b5b0a6]">{label}</span>
        <span className="font-mono-num tabular-nums text-[#f4f2ee]">
          {Math.round(cur).toLocaleString()}
          <span className="text-[#7c776e]"> / {Math.round(max).toLocaleString()}</span>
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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-4">
      <nav aria-label="Điều hướng chính" className="space-y-5">
        {navGroups.map((grp) => (
          <div key={grp.title} className="space-y-1">
            <div className="px-2.5 pb-1 text-[11px] font-medium text-[#7c776e]">{grp.title}</div>
            {grp.items.map((item) => {
              const active = activeModal === item.id;
              return (
                <button
                  key={item.id ?? 'home'}
                  onClick={() => navigate(item.id)}
                  className={`flex h-9 w-full items-center justify-between gap-2 rounded-[8px] px-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#222227] text-[#f4f2ee] border-l-2 border-[#d4a853]'
                      : 'text-[#b5b0a6] hover:bg-[#1a1a1e] hover:text-[#f4f2ee]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={active ? 'text-[#d4a853]' : 'text-[#7c776e]'}>{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {renderBadgeForNav(item.id)}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Quiet Compact Combat Stats Summary */}
      <div className="rounded-[10px] border border-[rgba(244,242,238,0.07)] bg-[#141417] p-3">
        <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-[rgba(244,242,238,0.06)] text-[11px]">
          <span className="font-medium text-[#b5b0a6]">Lực chiến</span>
          <span className="font-mono-num tabular-nums font-semibold text-[#d4a853]">
            {derived.powerScore.toLocaleString()}
          </span>
        </div>
        {statRow('ATK / MATK', `${Math.round(derived.physAtk)} / ${Math.round(derived.magAtk)}`)}
        {statRow('DEF', Math.round(derived.defense).toLocaleString())}
        {statRow('Trúng', `${basicPreview.hitChancePct}%`, '#3ea875')}
        {statRow('Bạo kích', `${Math.round(derived.critRate * 100)}% (x${derived.critMult.toFixed(1)})`, '#d4a853')}
        {statRow('Né đòn', `${Math.round(derived.dodgeRate * 100)}%`)}
      </div>
    </div>
  );

  const combatHomeContent = (
    <div className="space-y-4">
      {/* Zone Header + Instant Rest */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] px-4 py-3.5">
        <div className="min-w-0">
          <div className="text-[11px] text-[#7c776e]">Vùng hiện tại</div>
          <h1 className="text-base font-semibold text-[#f4f2ee]">
            {ZONES[char.currentZone]?.name ?? 'Đại Lục Vạn Giới'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleQuickRest}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] px-3 py-1.5 text-xs font-medium text-[#f4f2ee] hover:border-[#3ea875]/60 cursor-pointer"
          >
            <Heart className="h-3.5 w-3.5 stroke-[1.5] text-[#3ea875]" />
            <span>Hồi đầy HP / MP</span>
          </button>
          <button
            onClick={() => navigate('rift')}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] px-3 py-1.5 text-xs font-medium text-[#b5b0a6] hover:text-[#f4f2ee] hover:border-[#d4a853]/50 cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Đổi Map / Phó bản</span>
          </button>
        </div>
      </section>

      {/* ACTIVE COMBAT */}
      {inBattle ? (
        <section className="rounded-[12px] border border-[rgba(212,168,83,0.28)] bg-[#161619] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[rgba(244,242,238,0.08)]">
            <h2 className="text-sm font-medium text-[#f4f2ee] flex items-center gap-2">
              <Swords className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
              <span>
                {activePvp
                  ? `Luận võ PvP · Lượt ${turnNumber}`
                  : activeDungeon
                    ? `Dungeon ${activeDungeon.rank} (Đợt ${activeDungeon.wave}/${activeDungeon.totalWaves}) · Lượt ${turnNumber}`
                    : `Giao tranh · Lượt ${turnNumber}`}
              </span>
            </h2>
            <span className="font-mono-num tabular-nums text-xs text-[#7c776e]">
              {aliveCount} mục tiêu
            </span>
          </div>

          {/* Enemy Target Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {enemies.map((e) => {
              const selected = targetEnemy?.uid === e.uid;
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
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: e.color }} />
                      <span className="text-sm font-medium text-[#f4f2ee] leading-snug">{e.name}</span>
                    </div>
                    <RankBadge rank={e.rank} size="sm" />
                  </div>
                  {renderBar(`Lv.${e.level} HP`, e.hp, e.maxHp, '#dc4c4c')}
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono-num tabular-nums text-[11px] text-[#b5b0a6]">
                    <span>ATK {e.atk} · DEF {e.def} · EXP {e.expReward}</span>
                    <span className="inline-flex items-center gap-1 text-[#d4a853]">
                      <IntentIcon kind={e.intent} />
                      {intent.label}
                    </span>
                  </div>
                  {e.statuses.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {e.statuses.map((st, idx) => (
                        <span key={idx} className="rounded-[4px] bg-[#1e1e22] px-1.5 py-0.5 font-mono-num text-[11px] text-[#b5b0a6]">
                          {st.kind} · {st.turns}L
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Live Dice & Probability Strip */}
          {lastTelemetry && (
            <div className="rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#121214] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#f4f2ee]">{lastTelemetry.summary}</span>
                <span className="font-mono-num text-[11px] text-[#7c776e]">{lastTelemetry.title}</span>
              </div>
              {primaryGaugeRoll && <ProbabilityGauge roll={primaryGaugeRoll} />}
            </div>
          )}

          {/* Command Deck */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
              <button
                onClick={() => executeCommand('basic_attack')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[#d4a853]/55 bg-[#201d17] p-3 text-left hover:bg-[#2a251c] disabled:opacity-45 cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-[#f4f2ee]">
                  <span>Đánh thường</span>
                  <span className="sys-keycap">A</span>
                </div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#b5b0a6]">
                  {basicPreview.hitChancePct}% · {basicPreview.minDmg}–{basicPreview.maxDmg}
                </div>
              </button>

              <button
                onClick={() => executeCommand('defend')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-3 text-left hover:bg-[#232328] disabled:opacity-45 cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-[#f4f2ee]">
                  <span>Phòng thủ</span>
                  <span className="sys-keycap">D</span>
                </div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#3ea875]">
                  +45% DEF · +MP
                </div>
              </button>

              <button
                onClick={() => executeCommand('system_skill')}
                disabled={combatBusy || systemTurnCd > 0}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-3 text-left hover:bg-[#232328] disabled:opacity-40 cursor-pointer space-y-1"
              >
                <div className="flex items-start justify-between gap-1 text-xs font-medium text-[#f4f2ee]">
                  <span className="leading-snug">{sysDef?.activeSkillName ?? 'Tuyệt kỹ'}</span>
                  <span className="sys-keycap shrink-0">Z</span>
                </div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#d4a853]">
                  {systemTurnCd > 0 ? `Hồi ${systemTurnCd}L` : 'Hệ thống'}
                </div>
              </button>

              <button
                onClick={() => executeCommand('capture')}
                disabled={combatBusy || !targetEnemy || Boolean(targetEnemy.isPvp)}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-3 text-left hover:border-[#3ea875]/60 disabled:opacity-40 cursor-pointer space-y-1"
              >
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-[#f4f2ee]">
                  <span>Bắt quái</span>
                  <span className="sys-keycap">C</span>
                </div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#3ea875]">
                  {targetEnemy && !targetEnemy.isPvp
                    ? `${Math.min(92, Math.max(8, Math.round((targetEnemy.captureBaseRate + (1 - targetEnemy.hp / Math.max(1, targetEnemy.maxHp)) * 0.45 + (derived.captureBonus ?? 0)) * 100)))}%`
                    : '—'}
                </div>
              </button>

              <button
                onClick={() => executeCommand('flee')}
                disabled={combatBusy}
                className="rounded-[10px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] p-3 text-left hover:bg-[#232328] disabled:opacity-45 cursor-pointer space-y-1"
              >
                <div className="text-xs font-medium text-[#f4f2ee]">Rút lui</div>
                <div className="font-mono-num tabular-nums text-[11px] text-[#7c776e]">
                  Thoát {Math.min(92, Math.max(20, Math.round(52 + (char.baseStats?.agi ?? 10) * 0.65)))}%
                </div>
              </button>
            </div>

            {/* 4 Equipped Skills (NO tier badges on combat skill slots) */}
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
                    className="rounded-[10px] border border-[rgba(244,242,238,0.09)] bg-[#121214] p-3 text-left hover:border-[#d4a853]/50 disabled:opacity-40 cursor-pointer space-y-1"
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
          </div>
        </section>
      ) : (
        /* EXPLORE & ENCOUNTER LAUNCHER */
        <>
          <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-[#f4f2ee]">Chọn độ sâu dò tìm</h2>
              <span className="text-xs text-[#7c776e]">Mọi khu vực đều mở tự do</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {WILD_DEPTH_TIERS.map((d) => {
                const active = selectedDepthId === d.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => setSelectedDepthId(d.id)}
                    className={`rounded-[10px] border p-3.5 text-left transition-colors cursor-pointer space-y-1.5 ${
                      active
                        ? 'border-[#d4a853]/65 bg-[#201d17]'
                        : 'border-[rgba(244,242,238,0.08)] bg-[#121214] hover:border-[rgba(244,242,238,0.2)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#f4f2ee]">{d.label}</span>
                      <span className="font-mono-num tabular-nums text-xs text-[#d4a853]">{d.rankRange}</span>
                    </div>
                    <p className="text-xs text-[#7c776e] leading-snug">{d.desc}</p>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono-num tabular-nums text-[11px] text-[#b5b0a6]">
                      <span>Quái {d.monsterChancePct}%</span>
                      <span>Tinh anh {d.eliteChancePct}%</span>
                      <span>Boss {d.bossChancePct}%</span>
                      <span className="text-[#3ea875]">Thưởng x{d.rewardMult.toFixed(1)}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                onClick={handleExplore}
                className="inline-flex items-center gap-2 rounded-[8px] bg-[#f4f2ee] px-5 py-2.5 text-xs font-medium text-[#0f0f11] cursor-pointer hover:bg-[#e5e2dc]"
              >
                <Dices className="h-4 w-4 stroke-[1.5]" />
                <span>Dò tìm ngẫu nhiên (1d100)</span>
              </button>
              <button
                onClick={handleChallengeZoneBoss}
                className="inline-flex items-center gap-2 rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-4 py-2.5 text-xs font-medium text-[#f4f2ee] cursor-pointer hover:border-[#d4a853]/60"
              >
                <Crown className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
                <span>Khiêu chiến thủ lĩnh</span>
              </button>
              {worldBoss && worldBoss.hp > 0 && (
                <button
                  onClick={handleHitWorldBoss}
                  className="inline-flex items-center gap-2 rounded-[8px] border border-[#d4a853]/40 bg-[#d4a853]/10 px-4 py-2.5 text-xs font-medium text-[#d4a853] cursor-pointer hover:bg-[#d4a853]/18"
                >
                  <Flame className="h-4 w-4 stroke-[1.5]" />
                  <span className="font-mono-num tabular-nums">World Boss · {Math.round(worldBoss.hp).toLocaleString()} HP</span>
                </button>
              )}
            </div>
          </section>

          {/* Last Loot or Event Summary */}
          {lastLootSummary && (
            <section className="rounded-[12px] border border-[#3ea875]/35 bg-[#121916] p-4 space-y-1.5 text-xs">
              <div className="font-medium text-[#3ea875]">Chiến lợi phẩm đã tự động thu vào hành trang</div>
              <div className="font-mono-num tabular-nums text-[#f4f2ee]">
                +{lastLootSummary.exp} EXP · +{lastLootSummary.gold} LT
                {lastLootSummary.items.length > 0 && (
                  <span className="font-sans text-[#b5b0a6]"> · {lastLootSummary.items.join(', ')}</span>
                )}
              </div>
            </section>
          )}

          {lastTelemetry && !lastLootSummary && (
            <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#f4f2ee]">{lastTelemetry.title}</span>
                <span className="text-[#b5b0a6]">{lastTelemetry.summary}</span>
              </div>
              {primaryGaugeRoll && <ProbabilityGauge roll={primaryGaugeRoll} />}
            </section>
          )}

          {/* Free-Build Loadout Preview */}
          <section className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-medium text-[#b5b0a6]">Bộ chiêu & Build hiện tại</h2>
              <button
                onClick={() => navigate('inventory')}
                className="text-xs font-medium text-[#d4a853] hover:underline cursor-pointer"
              >
                Tùy biến tự do
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['Q', 'E', 'R', 'T'] as const).map((k, idx) => {
                const skId = char.equippedSkills[idx];
                const sk = skId ? SKILL_MAP[skId] : null;
                return (
                  <div key={k} className="rounded-[8px] border border-[rgba(244,242,238,0.07)] bg-[#121214] p-2.5 text-xs">
                    <div className="flex items-center justify-between gap-1 text-[#7c776e] text-[11px]">
                      <span>Ô kỹ năng</span>
                      <span className="sys-keycap">{k}</span>
                    </div>
                    <div className="mt-1 font-medium text-[#f4f2ee] leading-snug">
                      {sk ? sk.name : 'Trống'}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );

  const rightPanel = (
    <div className="flex h-full flex-col rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.08)] px-3 py-2.5 shrink-0">
        <div className="inline-flex rounded-[8px] bg-[#0f0f11] p-1 gap-1">
          <button
            onClick={() => setRightTab('log')}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
              rightTab === 'log' ? 'bg-[#26262b] text-[#f4f2ee]' : 'text-[#7c776e] hover:text-[#f4f2ee]'
            }`}
          >
            <Dices className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Nhật ký xúc xắc</span>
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
          <button onClick={() => setLogs([])} className="text-[11px] font-medium text-[#7c776e] hover:text-[#f4f2ee] cursor-pointer">
            Xóa
          </button>
        )}
      </div>

      {rightTab === 'log' ? (
        <>
          <div className="grid grid-cols-4 border-b border-[rgba(244,242,238,0.08)] px-3 py-2 text-center font-mono-num tabular-nums text-[11px] shrink-0">
            <div><div className="text-[#7c776e]">Tung</div><div className="font-medium text-[#f4f2ee]">{sessionStats.rolls}</div></div>
            <div><div className="text-[#7c776e]">Bạo</div><div className="font-medium text-[#d4a853]">{sessionStats.crits}</div></div>
            <div><div className="text-[#7c776e]">Né</div><div className="font-medium text-[#b5b0a6]">{sessionStats.dodges}</div></div>
            <div><div className="text-[#7c776e]">Hạ</div><div className="font-medium text-[#3ea875]">{sessionStats.kills}</div></div>
          </div>

          <div className="flex flex-wrap gap-1 border-b border-[rgba(244,242,238,0.08)] px-3 py-2 shrink-0">
            {[
              { id: 'all' as LogFilter, label: 'Tất cả' },
              { id: 'combat' as LogFilter, label: 'Chiến đấu' },
              { id: 'explore' as LogFilter, label: 'Dò tìm' },
              { id: 'loot' as LogFilter, label: 'Rơi đồ' },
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

          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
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
                  <div key={entry.id} className="rounded-[8px] border border-[rgba(244,242,238,0.07)] bg-[#121214] p-2.5 text-xs space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: dotColor }} />
                        <span className="font-medium text-[#f4f2ee] leading-snug">{entry.title}</span>
                      </div>
                      <span className="font-mono-num tabular-nums text-[11px] text-[#7c776e] shrink-0">{entry.gameClock}</span>
                    </div>
                    <p className="text-[11px] text-[#b5b0a6] leading-relaxed">{entry.summary}</p>
                    {entry.rolls.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-[rgba(244,242,238,0.05)] font-mono-num tabular-nums text-[11px]">
                        {entry.rolls.map((r, i) => (
                          <div key={i} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                            <span className="text-[#7c776e] leading-snug">{r.label}</span>
                            <span className={r.success === true ? 'text-[#3ea875]' : r.success === false ? 'text-[#dc4c4c]' : 'text-[#d4a853]'}>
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
            <button type="submit" aria-label="Gửi tin nhắn" className="rounded-[8px] bg-[#f4f2ee] px-3 py-2 text-[#0f0f11] cursor-pointer hover:bg-[#e5e2dc]">
              <Send className="h-4 w-4 stroke-[1.5]" />
            </button>
          </form>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] w-full bg-[#0f0f11] text-[#f4f2ee] flex flex-col lg:overflow-hidden">
      {/* Slim Top Telemetry Bar */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-[rgba(244,242,238,0.08)] bg-[#141417]/95 backdrop-blur px-4 py-2">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#f4f2ee]">{char.name}</span>
              <span className="rounded-[4px] bg-[#1e1e22] px-1.5 py-0.5 font-mono-num tabular-nums text-[11px] text-[#d4a853]">
                Lv.{char.level}/{MAX_LEVEL}
              </span>
              {activeTitle && <span className="hidden sm:inline text-xs text-[#b5b0a6]">{activeTitle.name}</span>}
              <span className="hidden xl:inline text-xs text-[#7c776e]">
                {getRealmName(char.level)} · {raceDef?.shortName ?? char.raceId} · {sysDef?.name ?? char.systemId}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-mono-num tabular-nums text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#f4f2ee]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#dc4c4c]" />
              {Math.round(char.hp)}/{Math.round(derived.maxHp)} HP
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#f4f2ee]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5b9bd5]" />
              {Math.round(char.mp)}/{Math.round(derived.maxMp)} MP
            </span>
            <span className="hidden sm:inline text-[#7c776e]">
              EXP {Math.round(char.exp)}/{Math.round(expNeeded)}
            </span>
            <span className="text-[#d4a853] font-medium">{Math.round(char.gold).toLocaleString()} LT</span>

            <div className="flex items-center gap-1">
              <button
                onClick={() => useQuickPotion('hp')}
                title="Hồi HP [1]"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2 py-1 text-[11px] font-sans font-medium text-[#f4f2ee] hover:border-[#dc4c4c]/60 cursor-pointer"
              >
                <span>HP</span>
                <span className="font-mono-num text-[#7c776e]">{hpPotCount}</span>
              </button>
              <button
                onClick={() => useQuickPotion('mp')}
                title="Hồi MP [2]"
                className="inline-flex items-center gap-1 rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] px-2 py-1 text-[11px] font-sans font-medium text-[#f4f2ee] hover:border-[#5b9bd5]/60 cursor-pointer"
              >
                <span>MP</span>
                <span className="font-mono-num text-[#7c776e]">{mpPotCount}</span>
              </button>
              <button
                onClick={() => setDrawerOpenLg((v) => !v)}
                className="hidden lg:inline-flex xl:hidden items-center gap-1 rounded-[6px] border border-[#d4a853]/40 bg-[#201d17] px-2 py-1 text-[11px] font-sans font-medium text-[#d4a853] cursor-pointer"
              >
                <Dices className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Log</span>
              </button>
              <button
                onClick={() => store.toggleHotkeysModal()}
                title="Phím tắt [F1]"
                className="hidden md:inline-flex rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] p-1.5 text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
              >
                <Keyboard className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
              <button
                onClick={() => store.toggleMute()}
                title={muted ? 'Bật âm' : 'Tắt âm'}
                className="inline-flex rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] p-1.5 text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5 stroke-[1.5]" /> : <Volume2 className="h-3.5 w-3.5 stroke-[1.5] text-[#3ea875]" />}
              </button>
              <button
                onClick={() => store.logoutCharacter()}
                title="Đổi nhân vật"
                className="inline-flex rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#1b1b1f] p-1.5 text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 stroke-[1.5]" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Quiet Event / PvP Banner */}
      {((globalBanner && globalBanner.expiresAt > Date.now()) || pvpResultBanner || (worldEvent && !worldEvent.claimedByName)) && (
        <div className="shrink-0 border-b border-[rgba(244,242,238,0.06)] bg-[#141417] px-4 py-1.5">
          <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 text-xs">
            {globalBanner && globalBanner.expiresAt > Date.now() ? (
              <>
                <span className="text-[#d4a853] truncate">{globalBanner.title}: {globalBanner.message}</span>
                <button onClick={() => store.clearGlobalBanner()} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
              </>
            ) : pvpResultBanner ? (
              <>
                <span className={pvpResultBanner.won ? 'text-[#3ea875]' : 'text-[#dc4c4c]'}>
                  {pvpResultBanner.won ? 'Thắng luận võ' : 'Thua luận võ'}: {pvpResultBanner.text}
                </span>
                <button onClick={() => store.clearPvpResultBanner()} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
              </>
            ) : worldEvent ? (
              <span className="text-[#b5b0a6] truncate">
                Sự kiện: <span className="text-[#f4f2ee]">{worldEvent.title}</span> tại {ZONES[worldEvent.zone]?.name ?? worldEvent.zone}
              </span>
            ) : null}
          </div>
        </div>
      )}

      {/* Main Single-Page App Shell */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 lg:overflow-hidden px-4 pt-4 pb-20 lg:pb-4">
        {/* Desktop xl+: Sidebar | Fluid Page/Combat | Live Dice & Chat */}
        <div className="hidden xl:grid xl:grid-cols-[232px_minmax(0,1fr)_328px] gap-4 h-full">
          <aside className="h-full overflow-y-auto pr-1">{sidebarContent}</aside>
          <div className="h-full overflow-y-auto pr-1">
            {activeModal === null ? combatHomeContent : renderPage(activeModal)}
          </div>
          <div className="h-full overflow-hidden">{rightPanel}</div>
        </div>

        {/* Desktop lg (1024-1279px): Sidebar | Fluid Page/Combat + Drawer */}
        <div className="hidden lg:grid xl:hidden lg:grid-cols-[224px_minmax(0,1fr)] gap-4 h-full relative">
          <aside className="h-full overflow-y-auto pr-1">{sidebarContent}</aside>
          <div className="h-full overflow-y-auto pr-1">
            {activeModal === null ? combatHomeContent : renderPage(activeModal)}
          </div>
          {drawerOpenLg && (
            <div className="absolute inset-y-0 right-0 z-20 w-[340px] shadow-2xl">
              <div className="relative h-full">
                <button
                  onClick={() => setDrawerOpenLg(false)}
                  aria-label="Đóng nhật ký"
                  className="absolute right-2.5 top-2.5 z-10 rounded-[6px] p-1 text-[#7c776e] hover:text-[#f4f2ee] cursor-pointer"
                >
                  <X className="h-4 w-4 stroke-[1.5]" />
                </button>
                {rightPanel}
              </div>
            </div>
          )}
        </div>

        {/* Mobile / Tablet (< 1024px) */}
        <div className="lg:hidden">
          {mobileTab === 'play' && (activeModal === null ? combatHomeContent : renderPage(activeModal))}
          {mobileTab === 'menu' && (
            <div className="rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#161619] p-4">
              {sidebarContent}
            </div>
          )}
          {mobileTab === 'log' && (
            <div className="h-[calc(100dvh-190px)] min-h-[360px] flex flex-col">
              {rightPanel}
            </div>
          )}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex border-t border-[rgba(244,242,238,0.1)] bg-[#141417]/95 backdrop-blur lg:hidden">
        {[
          { id: 'play' as MobileTab, label: activeModal ? 'Trang hiện tại' : 'Chiến đấu', icon: <Swords className="h-4 w-4 stroke-[1.5]" /> },
          { id: 'menu' as MobileTab, label: 'Tính năng', icon: <LayoutGrid className="h-4 w-4 stroke-[1.5]" /> },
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

      {/* Dismissible Bottom-Right Toasts */}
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
