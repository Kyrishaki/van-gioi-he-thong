import { getEffectiveSkillMpCost } from './alchemy';
import { getSkillTurnCooldown, isSkillSupport } from './numericCombat';
import { getPlaystyle, getSkillTrait } from './playstyles';
import { SKILL_MAP } from './skills';
import { computeDerivedStats } from './stats';
import { SYSTEM_MAP } from './systems';
import type { CharacterState } from './types';

/**
 * Simultaneous-turn duel. Both sides pick in secret, then the round resolves once.
 * quick beats charge, charge beats guard, guard beats quick and skills.
 */
export type DuelMove = 'quick' | 'charge' | 'guard' | 'skill0' | 'skill1' | 'skill2' | 'skill3' | 'ultimate';

export const DUEL_ROUND_MS = 20_000;
export const DUEL_MAX_ROUNDS = 20;
export const DUEL_MAX_TIMEOUTS = 3;

export interface DuelSkill {
  move: DuelMove;
  name: string;
  mpCost: number;
  cooldown: number;
  cdLeft: number;
  power: number;
  support: boolean;
  label: string;
}

export interface DuelFighter {
  charId: string;
  name: string;
  level: number;
  systemId: string;
  playstyle: string;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  speed: number;
  critPct: number;
  skills: DuelSkill[];
  timeouts: number;
  damageDealt: number;
}

export interface DuelEvent {
  /** Index of the acting fighter. */
  actor: 0 | 1;
  move: DuelMove;
  text: string;
  damage: number;
  heal: number;
  tone: 'hit' | 'crit' | 'blocked' | 'interrupt' | 'break' | 'support' | 'guard';
}

export interface DuelRoundResult {
  fighters: [DuelFighter, DuelFighter];
  events: DuelEvent[];
  winner: 0 | 1 | null;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function buildDuelFighter(charId: string, name: string, state: CharacterState): DuelFighter {
  const d = computeDerivedStats(state);
  const sys = SYSTEM_MAP[state.systemId];
  const style = getPlaystyle(state.systemId);
  const skills: DuelSkill[] = [];
  (state.equippedSkills ?? []).forEach((id, i) => {
    const sk = id ? SKILL_MAP[id] : null;
    if (!sk || i > 3) return;
    skills.push({
      move: `skill${i}` as DuelMove,
      name: sk.name,
      mpCost: getEffectiveSkillMpCost(sk.mpCost, d.mpCostMult ?? 1),
      cooldown: clamp(getSkillTurnCooldown(sk) + 1, 2, 5),
      cdLeft: 0,
      power: clamp(1.15 + sk.powerScale * 0.12, 1.2, 1.7),
      support: isSkillSupport(sk),
      label: getSkillTrait(sk).label,
    });
  });
  skills.push({
    move: 'ultimate',
    name: sys?.activeSkillName ?? 'Tuyệt kỹ',
    mpCost: Math.max(15, Math.round((sys?.activeMpCost ?? 22) * (d.mpCostMult ?? 1))),
    cooldown: 5,
    // The first ultimate has to be earned
    cdLeft: 2,
    power: 1.9,
    support: style.id === 'healer' || style.id === 'guardian',
    label: style.name,
  });
  return {
    charId,
    name,
    level: state.level,
    systemId: state.systemId,
    playstyle: style.name,
    hp: d.maxHp,
    maxHp: d.maxHp,
    mp: d.maxMp,
    maxMp: d.maxMp,
    atk: Math.max(10, d.physAtk, d.magAtk),
    def: Math.max(5, d.defense),
    speed: (state.baseStats?.agi ?? 10) + (state.allocatedStats?.agi ?? 0),
    critPct: clamp(Math.round((d.critRate ?? 0.08) * 100), 5, 45),
    skills,
    timeouts: 0,
    damageDealt: 0,
  };
}

/** Why a move is not available, or null. */
export function getDuelMoveBlock(f: DuelFighter, move: DuelMove): string | null {
  if (move === 'quick' || move === 'charge' || move === 'guard') return null;
  const sk = f.skills.find((s) => s.move === move);
  if (!sk) return 'Chưa gắn chiêu';
  if (sk.cdLeft > 0) return `Hồi ${sk.cdLeft} lượt`;
  if (f.mp < sk.mpCost) return `Cần ${sk.mpCost} MP`;
  return null;
}

/** One ordinary blow takes about 12% of the other side's health; stats tilt it, never decide it alone. */
function baseDamage(a: DuelFighter, d: DuelFighter): number {
  const tilt = clamp(Math.pow(a.atk / Math.max(1, a.atk * 0.5 + d.def), 0.5), 0.75, 1.3);
  const size = clamp(Math.pow(a.maxHp / Math.max(1, d.maxHp), 0.25), 0.8, 1.25);
  return d.maxHp * 0.12 * tilt * size;
}

export function resolveDuelRound(
  input: [DuelFighter, DuelFighter],
  moves: [DuelMove, DuelMove],
  rng: () => number = Math.random
): DuelRoundResult {
  const f = input.map((x) => ({ ...x, skills: x.skills.map((s) => ({ ...s })) })) as [DuelFighter, DuelFighter];
  const use = moves.map((m, i) => (getDuelMoveBlock(f[i], m) ? 'guard' : m)) as [DuelMove, DuelMove];
  const events: DuelEvent[] = [];
  const first: 0 | 1 = f[0].speed === f[1].speed ? (rng() < 0.5 ? 0 : 1) : f[0].speed > f[1].speed ? 0 : 1;
  const order: Array<0 | 1> = first === 0 ? [0, 1] : [1, 0];

  for (const s of f) for (const sk of s.skills) sk.cdLeft = Math.max(0, sk.cdLeft - 1);

  // Support skills protect for the whole round, whoever is faster
  const shield: [number, number] = [0, 0];
  const activeSkill = use.map((m, i) => f[i].skills.find((s) => s.move === m) ?? null);
  for (const i of order) {
    const sk = activeSkill[i];
    if (!sk) continue;
    f[i].mp -= sk.mpCost;
    sk.cdLeft = sk.cooldown;
    if (sk.support) {
      const heal = Math.round(f[i].maxHp * (sk.move === 'ultimate' ? 0.16 : 0.09));
      f[i].hp = Math.min(f[i].maxHp, f[i].hp + heal);
      shield[i] = Math.round(f[i].maxHp * (sk.move === 'ultimate' ? 0.14 : 0.09));
      events.push({ actor: i, move: use[i], damage: 0, heal, tone: 'support', text: `${f[i].name} dùng ${sk.name}, hồi ${heal} và dựng khiên ${shield[i]}` });
    }
  }
  for (const i of order) {
    if (use[i] !== 'guard') continue;
    f[i].mp = Math.min(f[i].maxMp, f[i].mp + Math.round(f[i].maxMp * 0.12));
    events.push({ actor: i, move: 'guard', damage: 0, heal: 0, tone: 'guard', text: `${f[i].name} thủ thế` });
  }

  for (const i of order) {
    const j = (1 - i) as 0 | 1;
    const me = f[i];
    const foe = f[j];
    if (me.hp <= 0) break;
    const move = use[i];
    const sk = activeSkill[i];
    if (move === 'guard' || sk?.support) continue;

    if (move === 'charge' && use[j] === 'quick') {
      events.push({ actor: i, move, damage: 0, heal: 0, tone: 'interrupt', text: `${me.name} đang tụ lực thì bị ${foe.name} đánh ngắt` });
      continue;
    }

    let mult = move === 'quick' ? 1 : move === 'charge' ? 1.55 : sk?.power ?? 1;
    let tone: DuelEvent['tone'] = 'hit';
    let note = '';
    if (use[j] === 'guard') {
      if (move === 'charge') {
        mult *= 1.3;
        tone = 'break';
        note = ', phá vỡ thế thủ';
      } else {
        mult *= 0.35;
        tone = 'blocked';
        note = ', bị chặn phần lớn';
      }
    } else if (move === 'quick' && use[j] === 'charge') {
      mult *= 1.35;
      note = ', trúng lúc đối thủ sơ hở';
    }
    const crit = tone !== 'blocked' && Math.floor(rng() * 100) + 1 <= me.critPct;
    if (crit) {
      mult *= 1.4;
      if (tone === 'hit') tone = 'crit';
      note += ', bạo kích';
    }
    let dmg = Math.max(1, Math.round(baseDamage(me, foe) * mult * (0.92 + rng() * 0.16)));
    const soaked = Math.min(shield[j], dmg);
    shield[j] -= soaked;
    dmg -= soaked;
    foe.hp = Math.max(0, foe.hp - dmg);
    me.damageDealt += dmg;
    const moveName = move === 'quick' ? 'đánh nhanh' : move === 'charge' ? 'tung đòn tụ lực' : `dùng ${sk?.name ?? 'chiêu'}`;
    events.push({ actor: i, move, damage: dmg, heal: 0, tone, text: `${me.name} ${moveName}, gây ${dmg}${note}${soaked ? `, khiên đỡ ${soaked}` : ''}` });

    if (tone === 'blocked') {
      const back = Math.max(1, Math.round(baseDamage(foe, me) * 0.55));
      me.hp = Math.max(0, me.hp - back);
      foe.damageDealt += back;
      events.push({ actor: j, move: 'guard', damage: back, heal: 0, tone: 'hit', text: `${foe.name} phản đòn, gây ${back}` });
    }
    if (foe.hp <= 0) break;
  }

  const winner = f[1].hp <= 0 ? 0 : f[0].hp <= 0 ? 1 : null;
  return { fighters: f, events, winner };
}

/** When the round limit is reached: healthier side wins, then whoever dealt more. */
export function judgeDuel(f: [DuelFighter, DuelFighter]): 0 | 1 {
  const a = f[0].hp / f[0].maxHp;
  const b = f[1].hp / f[1].maxHp;
  if (Math.abs(a - b) > 0.001) return a > b ? 0 : 1;
  return f[0].damageDealt >= f[1].damageDealt ? 0 : 1;
}

/** Practice opponent: reads the last few moves of the player, but not perfectly. */
export function pickDuelAiMove(me: DuelFighter, foeHistory: DuelMove[], rng: () => number = Math.random): DuelMove {
  const ready = me.skills.filter((s) => !getDuelMoveBlock(me, s.move));
  if (me.hp / me.maxHp < 0.4) {
    const heal = ready.find((s) => s.support);
    if (heal && rng() < 0.7) return heal.move;
  }
  const attack = ready.filter((s) => !s.support);
  if (attack.length > 0 && rng() < 0.35) return attack[Math.floor(rng() * attack.length)].move;
  const last = foeHistory.slice(-4);
  if (last.length > 0 && rng() < 0.45) {
    const guess = last[Math.floor(rng() * last.length)];
    if (guess === 'guard') return 'charge';
    if (guess === 'charge') return 'quick';
    return 'guard';
  }
  const r = rng();
  return r < 0.45 ? 'quick' : r < 0.72 ? 'charge' : 'guard';
}

export const DUEL_MOVE_INFO: Record<'quick' | 'charge' | 'guard', { name: string; beats: string }> = {
  quick: { name: 'Đánh nhanh', beats: 'Ngắt Tụ lực' },
  charge: { name: 'Tụ lực', beats: 'Phá Thủ' },
  guard: { name: 'Thủ', beats: 'Chặn Đánh nhanh và chiêu' },
};
