import type { CharacterState, DerivedStats } from './types';
import { computePlayerAttackPreview, getPlayerInjuryPenalties, type NumericEnemy, type PlayerCommandKind } from './numericCombat';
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
  autoCombat: boolean;
  autoFish: boolean;
  autoFarm: boolean;
  autoCraft: boolean;
  autoTrade: boolean;
  useSkills: boolean;
  autoCapture: boolean;
  challengeBoss: boolean;
  autoFleeLowHp: boolean;
  restBelowHpPct: number;
}

export const DEFAULT_AUTO_PILOT_CONFIG: AutoPilotConfig = {
  enabled: false,
  speed: 1,
  autoCombat: true,
  autoFish: false,
  autoFarm: false,
  autoCraft: false,
  autoTrade: false,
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
  | { kind: 'auto_fish'; reason: string }
  | { kind: 'auto_farm'; reason: string }
  | { kind: 'auto_craft'; reason: string }
  | { kind: 'auto_trade'; reason: string }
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
  canAutoFish?: boolean;
  hasFarmWork?: boolean;
  canAutoCraft?: boolean;
  hasTradeItems?: boolean;
}

function computeCaptureChance(enemy: NumericEnemy, derived: DerivedStats): number {
  const hpRatio = enemy.hp / Math.max(1, enemy.maxHp);
  return Math.min(0.92, Math.max(0.08, enemy.captureBaseRate + (1 - hpRatio) * 0.45 + (derived.captureBonus ?? 0)));
}

export function decideAutoPilotAction(ctx: AutoPilotContext): AutoPilotDecision {
  const {
    config,
    char,
    derived,
    enemies,
    skillTurnCds,
    systemTurnCd,
    hpPotCount,
    mpPotCount,
    inPvp,
    inDungeon,
    canAutoFish,
    hasFarmWork,
    canAutoCraft,
    hasTradeItems,
  } = ctx;

  if (char.isDead) {
    return { kind: 'idle', reason: 'Nhân vật đã gục' };
  }

  const hpPct = (char.hp / Math.max(1, derived.maxHp)) * 100;
  const mpPct = (char.mp / Math.max(1, derived.maxMp)) * 100;
  const stamPct = (char.stamina / Math.max(1, derived.maxStamina || 100)) * 100;
  const alive = enemies.filter((e) => e.hp > 0);

  if (alive.length === 0) {
    // STRICT ANTI-AFK: Auto-Pilot NEVER explores, fights bosses, fishes, farms, crafts, or trades automatically!
    return { kind: 'idle', reason: 'Xong trận — tự bấm Dò tìm thủ công' };
  }

  const mustGuard = alive.find(
    (e) => e.judgementArmed || (e.chargeTurns === 1 && (e.barrier ?? 0) > derived.physAtk * 1.5)
  );
  if (mustGuard) {
    return { kind: 'command', command: 'defend', targetUid: mustGuard.uid, reason: 'Thủ trước đòn lớn' };
  }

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

  if (hpPct < 35 && hpPotCount > 0) {
    return { kind: 'potion_hp', reason: 'Uống đan hồi HP' };
  }
  if (hpPct < 24 && hpPotCount === 0) {
    if (config.autoFleeLowHp && !inPvp && !inDungeon) {
      return { kind: 'command', command: 'flee', targetUid: target.uid, reason: 'HP nguy kịch — rút lui' };
    }
    return { kind: 'command', command: 'defend', targetUid: target.uid, reason: 'HP thấp — phòng thủ' };
  }

  if (capturable) {
    const pct = Math.round(computeCaptureChance(capturable, derived) * 100);
    return {
      kind: 'command',
      command: 'capture',
      targetUid: capturable.uid,
      reason: `Bắt ${capturable.name} (${pct}%)`,
    };
  }

  if (config.useSkills && mpPct < 20 && mpPotCount > 0) {
    return { kind: 'potion_mp', reason: 'Uống đan hồi MP' };
  }

  if (
    config.useSkills &&
    systemTurnCd === 0 &&
    (alive.length >= 2 || target.isBoss || target.isElite || target.hp > derived.physAtk * 2)
  ) {
    return { kind: 'command', command: 'system_skill', targetUid: target.uid, reason: 'Tuyệt kỹ Hệ thống' };
  }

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
      return { kind: 'command', command: 'skill', skillSlot: bestSupportSlot, targetUid: target.uid, reason: `Tung ${skName}` };
    }

    if (bestDmgSlot !== null) {
      return { kind: 'command', command: 'skill', skillSlot: bestDmgSlot, targetUid: target.uid, reason: `Tung ${bestDmgName}` };
    }
  }

  return { kind: 'command', command: 'basic_attack', targetUid: target.uid, reason: `Đánh ${target.name}` };
}

export function estimateAutoCombatWinChance(params: {
  char: CharacterState;
  derived: DerivedStats;
  enemies: NumericEnemy[];
  config: AutoPilotConfig;
  hpPotCount: number;
}): {
  winChancePct: number;
  verdict: 'An toàn' | 'Cân sức' | 'Nguy hiểm' | 'Rất dễ chết';
  color: string;
  hint: string;
} {
  const alive = params.enemies.filter((e) => e.hp > 0);
  if (alive.length === 0) {
    return { winChancePct: 100, verdict: 'An toàn', color: '#3ea875', hint: 'Chưa có quái' };
  }

  const inj = getPlayerInjuryPenalties(params.char);
  const effHp = Math.max(1, params.char.hp + Math.min(3, params.hpPotCount) * Math.round(params.derived.maxHp * 0.28));
  const effDef = Math.max(0, params.derived.defense * 0.55);
  const dodgeMult = Math.max(0.25, 1 - Math.max(0.03, params.derived.dodgeRate - inj.dodgePenaltyPct / 100));

  let enemyDps = inj.turnBleedDmg;
  let totalEnemyHp = 0;
  for (const e of alive) {
    totalEnemyHp += e.hp;
    const raw = e.atk * Math.max(0.85, e.intentMult || 1);
    enemyDps += Math.max(2, (raw - effDef) * dodgeMult);
  }

  const playerBaseAtk = Math.max(params.derived.physAtk, params.derived.magAtk) * inj.atkMult;
  const skillBoost = params.config.useSkills && params.char.mp >= 20 ? 1.28 : 1.0;
  // Auto-Pilot has a slight tactical penalty (-12%) so manual play is rewarded
  const hitRate = Math.max(0.35, Math.min(0.95, 0.78 - inj.hitPenaltyPct / 100));
  const critFactor = 1 + params.derived.critRate * Math.max(0.4, (params.derived.critMult || 1.6) - 1);
  const avgDef = alive.reduce((s, e) => s + e.def, 0) / alive.length;
  const playerDps = Math.max(6, (playerBaseAtk * skillBoost - avgDef * 0.38) * hitRate * critFactor * 0.88);

  const turnsToKill = totalEnemyHp / playerDps;
  const turnsToDie = effHp / Math.max(1, enemyDps);
  const ratio = turnsToDie / Math.max(0.35, turnsToKill);

  const rawPct = Math.round(100 / (1 + Math.exp(-(ratio - 1.05) * 2.2)));
  const winChancePct = Math.max(5, Math.min(96, rawPct));

  if (winChancePct >= 75) {
    return {
      winChancePct,
      verdict: 'An toàn',
      color: '#3ea875',
      hint: 'Có thể bật Auto hỗ trợ trận này',
    };
  }
  if (winChancePct >= 52) {
    return {
      winChancePct,
      verdict: 'Cân sức',
      color: '#d4a853',
      hint: 'Theo dõi HP/MP hoặc đánh tay để tối ưu',
    };
  }
  if (winChancePct >= 30) {
    return {
      winChancePct,
      verdict: 'Nguy hiểm',
      color: '#f97316',
      hint: 'Nên đánh tay, bấm Thủ [D] và dùng đan',
    };
  }
  return {
    winChancePct,
    verdict: 'Rất dễ chết',
    color: '#dc4c4c',
    hint: 'Không nên bật Auto — rút lui hoặc về Thành Trì',
  };
}
