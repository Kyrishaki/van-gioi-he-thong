import type { CharacterState, DerivedStats } from './types';
import { computePlayerAttackPreview, type NumericEnemy, type PlayerCommandKind } from './numericCombat';
import { SKILL_MAP } from './skills';

export type AutoPilotSpeed = 1 | 2 | 3;

export const AUTO_PILOT_DELAY_MS: Record<AutoPilotSpeed, number> = {
  1: 1100,
  2: 560,
  3: 280,
};

export interface AutoPilotConfig {
  enabled: boolean;
  speed: AutoPilotSpeed;
  useSkills: boolean;
  autoCapture: boolean;
  challengeBoss: boolean;
  autoFleeLowHp: boolean;
  restBelowHpPct: number;
}

export const DEFAULT_AUTO_PILOT_CONFIG: AutoPilotConfig = {
  enabled: false,
  speed: 1,
  useSkills: true,
  autoCapture: false,
  challengeBoss: false,
  autoFleeLowHp: true,
  restBelowHpPct: 55,
};

export type AutoPilotDecision =
  | { kind: 'rest'; reason: string }
  | { kind: 'explore'; reason: string }
  | { kind: 'boss'; reason: string }
  | { kind: 'potion_hp'; reason: string }
  | { kind: 'potion_mp'; reason: string }
  | { kind: 'idle'; reason: string }
  | {
      kind: 'command';
      command: PlayerCommandKind;
      skillSlot?: 0 | 1 | 2 | 3;
      targetUid?: string;
      reason: string;
    };

export interface AutoPilotContext {
  config: AutoPilotConfig;
  char: CharacterState;
  derived: DerivedStats;
  enemies: NumericEnemy[];
  skillTurnCds: [number, number, number, number];
  systemTurnCd: number;
  hpPotCount: number;
  mpPotCount: number;
  inPvp: boolean;
  inDungeon: boolean;
}

function computeCaptureChance(enemy: NumericEnemy, derived: DerivedStats): number {
  const hpRatio = enemy.hp / Math.max(1, enemy.maxHp);
  return Math.min(0.92, Math.max(0.08, enemy.captureBaseRate + (1 - hpRatio) * 0.45 + (derived.captureBonus ?? 0)));
}

export function decideAutoPilotAction(ctx: AutoPilotContext): AutoPilotDecision {
  const { config, char, derived, enemies, skillTurnCds, systemTurnCd, hpPotCount, mpPotCount, inPvp, inDungeon } = ctx;

  if (char.isDead) {
    return { kind: 'idle', reason: 'Nhân vật đã gục' };
  }

  const hpPct = (char.hp / Math.max(1, derived.maxHp)) * 100;
  const mpPct = (char.mp / Math.max(1, derived.maxMp)) * 100;
  const alive = enemies.filter((e) => e.hp > 0);

  if (alive.length === 0) {
    if (hpPct < config.restBelowHpPct || mpPct < 30) {
      return { kind: 'rest', reason: 'Hồi đầy HP/MP' };
    }
    if (config.challengeBoss && !inDungeon && !inPvp) {
      return { kind: 'boss', reason: 'Khiêu chiến Boss vùng' };
    }
    return { kind: 'explore', reason: 'Dò tìm (1d100)' };
  }

  // Pick focus target: captureable low-HP target if autoCapture is on, else lowest HP (tie-break highest ATK)
  const capturable =
    config.autoCapture && !inPvp
      ? alive.find(
          (e) =>
            !e.isPvp &&
            (e.hp / Math.max(1, e.maxHp)) * 100 <= 38 &&
            computeCaptureChance(e, derived) >= 0.42
        )
      : undefined;

  const target =
    capturable ??
    [...alive].sort((a, b) => {
      if (a.hp !== b.hp) return a.hp - b.hp;
      return b.atk - a.atk;
    })[0];

  // Survival first
  if (hpPct < 35 && hpPotCount > 0) {
    return { kind: 'potion_hp', reason: 'Uống đan hồi HP' };
  }
  if (hpPct < 24 && hpPotCount === 0) {
    if (config.autoFleeLowHp && !inPvp && !inDungeon) {
      return { kind: 'command', command: 'flee', targetUid: target.uid, reason: 'HP nguy kịch — rút lui' };
    }
    return { kind: 'command', command: 'defend', targetUid: target.uid, reason: 'HP thấp — phòng thủ' };
  }

  // Auto-Capture
  if (capturable) {
    const pct = Math.round(computeCaptureChance(capturable, derived) * 100);
    return {
      kind: 'command',
      command: 'capture',
      targetUid: capturable.uid,
      reason: `Bắt ${capturable.name} (${pct}%)`,
    };
  }

  // MP Potion when low and skills enabled
  if (config.useSkills && mpPct < 20 && mpPotCount > 0) {
    return { kind: 'potion_mp', reason: 'Uống đan hồi MP' };
  }

  // System active skill [Z]
  if (
    config.useSkills &&
    systemTurnCd === 0 &&
    (alive.length >= 2 || target.isBoss || target.isElite || target.hp > derived.physAtk * 2)
  ) {
    return { kind: 'command', command: 'system_skill', targetUid: target.uid, reason: 'Tuyệt kỹ Hệ thống' };
  }

  // Equipped skills [Q/E/R/T]
  if (config.useSkills) {
    const basicPrev = computePlayerAttackPreview(char, derived, target, null);
    const basicAvg = (basicPrev.minDmg + basicPrev.maxDmg) / 2;

    let bestSupportSlot: 0 | 1 | 2 | 3 | null = null;
    let bestDmgSlot: 0 | 1 | 2 | 3 | null = null;
    let bestDmgAvg = basicAvg * 1.1;
    let bestDmgName = '';

    for (let i = 0; i < 4; i++) {
      const slot = i as 0 | 1 | 2 | 3;
      if (skillTurnCds[slot] > 0) continue;
      const skId = char.equippedSkills[slot];
      if (!skId) continue;
      const sk = SKILL_MAP[skId];
      if (!sk) continue;
      const prev = computePlayerAttackPreview(char, derived, target, sk);
      if (char.mp < prev.mpCost) continue;
      if (prev.isSupport) {
        if (bestSupportSlot === null) bestSupportSlot = slot;
        continue;
      }
      const avg = (prev.minDmg + prev.maxDmg) / 2;
      if (avg > bestDmgAvg) {
        bestDmgAvg = avg;
        bestDmgSlot = slot;
        bestDmgName = sk.name;
      }
    }

    if (hpPct < 60 && bestSupportSlot !== null) {
      const skName = SKILL_MAP[char.equippedSkills[bestSupportSlot]!]?.name ?? 'Hỗ trợ';
      return {
        kind: 'command',
        command: 'skill',
        skillSlot: bestSupportSlot,
        targetUid: target.uid,
        reason: `Tung ${skName}`,
      };
    }

    if (bestDmgSlot !== null) {
      return {
        kind: 'command',
        command: 'skill',
        skillSlot: bestDmgSlot,
        targetUid: target.uid,
        reason: `Tung ${bestDmgName}`,
      };
    }
  }

  return {
    kind: 'command',
    command: 'basic_attack',
    targetUid: target.uid,
    reason: `Đánh ${target.name}`,
  };
}
