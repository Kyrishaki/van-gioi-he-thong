import type {
  CharacterState,
  DerivedStats,
  ItemInstance,
  MonsterSpecies,
  PetInstance,
  RankTier,
  SkillDef,
  WorldServiceId,
  ZoneId,
} from './types';
import { MONSTERS, createCapturedPet } from './monsters';
import { createStaticItem, generateRandomEquipment, STATIC_ITEMS } from './items';
import { RANK_META, RANK_ORDER, rankToLegacyRarity } from './ranks';
import { computeCarryWeight } from './survival';
import { computeDistanceThreat, ZONES } from './zones';
import { getEffectiveSkillMpCost } from './alchemy';
import { SYSTEM_MAP } from './systems';
import { getPetHungerStatus } from './pets';
import { BOSS_KITS, getBossKitForZone, getPlaystyle, getSkillTrait, type BossKitId, type PlaystyleDef, type SkillTrait } from './playstyles';
import { getCitadelForZone, type CitadelMonsterDef } from './citadels';

export interface RngRollRecord {
  label: string;
  formula: string;
  rolled: number;
  target?: number;
  success?: boolean;
  detail?: string;
}

export type EnemyIntentKind = 'attack' | 'heavy' | 'bleed_claw' | 'poison_spit' | 'guard' | 'charge';

export interface NumericEnemyStatus {
  kind: 'burn' | 'poison' | 'bleed' | 'stun' | 'slow';
  turns: number;
  potency: number;
}

export interface NumericEnemy {
  uid: string;
  speciesId: string;
  name: string;
  obscuredName: string;
  level: number;
  rank: RankTier;
  isBoss: boolean;
  isElite: boolean;
  isTraining: boolean;
  isPvp?: boolean;
  isCitadelExclusive?: boolean;
  citadelName?: string;
  maxHp: number;
  hp: number;
  atk: number;
  def: number;
  speed: number;
  captureBaseRate: number;
  expReward: number;
  goldRange: [number, number];
  drops: MonsterSpecies['drops'];
  appraised: boolean;
  intent: EnemyIntentKind;
  intentMult: number;
  statuses: NumericEnemyStatus[];
  color: string;
  description: string;
  /** Signature mechanic; bosses only. */
  bossKit?: BossKitId;
  /** Enemy turns taken, drives the kit's rhythm. */
  kitClock?: number;
  /** Gathering power: break the barrier before the count runs out. */
  chargeTurns?: number;
  barrier?: number;
  barrierMax?: number;
  armorPlates?: number;
  /** The player is marked: lightning lands on the next enemy turn. */
  judgementArmed?: boolean;
  packCalls?: number;
}

/** Player-side effects that last beyond one command. */
export interface BattleFx {
  ally: { name: string; turns: number; atk: number } | null;
  reflectPct: number;
  evade: boolean;
}

export const EMPTY_BATTLE_FX: BattleFx = { ally: null, reflectPct: 0, evade: false };

export interface GroundLootEntry {
  uid: string;
  kind: 'item' | 'gold';
  label: string;
  item?: ItemInstance;
  goldAmount?: number;
  rarityColor: string;
}

export interface NumericCombatLogEntry {
  id: string;
  ts: number;
  gameClock: string;
  category: 'combat' | 'rng' | 'survival' | 'loot' | 'system' | 'explore';
  title: string;
  summary: string;
  rolls: RngRollRecord[];
  tone: 'neutral' | 'good' | 'crit' | 'warn' | 'danger';
}

export type WildDepthId = 'tutorial' | 'outskirts' | 'deep_wild' | 'abyss';

export interface WildDepthTier {
  id: WildDepthId;
  label: string;
  meters: number;
  rankRange: string;
  threatMult: number;
  rewardMult: number;
  requiresTutorialDone: boolean;
  monsterChancePct: number;
  eliteChancePct: number;
  bossChancePct: number;
  eventChancePct: number;
  desc: string;
}

export const WILD_DEPTH_TIERS: WildDepthTier[] = [
  {
    id: 'tutorial',
    label: 'Vành đai gần thành',
    meters: 250,
    rankRange: 'F – D',
    threatMult: 0.78,
    rewardMult: 0.9,
    requiresTutorialDone: false,
    monsterChancePct: 58,
    eliteChancePct: 4,
    bossChancePct: 0,
    eventChancePct: 42,
    desc: 'Quái cấp thấp và sự kiện kỳ ngộ nhẹ nhàng, thích hợp khởi đầu & bắt thú',
  },
  {
    id: 'outskirts',
    label: 'Rừng ven & Bãi đá',
    meters: 1200,
    rankRange: 'D – B',
    threatMult: 1.15,
    rewardMult: 1.35,
    requiresTutorialDone: false,
    monsterChancePct: 68,
    eliteChancePct: 16,
    bossChancePct: 4,
    eventChancePct: 32,
    desc: 'Yêu thú tuần tra thành bầy, tỷ lệ rơi nguyên liệu và trang bị cao hơn',
  },
  {
    id: 'deep_wild',
    label: 'Hoang dã sâu',
    meters: 3000,
    rankRange: 'B – S',
    threatMult: 1.72,
    rewardMult: 2.1,
    requiresTutorialDone: false,
    monsterChancePct: 76,
    eliteChancePct: 28,
    bossChancePct: 10,
    eventChancePct: 24,
    desc: 'Mật độ tinh anh dày đặc, cơ hội gặp thủ lĩnh và rương cổ',
  },
  {
    id: 'abyss',
    label: 'Tuyệt địa cấm khu',
    meters: 6500,
    rankRange: 'S – SSS',
    threatMult: 2.55,
    rewardMult: 3.4,
    requiresTutorialDone: false,
    monsterChancePct: 84,
    eliteChancePct: 42,
    bossChancePct: 22,
    eventChancePct: 16,
    desc: 'Khu vực nguy hiểm nhất, rơi rương và trang bị phẩm cấp chí tôn',
  },
];

export type TownStationId =
  | 'npc_market'
  | 'npc_craft'
  | 'npc_guild'
  | 'npc_mentor'
  | 'npc_farm'
  | 'npc_pvp'
  | 'npc_faction'
  | 'npc_rift'
  | 'npc_inn';

export type TownStationModal =
  | 'market'
  | 'craft'
  | 'guild'
  | 'inventory'
  | 'farm'
  | 'pvp'
  | 'faction'
  | 'rift'
  | null;

export interface TownStationDef {
  id: TownStationId;
  label: string;
  shortDesc: string;
  icon: string;
  color: string;
  services: WorldServiceId[];
  modal: TownStationModal;
  openMentorTab?: boolean;
}

export const TOWN_STATIONS: TownStationDef[] = [
  {
    id: 'npc_market',
    label: 'Thương hội',
    shortDesc: 'Mua bán nhu yếu phẩm, bản đồ, chợ đen',
    icon: 'store',
    color: '#d4a853',
    services: ['market', 'angler_service'],
    modal: 'market',
  },
  {
    id: 'npc_craft',
    label: 'Lò rèn & Đan đỉnh',
    shortDesc: 'Rèn vũ khí, luyện đan, cường hóa trang bị',
    icon: 'hammer',
    color: '#d4a853',
    services: ['craft', 'angler_service'],
    modal: 'craft',
  },
  {
    id: 'npc_guild',
    label: 'Công hội mạo hiểm',
    shortDesc: 'Nhận nhiệm vụ định kỳ, đổi bùa hộ mệnh',
    icon: 'scroll',
    color: '#d4a853',
    services: ['guild', 'tamer_service'],
    modal: 'guild',
  },
  {
    id: 'npc_mentor',
    label: 'Sư phụ võ đạo',
    shortDesc: 'Học chiêu thức, cây kỹ năng, chuyển nghề',
    icon: 'mentor',
    color: '#d4a853',
    services: ['mentor', 'tamer_service', 'angler_service'],
    modal: 'inventory',
    openMentorTab: true,
  },
  {
    id: 'npc_farm',
    label: 'Linh điền',
    shortDesc: 'Gieo hạt, tưới nước, thu hoạch thảo dược',
    icon: 'farm',
    color: '#d4a853',
    services: ['farm'],
    modal: 'farm',
  },
  {
    id: 'npc_pvp',
    label: 'Đài luận võ',
    shortDesc: 'Ghép trận PvP live, đấu Shadow, bảng Elo',
    icon: 'pvp',
    color: '#d4a853',
    services: ['pvp'],
    modal: 'pvp',
  },
  {
    id: 'npc_faction',
    label: 'Bang hội & Thành trì',
    shortDesc: 'Quản lý bang hội, thuế thành, áp tiêu',
    icon: 'faction',
    color: '#d4a853',
    services: ['faction'],
    modal: 'faction',
  },
  {
    id: 'npc_rift',
    label: 'Cổng truyền tống',
    shortDesc: 'Di chuyển giữa 7 giới vực, Dungeon, Bí cảnh',
    icon: 'rift',
    color: '#d4a853',
    services: ['rift'],
    modal: 'rift',
  },
  {
    id: 'npc_inn',
    label: 'Quán trọ & Nhà nghỉ',
    shortDesc: 'Sưởi ấm bếp lửa, nghỉ hồi sức, ngủ qua đêm',
    icon: 'inn',
    color: '#d4a853',
    services: [],
    modal: null,
  },
];

export const ENEMY_INTENT_META: Record<EnemyIntentKind, { label: string; rough: string; mult: number; icon: string }> = {
  attack: { label: 'Tấn công thường', rough: 'Công kích', mult: 1.0, icon: 'attack' },
  heavy: { label: 'Trọng kích mạnh', rough: 'Tụ lực nặng', mult: 1.45, icon: 'heavy' },
  bleed_claw: { label: 'Cào rách da', rough: 'Đòn sắc bén', mult: 1.05, icon: 'bleed' },
  poison_spit: { label: 'Phun độc tố', rough: 'Khí độc', mult: 0.9, icon: 'poison' },
  guard: { label: 'Phòng thủ cứng', rough: 'Thu mình', mult: 0, icon: 'guard' },
  charge: { label: 'Lao thẳng húc', rough: 'Đòn đột kích', mult: 1.32, icon: 'charge' },
};

export interface AttackPreview {
  hitChancePct: number;
  critChancePct: number;
  critMult: number;
  minDmg: number;
  maxDmg: number;
  staminaCost: number;
  mpCost: number;
  isAoE: boolean;
  isSupport: boolean;
  turnCooldown: number;
}

export interface WildEventOutcome {
  id: 'wild_chest' | 'herb_wood_cache' | 'spring_water' | 'ambush_trap' | 'wandering_peddler' | 'calm_rest';
  title: string;
  desc: string;
  goldDelta?: number;
  hpDelta?: number;
  staminaDelta?: number;
  bleedDelta?: number;
  items?: ItemInstance[];
}

export interface EncounterRollResult {
  kind: 'combat' | 'event';
  enemies?: NumericEnemy[];
  event?: WildEventOutcome;
  rolls: RngRollRecord[];
}

export type PlayerCommandKind = 'basic_attack' | 'skill' | 'system_skill' | 'defend' | 'appraise' | 'capture' | 'flee';

export interface PlayerCommandResult {
  enemies: NumericEnemy[];
  playerDelta: {
    hp: number;
    mp: number;
    stamina: number;
    defendBuff: boolean;
    shieldHp: number;
    gold: number;
    fx: Partial<BattleFx>;
  };
  escaped: boolean;
  capturedPet?: PetInstance;
  defeatedEnemies: NumericEnemy[];
  rolls: RngRollRecord[];
  logSummary: string;
  tone: NumericCombatLogEntry['tone'];
  turnCooldownSet?: number;
  didCrit: boolean;
}

export interface EnemyTurnResult {
  enemies: NumericEnemy[];
  playerHpLoss: number;
  playerStaminaDelta: number;
  /** Extra turns added to every skill cooldown. */
  cooldownPenalty: number;
  fx: BattleFx;
  woundProcs: {
    bleedDelta: number;
    infectionDelta: number;
    painDelta: number;
    fracture: boolean;
  };
  dodges: number;
  defeatedByDot: NumericEnemy[];
  defeatedByPet: NumericEnemy[];
  rolls: RngRollRecord[];
  summaryLines: string[];
  tone: NumericCombatLogEntry['tone'];
}

export function rollInt(min: number, max: number, rng: () => number = Math.random): number {
  const lo = Math.ceil(Math.min(min, max));
  const hi = Math.floor(Math.max(min, max));
  if (hi <= lo) return lo;
  return lo + Math.floor(Math.max(0, Math.min(0.999999, rng())) * (hi - lo + 1));
}

export function rollD100(rng: () => number = Math.random): number {
  return rollInt(1, 100, rng);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function pickRankForThreat(level: number, isElite: boolean, isBoss: boolean, rng: () => number): RankTier {
  const baseIdx = isBoss
    ? Math.min(RANK_ORDER.length - 1, Math.floor(level / 22) + 3)
    : isElite
      ? Math.min(RANK_ORDER.length - 1, Math.floor(level / 26) + 2)
      : Math.min(RANK_ORDER.length - 2, Math.floor(level / 32));
  const shift = rng() > 0.78 ? 1 : 0;
  return RANK_ORDER[clamp(baseIdx + shift, 0, RANK_ORDER.length - 1)];
}

function rollEnemyIntent(species: { isBoss?: boolean; behavior: MonsterSpecies['behavior'] }, rng: () => number): EnemyIntentKind {
  const r = rollD100(rng);
  if (species.isBoss) {
    if (r <= 25) return 'heavy';
    if (r <= 45) return 'bleed_claw';
    if (r <= 62) return 'poison_spit';
    if (r <= 74) return 'guard';
    return 'charge';
  }
  if (species.behavior === 'ranged') {
    if (r <= 32) return 'poison_spit';
    if (r <= 48) return 'guard';
    return 'attack';
  }
  if (species.behavior === 'charger' || species.behavior === 'exploder') {
    if (r <= 38) return 'charge';
    if (r <= 58) return 'bleed_claw';
    return 'attack';
  }
  if (r <= 22) return 'bleed_claw';
  if (r <= 34) return 'heavy';
  if (r <= 46) return 'guard';
  return 'attack';
}

function buildEnemyFromSpecies(
  species: MonsterSpecies,
  level: number,
  threatMult: number,
  opts: { isTraining?: boolean; rank?: RankTier; rng?: () => number } = {}
): NumericEnemy {
  const rng = opts.rng ?? Math.random;
  const isBoss = Boolean(species.isBoss);
  const isElite = Boolean(species.isElite);
  const rank = opts.rank ?? pickRankForThreat(level, isElite, isBoss, rng);
  const lvlScale = 1 + Math.max(0, level - 1) * 0.085;
  const rankPower = Math.max(0.75, Math.min(2.8, 0.8 + RANK_ORDER.indexOf(rank) * 0.22));
  const variance = 0.92 + rng() * 0.16;
  const mult = threatMult * lvlScale * (opts.isTraining ? 0.55 : rankPower * 0.85) * variance;
  const hpHardcoreMult = opts.isTraining ? 1.0 : isBoss ? 2.9 : 2.2;
  const atkHardcoreMult = opts.isTraining ? 1.0 : isBoss ? 1.95 : 1.75;
  const defHardcoreMult = opts.isTraining ? 1.0 : isBoss ? 1.7 : 1.55;
  const maxHp = Math.max(opts.isTraining ? 55 : 95, Math.round(species.maxHp * mult * hpHardcoreMult));
  const atk = Math.max(opts.isTraining ? 5 : 13, Math.round(species.atk * Math.pow(mult, 0.72) * atkHardcoreMult));
  const def = Math.max(1, Math.round(species.def * Math.pow(mult, 0.65) * defHardcoreMult));
  const intent = rollEnemyIntent(species, rng);
  const goldLo = Math.max(4, Math.round(species.goldReward[0] * threatMult));
  const goldHi = Math.max(goldLo + 2, Math.round(species.goldReward[1] * threatMult));

  return {
    uid: `en_${Date.now()}_${rollInt(1000, 99999, rng)}`,
    speciesId: species.id,
    name: species.name,
    obscuredName: isBoss ? 'Sinh Vật Cực Nguy Hiểm' : isElite ? 'Dị Thú Bí Ẩn' : 'Sinh Vật Chưa Thẩm Định',
    level,
    rank,
    isBoss,
    isElite,
    isTraining: Boolean(opts.isTraining),
    maxHp,
    hp: maxHp,
    atk,
    def,
    speed: Math.max(50, species.speed),
    captureBaseRate: species.captureBaseRate,
    expReward: Math.max(8, Math.round(species.expReward * (opts.isTraining ? 0.35 : threatMult * 0.65))),
    goldRange: [goldLo, goldHi],
    drops: species.drops,
    appraised: true,
    intent,
    intentMult: ENEMY_INTENT_META[intent].mult,
    statuses: [],
    color: species.color,
    description: species.description,
  };
}

function applyBossKit(enemy: NumericEnemy, zoneId: ZoneId): NumericEnemy {
  const kit = getBossKitForZone(zoneId);
  enemy.bossKit = kit;
  enemy.kitClock = 0;
  enemy.packCalls = 0;
  if (kit === 'armor') enemy.armorPlates = 4;
  enemy.description = `${BOSS_KITS[kit].name}: ${BOSS_KITS[kit].hint}`;
  return enemy;
}

function getZoneSpeciesPool(zoneId: ZoneId): MonsterSpecies[] {
  const effectiveZone =
    zoneId === 'hub' || zoneId === 'pvp_arena' || zoneId === 'dungeon' ? 'forest' : zoneId;
  const matched = MONSTERS.filter((m) => m.zone === effectiveZone);
  if (matched.length > 0) return matched;
  return MONSTERS.filter((m) => m.zone === 'forest');
}

export function spawnTrainingEncounter(rng: () => number = Math.random): NumericEnemy[] {
  const dummy: NumericEnemy = {
    uid: `en_train_${Date.now()}_${rollInt(100, 999, rng)}`,
    speciesId: 'slime_linh_khi',
    name: 'Mộc Nhân & Sói Non Tập Sự',
    obscuredName: 'Bia Tập Luyện',
    level: 1,
    rank: 'F',
    isBoss: false,
    isElite: false,
    isTraining: true,
    maxHp: 110,
    hp: 110,
    atk: 6,
    def: 2,
    speed: 70,
    captureBaseRate: 0,
    expReward: 24,
    goldRange: [8, 16],
    drops: [{ templateId: 'mat_yeu_thu_nhuc', chance: 0.85 }],
    appraised: true,
    intent: 'attack',
    intentMult: 0.85,
    statuses: [],
    color: '#4cc38a',
    description: 'Mục tiêu an toàn sát cổng thành để luyện tập chỉ định đòn đánh, kỹ năng và thể lực.',
  };
  return [dummy];
}

function buildEnemyFromCitadelMonster(
  m: CitadelMonsterDef,
  citadelName: string,
  level: number,
  threatMult: number,
  rng: () => number = Math.random
): NumericEnemy {
  const isBoss = Boolean(m.isBoss);
  const lvlScale = 1 + Math.max(0, level - m.minLevel) * 0.085;
  const mult = Math.max(0.95, threatMult * lvlScale);
  const maxHp = Math.max(isBoss ? 520 : 145, Math.round(m.maxHp * mult * (isBoss ? 3.2 : 2.35)));
  const atk = Math.max(15, Math.round(m.atk * Math.pow(mult, 0.72) * (isBoss ? 2.05 : 1.8)));
  const def = Math.max(5, Math.round(m.def * Math.pow(mult, 0.65) * (isBoss ? 1.75 : 1.6)));
  const intent = rollEnemyIntent({ isBoss, behavior: isBoss ? 'boss' : 'chaser' }, rng);
  const goldLo = Math.max(6, Math.round(m.goldRange[0] * threatMult));
  const goldHi = Math.max(goldLo + 4, Math.round(m.goldRange[1] * threatMult));
  return {
    uid: `en_cit_${Date.now()}_${rollInt(1000, 99999, rng)}`,
    speciesId: m.id,
    name: m.name,
    obscuredName: m.title,
    level: Math.max(m.minLevel, level),
    rank: m.rank,
    isBoss,
    isElite: !isBoss,
    isTraining: false,
    isCitadelExclusive: true,
    citadelName,
    maxHp,
    hp: maxHp,
    atk,
    def,
    speed: m.speed,
    captureBaseRate: isBoss ? 0.05 : 0.14,
    expReward: Math.max(18, Math.round(m.expReward * Math.max(0.9, threatMult * 0.75))),
    goldRange: [goldLo, goldHi],
    drops: m.drops,
    appraised: true,
    intent,
    intentMult: ENEMY_INTENT_META[intent].mult,
    statuses: [],
    color: m.color,
    description: m.description,
  };
}

export function spawnCitadelBossEncounter(
  zoneId: ZoneId,
  charLevel: number,
  rng: () => number = Math.random
): NumericEnemy {
  const citadel = getCitadelForZone(zoneId);
  const b = citadel.citadelBoss;
  const lvl = Math.max(charLevel + 2, b.minLevel);
  return buildEnemyFromCitadelMonster(b, citadel.shortName, lvl, Math.max(1.15, (ZONES[zoneId]?.baseThreat ?? 1) * 1.1), rng);
}

export function spawnZoneBossEncounter(
  zoneId: ZoneId,
  charLevel: number,
  rng: () => number = Math.random
): NumericEnemy {
  const pool = getZoneSpeciesPool(zoneId);
  const bossSpecies = pool.find((m) => m.isBoss) ?? pool[pool.length - 1] ?? MONSTERS[0];
  const zoneMeta = ZONES[zoneId];
  const threat = Math.max(1.25, (zoneMeta?.baseThreat ?? 1) * 1.45);
  const bossLvl = Math.max(charLevel + 2, zoneMeta?.minLevel ?? 5);
  return applyBossKit(buildEnemyFromSpecies(bossSpecies, bossLvl, threat, { rng }), zoneId);
}

export function spawnPvpEnemyFromSession(pvp: {
  opponentName: string;
  opponentLevel: number;
  opponentMaxHp: number;
  opponentHp: number;
  opponentPowerScore: number;
}): NumericEnemy {
  const maxHp = Math.max(120, Math.round(pvp.opponentMaxHp || 240));
  const estAtk = Math.max(14, Math.round(Math.sqrt(Math.max(100, pvp.opponentPowerScore)) * 1.25));
  const estDef = Math.max(6, Math.round(estAtk * 0.42));
  return {
    uid: `pvp_enemy_${Date.now()}`,
    speciesId: 'pvp_rival',
    name: pvp.opponentName,
    obscuredName: 'Đối Thủ Luận Võ',
    level: Math.max(1, pvp.opponentLevel),
    rank: pvp.opponentLevel >= 40 ? 'S' : pvp.opponentLevel >= 20 ? 'A' : 'B',
    isBoss: false,
    isElite: true,
    isTraining: false,
    isPvp: true,
    maxHp,
    hp: Math.max(1, Math.min(maxHp, Math.round(pvp.opponentHp || maxHp))),
    atk: estAtk,
    def: estDef,
    speed: 120,
    captureBaseRate: 0,
    expReward: 120 + pvp.opponentLevel * 12,
    goldRange: [45, 95],
    drops: [],
    appraised: true,
    intent: 'attack',
    intentMult: 1.0,
    statuses: [],
    color: '#e5484d',
    description: 'Cao thủ đang giao đấu tại Đài Luận Võ Vạn Giới.',
  };
}

export function rollWildEncounter(
  zoneId: ZoneId,
  depthTier: WildDepthTier,
  charLevel: number,
  isNight: boolean,
  rng: () => number = Math.random
): EncounterRollResult {
  const rolls: RngRollRecord[] = [];
  const encounterRoll = rollD100(rng);
  const nightBonus = isNight ? 10 : 0;
  const threshold = clamp(depthTier.monsterChancePct + nightBonus, 30, 95);
  const isCombat = encounterRoll <= threshold;

  rolls.push({
    label: 'Loại chạm trán',
    formula: `1d100 ≤ ${threshold}%${isNight ? ' (Đêm +10%)' : ''}`,
    rolled: encounterRoll,
    target: threshold,
    success: isCombat,
    detail: isCombat ? 'Chạm trán yêu thú' : 'Sự kiện dã ngoại',
  });

  if (!isCombat) {
    const evRoll = rollD100(rng);
    rolls.push({
      label: 'Bảng sự kiện',
      formula: '1d100',
      rolled: evRoll,
    });
    if (evRoll <= 24) {
      const gold = rollInt(24, Math.round(62 * depthTier.rewardMult), rng);
      const item = createStaticItem('orb_basic', 1);
      return {
        kind: 'event',
        event: {
          id: 'wild_chest',
          title: 'Rương kho báu vô chủ',
          desc: `Tìm thấy ${gold} Linh Thạch cùng 1 Ngự Thú Hoàn (Thường)`,
          goldDelta: gold,
          items: [item],
        },
        rolls,
      };
    }
    if (evRoll <= 50) {
      const herb = createStaticItem('mat_thao_duoc', rollInt(1, 3, rng));
      const ore = createStaticItem('mat_huyen_thiet', rollInt(1, 2, rng));
      return {
        kind: 'event',
        event: {
          id: 'herb_wood_cache',
          title: 'Mỏ nguyên liệu chế tạo',
          desc: `Thu thập được ${herb.quantity} Thảo dược và ${ore.quantity} Huyền thiết`,
          items: [herb, ore],
        },
        rolls,
      };
    }
    if (evRoll <= 70) {
      const seed = createStaticItem('seed_linh_thao', rollInt(1, 2, rng));
      return {
        kind: 'event',
        event: {
          id: 'spring_water',
          title: 'Linh tuyền & hạt giống',
          desc: `Nhận ${seed.quantity} Hạt giống Thanh Linh Thảo và hồi sức nhẹ`,
          items: [seed],
          staminaDelta: 20,
          hpDelta: 35,
        },
        rolls,
      };
    }
    if (evRoll <= 84) {
      const dmg = rollInt(5, Math.round(14 * depthTier.threatMult), rng);
      rolls.push({
        label: 'Cạm bẫy cơ quan',
        formula: `5–${Math.round(14 * depthTier.threatMult)}`,
        rolled: dmg,
      });
      return {
        kind: 'event',
        event: {
          id: 'ambush_trap',
          title: 'Cạm bẫy cơ quan cổ',
          desc: `Kích hoạt bẫy đá mất ${dmg} HP`,
          hpDelta: -dmg,
        },
        rolls,
      };
    }
    if (evRoll <= 95) {
      const gold = rollInt(20, Math.round(48 * depthTier.rewardMult), rng);
      return {
        kind: 'event',
        event: {
          id: 'wandering_peddler',
          title: 'Kỳ ngộ hành thương',
          desc: `Lái buôn trao tặng ${gold} Linh Thạch cho thông tin đường đi`,
          goldDelta: gold,
        },
        rolls,
      };
    }
    return {
      kind: 'event',
      event: {
        id: 'calm_rest',
        title: 'Động phủ yên tĩnh',
        desc: 'Không có quái thú, nghỉ ngắn hồi phục đầy khí lực',
        staminaDelta: 30,
        hpDelta: 50,
      },
      rolls,
    };
  }

  const pool = getZoneSpeciesPool(zoneId);
  const normals = pool.filter((m) => !m.isBoss && !m.isElite);
  const elites = pool.filter((m) => m.isElite);
  const bosses = pool.filter((m) => m.isBoss);
  const zoneMeta = ZONES[zoneId];
  const distInfo = computeDistanceThreat(depthTier.meters * 2, 13000, zoneMeta?.baseThreat ?? 1);
  const threatMult = Math.max(0.7, depthTier.threatMult * (isNight ? 1.18 : 1.0) * (zoneMeta?.baseThreat ?? 1) * 0.72);

  const packRoll = rollD100(rng);
  const packSize =
    depthTier.id === 'tutorial'
      ? packRoll <= 82
        ? 1
        : 2
      : packRoll <= 48
        ? 1
        : packRoll <= 84
          ? 2
          : 3;

  const bossRoll = rollD100(rng);
  const spawnBoss = depthTier.bossChancePct > 0 && bosses.length > 0 && bossRoll <= depthTier.bossChancePct;
  rolls.push({
    label: 'Cấp độ bầy quái',
    formula: '1d100',
    rolled: spawnBoss ? bossRoll : packRoll,
    target: spawnBoss ? depthTier.bossChancePct : undefined,
    success: spawnBoss || undefined,
    detail: `${packSize} mục tiêu${spawnBoss ? ' · Boss' : ''}`,
  });

  const enemies: NumericEnemy[] = [];
  const citadel = getCitadelForZone(zoneId);
  if (spawnBoss) {
    const bLvl = Math.max(charLevel + 1, distInfo.monsterLevel + 1);
    if (rng() < 0.45) {
      enemies.push(buildEnemyFromCitadelMonster(citadel.citadelBoss, citadel.shortName, bLvl, threatMult * 1.15, rng));
    } else {
      enemies.push(applyBossKit(buildEnemyFromSpecies(bosses[0], bLvl, threatMult * 1.15, { rng }), zoneId));
    }
  } else {
    for (let i = 0; i < packSize; i++) {
      const lvl = Math.max(1, Math.min(9999, Math.round(Math.max(charLevel - 1, distInfo.monsterLevel) + rollInt(-1, 2, rng))));
      if (citadel.exclusiveMonsters.length > 0 && rng() < 0.4) {
        const cm = citadel.exclusiveMonsters[rollInt(0, citadel.exclusiveMonsters.length - 1, rng)];
        enemies.push(buildEnemyFromCitadelMonster(cm, citadel.shortName, lvl, threatMult, rng));
      } else {
        const eRoll = rollD100(rng);
        const isElite = elites.length > 0 && eRoll <= depthTier.eliteChancePct;
        const list = isElite ? elites : normals.length > 0 ? normals : pool;
        const species = list[rollInt(0, list.length - 1, rng)];
        enemies.push(buildEnemyFromSpecies(species, lvl, threatMult, { rng }));
      }
    }
  }

  return { kind: 'combat', enemies, rolls };
}

export const STATUS_VI_LABEL: Record<string, string> = {
  burn: 'Thiêu đốt',
  poison: 'Trúng độc',
  bleed: 'Chảy máu',
  stun: 'Choáng',
  slow: 'Làm chậm',
};

export function getSystemSkillPreview(
  char: CharacterState,
  derived: DerivedStats
): { mpCost: number; cdTurns: number; healAmt: number; style: PlaystyleDef; goldCost: number } {
  const sysDef = SYSTEM_MAP[char.systemId];
  const style = getPlaystyle(char.systemId);
  const mpCost = Math.max(15, Math.round((sysDef?.activeMpCost ?? 22) * (derived.mpCostMult ?? 1)));
  const cdTurns = clamp(Math.ceil((sysDef?.activeCooldown ?? 18) / 4), 3, 6);
  const healAmt = style.id === 'healer' ? Math.round(derived.maxHp * 0.32) : 0;
  const goldCost = style.id === 'tycoon' ? 20 + char.level * 4 : 0;
  return { mpCost, cdTurns, healAmt, style, goldCost };
}

export function getSkillTurnCooldown(skill: SkillDef): number {
  return clamp(Math.ceil((skill.cooldown || 3) / 2.2), 1, 8);
}

export function isSkillSupport(skill: SkillDef): boolean {
  return (
    skill.behavior === 'shield_reflect' ||
    skill.behavior === 'buff_pets' ||
    skill.behavior === 'formation' ||
    skill.behavior === 'blink'
  );
}

export function isSkillAoE(skill: SkillDef): boolean {
  return (
    skill.behavior === 'aoe_self' ||
    skill.behavior === 'aoe_cursor' ||
    skill.behavior === 'meteor_rain' ||
    skill.behavior === 'blood_nova' ||
    skill.behavior === 'chain_lightning' ||
    skill.behavior === 'black_hole' ||
    skill.behavior === 'multi_shot'
  );
}

export interface PlayerInjuryPenalties {
  fleePenaltyPct: number;
  dodgePenaltyPct: number;
  hitPenaltyPct: number;
  atkMult: number;
  turnBleedDmg: number;
  activeLabels: Array<{ id: string; label: string; penalty: string; severity: 'warn' | 'danger' }>;
}

export function getPlayerInjuryPenalties(char: CharacterState, now = Date.now()): PlayerInjuryPenalties {
  const surv = char.survival;
  let fleePenaltyPct = 0;
  let dodgePenaltyPct = 0;
  let hitPenaltyPct = 0;
  let atkMult = 1;
  let turnBleedDmg = 0;
  const activeLabels: PlayerInjuryPenalties['activeLabels'] = [];

  if (!surv) {
    return { fleePenaltyPct, dodgePenaltyPct, hitPenaltyPct, atkMult, turnBleedDmg, activeLabels };
  }

  if (surv.fracture) {
    fleePenaltyPct += 30;
    dodgePenaltyPct += 12;
    activeLabels.push({ id: 'fracture', label: 'Gãy chân', penalty: '-30% Chạy · -12% Né', severity: 'danger' });
  }
  const bleed = surv.bleedSeverity ?? 0;
  if (bleed > 0 && (surv.bandagedUntil ?? 0) <= now) {
    const dmg = Math.max(4, Math.round(bleed * 0.45));
    turnBleedDmg += dmg;
    activeLabels.push({ id: 'bleed', label: `Chảy máu (${Math.round(bleed)}%)`, penalty: `-${dmg} HP/lượt`, severity: 'danger' });
  }
  const infection = surv.infectionLevel ?? 0;
  if (infection >= 15) {
    hitPenaltyPct += 15;
    const dmg = Math.max(3, Math.round(infection * 0.25));
    turnBleedDmg += dmg;
    activeLabels.push({ id: 'infection', label: `Nhiễm độc (${Math.round(infection)}%)`, penalty: `-15% Trúng · -${dmg} HP/lượt`, severity: 'danger' });
  }
  const pain = surv.painLevel ?? 0;
  if (pain >= 20) {
    atkMult = 0.88;
    activeLabels.push({ id: 'pain', label: `Đau nhức (${Math.round(pain)}%)`, penalty: '-12% Sát thương', severity: 'warn' });
  }

  return { fleePenaltyPct, dodgePenaltyPct, hitPenaltyPct, atkMult, turnBleedDmg, activeLabels };
}

export interface ZoneHazardInfo {
  label: string;
  summary: string;
  counterHint: string;
  turnHpDrainPct?: number;
  turnMpDrainPct?: number;
  accuracyPenaltyPct?: number;
  dodgePenaltyPct?: number;
  healReductionPct?: number;
}

export function getZoneEnvironmentHazard(zoneId: ZoneId): ZoneHazardInfo | null {
  switch (zoneId) {
    case 'volcano':
    case 'demon_realm':
      return {
        label: zoneId === 'volcano' ? 'Địa Hỏa Thiêu Đốt' : 'Ma Khí Ăn Mòn',
        summary: '-3% HP mỗi lượt',
        counterHint: 'Dùng Bách Độc Đan hoặc hồi phục đều đặn.',
        turnHpDrainPct: 0.03,
      };
    case 'glacier':
    case 'deep_ocean':
      return {
        label: zoneId === 'glacier' ? 'Cực Hàn Đóng Băng' : 'Áp Suất Biển Sâu',
        summary: '-10% Né tránh',
        counterHint: 'Tăng AGI hoặc dùng Thủ [D] để đỡ đòn nặng.',
        dodgePenaltyPct: 10,
      };
    case 'poison_swamp':
      return {
        label: 'Chướng Khí Vạn Độc',
        summary: '-10% Chính xác',
        counterHint: 'Mang Giải Độc Đan & tăng LUK/AGI.',
        accuracyPenaltyPct: 10,
      };
    case 'ghost_nether':
      return {
        label: 'Âm Khí Hoàng Tuyền',
        summary: '-30% Hiệu quả hồi máu',
        counterHint: 'Ưu tiên Khiên hộ thể & đánh dứt điểm.',
        healReductionPct: 0.3,
      };
    case 'thunder_plains':
    case 'heaven_realm':
    case 'sky_islands':
      return {
        label: 'Thiên Lôi Áp Bách',
        summary: '-2% HP & -4% MP mỗi lượt',
        counterHint: 'Chuẩn bị đan hồi MP trước khi giao tranh dài.',
        turnHpDrainPct: 0.02,
        turnMpDrainPct: 0.04,
      };
    case 'chaos_abyss':
      return {
        label: 'Hỗn Độn Loạn Lưu',
        summary: '-4% HP/lượt & -8% Chính xác',
        counterHint: 'Cần trang bị & đan dược S/SSS trước khi tiến nhập.',
        turnHpDrainPct: 0.04,
        accuracyPenaltyPct: 8,
      };
    default:
      return null;
  }
}

export function computePlayerAttackPreview(
  char: CharacterState,
  derived: DerivedStats,
  target: NumericEnemy | null,
  skillDef?: SkillDef | null
): AttackPreview {
  const agi = char.baseStats?.agi ?? 10;
  const luk = char.baseStats?.luk ?? 10;
  const enemySpeed = target?.speed ?? 100;
  const enemyDef = target?.def ?? 5;
  const support = Boolean(skillDef && isSkillSupport(skillDef));
  const aoe = Boolean(skillDef && isSkillAoE(skillDef));
  const inj = getPlayerInjuryPenalties(char);
  const hazard = getZoneEnvironmentHazard(char.currentZone);
  const hazAccPen = hazard?.accuracyPenaltyPct ?? 0;
  const hitChancePct = support
    ? 100
    : clamp(Math.round(84 + (agi - enemySpeed * 0.25) * 0.35 + luk * 0.15 - inj.hitPenaltyPct - hazAccPen), 35, 98);
  const critChancePct = clamp(Math.round((derived.critRate ?? 0.08) * 100), 3, 95);
  const critMult = Number(Math.max(1.3, derived.critMult ?? 1.5).toFixed(2));
  const staminaCost = skillDef ? 5 : 8;
  const mpCost = skillDef ? getEffectiveSkillMpCost(skillDef.mpCost, derived.mpCostMult ?? 1) : 0;
  const turnCooldown = skillDef ? getSkillTurnCooldown(skillDef) : 0;

  let baseAttack = derived.physAtk;
  let scale = 1.0;
  if (skillDef) {
    const trait = getSkillTrait(skillDef);
    scale = Math.max(0.55, skillDef.powerScale) * (trait.dmgMult ?? 1);
    if (skillDef.scalingStat === 'int' || skillDef.scalingStat === 'spi') {
      baseAttack = derived.magAtk;
    } else if (skillDef.scalingStat === 'hybrid') {
      baseAttack = (derived.physAtk + derived.magAtk) * 0.62;
    }
  }
  const rawMid = Math.max(6, baseAttack * scale * inj.atkMult - enemyDef * 0.55 * (1 - (getSkillTrait(skillDef).pierce ?? 0)));
  const minDmg = support ? 0 : Math.max(3, Math.round(rawMid * 0.85));
  const maxDmg = support ? 0 : Math.max(minDmg + 2, Math.round(rawMid * 1.15));

  return {
    hitChancePct,
    critChancePct,
    critMult,
    minDmg,
    maxDmg,
    staminaCost,
    mpCost,
    isAoE: aoe,
    isSupport: support,
    turnCooldown,
  };
}

export function resolvePlayerCommand(params: {
  command: PlayerCommandKind;
  char: CharacterState;
  derived: DerivedStats;
  enemies: NumericEnemy[];
  targetUid: string | null;
  skillDef?: SkillDef | null;
  stamina: number;
  isOverloaded: boolean;
  rng?: () => number;
}): PlayerCommandResult {
  const rng = params.rng ?? Math.random;
  const enemies = params.enemies.map((e) => ({ ...e, statuses: e.statuses.map((s) => ({ ...s })) }));
  const rolls: RngRollRecord[] = [];
  const living = enemies.filter((e) => e.hp > 0);
  const target = living.find((e) => e.uid === params.targetUid) ?? living[0] ?? null;

  const baseResult: PlayerCommandResult = {
    enemies,
    playerDelta: { hp: 0, mp: 0, stamina: 0, defendBuff: false, shieldHp: 0, gold: 0, fx: {} },
    escaped: false,
    defeatedEnemies: [],
    rolls,
    logSummary: '',
    tone: 'neutral',
    didCrit: false,
  };

  const style = getPlaystyle(params.char.systemId);
  const notes: string[] = [];

  if (params.command === 'defend') {
    baseResult.playerDelta.stamina = 18;
    baseResult.playerDelta.defendBuff = true;
    baseResult.playerDelta.shieldHp = Math.max(12, Math.round(params.derived.maxHp * (style.id === 'guardian' ? 0.16 : 0.08)));
    if (style.id === 'healer') baseResult.playerDelta.hp = Math.round(params.derived.maxHp * 0.06);
    rolls.push({
      label: 'Phòng thủ chủ động',
      formula: '+45% DEF, +25% Né',
      rolled: baseResult.playerDelta.shieldHp,
      detail: 'Tạo lá chắn tạm',
    });
    baseResult.logSummary = `Dựng thế phòng thủ (+${baseResult.playerDelta.shieldHp} khiên tạm, +18 thể lực)`;
    baseResult.tone = 'good';
    return baseResult;
  }

  if (params.command === 'flee') {
    const agi = params.char.baseStats?.agi ?? 10;
    const inj = getPlayerInjuryPenalties(params.char);
    const chance = clamp(
      Math.round(
        52 +
          agi * 0.65 +
          (params.stamina < 20 ? -18 : 0) +
          (params.isOverloaded ? -20 : 0) -
          inj.fleePenaltyPct
      ),
      15,
      92
    );
    const rolled = rollD100(rng);
    const ok = rolled <= chance;
    rolls.push({ label: 'Xúc xắc rút lui', formula: `1d100 ≤ ${chance}%`, rolled, target: chance, success: ok });
    baseResult.playerDelta.stamina = -10;
    baseResult.escaped = ok;
    baseResult.logSummary = ok ? 'Thoát khỏi vòng vây an toàn' : 'Rút lui thất bại, kẻ địch áp sát đánh trả';
    baseResult.tone = ok ? 'good' : 'warn';
    return baseResult;
  }

  if (params.command === 'appraise') {
    if (!target) {
      baseResult.logSummary = 'Không có mục tiêu để thẩm định';
      return baseResult;
    }
    target.appraised = true;
    rolls.push({
      label: 'Thẩm định',
      formula: '100% thành công',
      rolled: 100,
      success: true,
      detail: `${target.name} · Lv.${target.level} [${target.rank}]`,
    });
    baseResult.logSummary = `Đã giải mã ${target.name} (HP ${target.hp}/${target.maxHp} · ATK ${target.atk} · DEF ${target.def})`;
    baseResult.tone = 'good';
    return baseResult;
  }

  if (params.command === 'capture') {
    if (!target || target.isPvp || target.isTraining || target.captureBaseRate <= 0) {
      baseResult.logSummary = 'Mục tiêu này không thể thu phục làm linh thú';
      baseResult.tone = 'warn';
      return baseResult;
    }
    const missingPct = 1 - target.hp / Math.max(1, target.maxHp);
    const chance = clamp(Math.round((target.captureBaseRate + missingPct * 0.45 + (params.derived.captureBonus ?? 0)) * 100), 8, 92);
    const rolled = rollD100(rng);
    const ok = rolled <= chance;
    rolls.push({ label: 'Thu phục linh thú', formula: `1d100 ≤ ${chance}%`, rolled, target: chance, success: ok });
    baseResult.playerDelta.stamina = -12;
    if (ok) {
      const species = MONSTERS.find((m) => m.id === target.speciesId) ?? MONSTERS[0];
      const pet = createCapturedPet(species, 0, target.rank);
      target.hp = 0;
      baseResult.capturedPet = pet;
      baseResult.logSummary = `Thu phục thành công ${pet.name} (Hạng ${pet.rank ?? 'D'})`;
      baseResult.tone = 'crit';
    } else {
      baseResult.logSummary = `Thu phục ${target.appraised ? target.name : target.obscuredName} thất bại`;
      baseResult.tone = 'warn';
    }
    return baseResult;
  }

  const finish = (summary: string, tone: NumericCombatLogEntry['tone']): PlayerCommandResult => {
    baseResult.logSummary = [summary, ...notes].join('. ');
    baseResult.tone = tone;
    for (const e of living) {
      if (e.hp <= 0 && !baseResult.defeatedEnemies.includes(e)) baseResult.defeatedEnemies.push(e);
    }
    return baseResult;
  };

  if (params.command === 'system_skill') {
    const sysDef = SYSTEM_MAP[params.char.systemId];
    const preview = getSystemSkillPreview(params.char, params.derived);
    const name = sysDef?.activeSkillName ?? 'Tuyệt kỹ hệ thống';
    const delta = baseResult.playerDelta;
    delta.mp = -preview.mpCost;
    delta.stamina = -6;
    baseResult.turnCooldownSet = preview.cdTurns;

    const offense = Math.max(params.derived.physAtk, params.derived.magAtk);
    let total = 0;
    const hit = (e: NumericEnemy, mult: number, pierce = 0, base = offense): number => {
      const raw = Math.max(8, (base * mult - e.def * 0.4 * (1 - pierce)) * (0.9 + rng() * 0.2));
      const dealt = applyHit(e, Math.round(raw), pierce, notes);
      total += dealt;
      return dealt;
    };
    let detail = '';

    switch (style.id) {
      case 'berserk': {
        if (!target) break;
        const missing = 1 - params.char.hp / Math.max(1, params.derived.maxHp);
        const cost = Math.min(Math.max(0, params.char.hp - 1), Math.round(params.derived.maxHp * 0.12));
        const dealt = hit(target, 2 + missing * 1.6, 0.3);
        delta.hp += Math.round(dealt * 0.3) - cost;
        inflict(target, 'bleed', 3, dealt * 0.12, notes);
        detail = `Mất ${cost} HP, hút lại ${Math.round(dealt * 0.3)} HP`;
        break;
      }
      case 'gambler': {
        const face = rollInt(1, 6, rng);
        const mult = [0.4, 0.8, 1.1, 1.4, 1.9, 3][face - 1];
        rolls.push({ label: 'Xúc xắc vận mệnh', formula: `1d6 ra ${face}: x${mult}`, rolled: face, success: face >= 3 });
        for (const e of living) hit(e, mult);
        detail = `Ra ${face} điểm, x${mult}`;
        break;
      }
      case 'venom': {
        for (const e of living) {
          const old = e.statuses.filter((st) => st.kind === 'poison');
          const dealt = hit(e, 0.75);
          if (old.length > 0) {
            const burst = Math.round(old.reduce((sum, st) => sum + st.potency * st.turns, 0) * 1.5);
            e.statuses = e.statuses.filter((st) => st.kind !== 'poison');
            total += applyHit(e, burst, 1, notes);
            notes.push(`Độc trong ${e.name} phát nổ ${burst}`);
          }
          inflict(e, 'poison', 3, dealt * 0.35, notes);
        }
        detail = 'Cả bầy trúng độc 3 lượt';
        break;
      }
      case 'guardian': {
        delta.shieldHp = Math.round(params.derived.maxHp * 0.3);
        delta.defendBuff = true;
        delta.fx = { reflectPct: 0.5 };
        for (const e of living) hit(e, 1.5, 0, Math.max(offense * 0.45, params.derived.defense * 1.3));
        detail = `+${delta.shieldHp} khiên, phản 50%`;
        break;
      }
      case 'summoner': {
        if (target) hit(target, 0.8);
        delta.fx = { ally: { name: sysDef?.shortName ? `Trợ thủ ${sysDef.shortName}` : 'Trợ thủ', turns: 3, atk: Math.round(offense * 0.8) } };
        detail = 'Trợ thủ ở lại 3 lượt';
        break;
      }
      case 'element': {
        for (const e of living) {
          const dealt = hit(e, 1.25);
          inflict(e, 'burn', 3, dealt * 0.18, notes);
        }
        detail = 'Cả bầy bốc cháy 3 lượt';
        break;
      }
      case 'assassin': {
        if (!target) break;
        hit(target, 1.35 * Math.max(1.5, params.derived.critMult ?? 1.5), 0.5);
        baseResult.didCrit = true;
        if (target.hp <= 0) {
          baseResult.turnCooldownSet = 1;
          detail = 'Hạ mục tiêu, chiêu hồi lại ngay';
        } else detail = 'Chắc chắn bạo kích';
        break;
      }
      case 'control': {
        for (const e of living) {
          hit(e, 0.85);
          interruptCharge(e, notes);
          inflict(e, 'slow', 2, 1, notes);
          if (rollD100(rng) <= 60) inflict(e, 'stun', 1, 1, notes);
        }
        detail = 'Cả bầy bị chậm';
        break;
      }
      case 'healer': {
        delta.hp += preview.healAmt;
        if (target) hit(target, 0.6 + preview.healAmt / Math.max(1, offense * 1.6), 0.3);
        detail = `Hồi ${preview.healAmt} HP`;
        break;
      }
      case 'tycoon': {
        const paid = params.char.gold >= preview.goldCost;
        if (paid) delta.gold = -preview.goldCost;
        for (const e of living) hit(e, paid ? 1.75 : 1.1);
        detail = paid ? `Ném ${preview.goldCost} Linh Thạch` : 'Không đủ Linh Thạch để ném';
        break;
      }
    }
    rolls.push({ label: name, formula: `${style.name}. ${detail}`, rolled: total, success: true, detail: `Hồi ${baseResult.turnCooldownSet} lượt` });
    return finish(`${name} gây ${total} sát thương. ${detail}`, 'crit');
  }

  // basic_attack or skill
  const skillDef = params.command === 'skill' ? params.skillDef ?? null : null;
  const trait: SkillTrait = getSkillTrait(skillDef);
  const preview = computePlayerAttackPreview(params.char, params.derived, target, skillDef);
  baseResult.playerDelta.stamina = -preview.staminaCost;
  baseResult.playerDelta.mp = -preview.mpCost;
  if (skillDef) {
    baseResult.turnCooldownSet = preview.turnCooldown;
    if (trait.shieldPct) baseResult.playerDelta.shieldHp = Math.round(params.derived.maxHp * trait.shieldPct);
    if (trait.healPct) baseResult.playerDelta.hp += Math.round(params.derived.maxHp * trait.healPct);
    if (trait.reflect) baseResult.playerDelta.fx.reflectPct = trait.reflect;
    if (trait.evade) baseResult.playerDelta.fx.evade = true;
    if (trait.allyTurns) {
      baseResult.playerDelta.fx.ally = {
        name: skillDef.name,
        turns: trait.allyTurns,
        atk: Math.round(Math.max(params.derived.physAtk, params.derived.magAtk) * 0.55),
      };
    }
  }

  if (skillDef && preview.isSupport) {
    const heal = baseResult.playerDelta.hp;
    const shield = baseResult.playerDelta.shieldHp;
    baseResult.playerDelta.defendBuff = true;
    const gains = [
      heal > 0 ? `hồi ${heal} HP` : '',
      shield > 0 ? `+${shield} khiên` : '',
      trait.reflect ? `phản ${Math.round(trait.reflect * 100)}%` : '',
      trait.evade ? 'chắc chắn né đòn kế tiếp' : '',
    ].filter(Boolean).join(', ');
    rolls.push({ label: skillDef.name, formula: 'Hỗ trợ', rolled: shield || heal, success: true, detail: gains });
    return finish(`${skillDef.name}: ${gains}`, 'good');
  }

  if (!target) {
    baseResult.logSummary = 'Không còn mục tiêu sống.';
    return baseResult;
  }

  if (trait.selfHpCostPct) {
    baseResult.playerDelta.hp -= Math.min(Math.max(0, params.char.hp - 1), Math.round(params.derived.maxHp * trait.selfHpCostPct));
  }

  const targets = preview.isAoE ? living : [target];
  const hits = trait.hits ?? 1;
  let totalDmg = 0;
  let anyCrit = false;
  let anyHit = false;
  let struck = 0;
  const label = skillDef ? skillDef.name : 'Đánh thường';
  const lowHp = params.char.hp / Math.max(1, params.derived.maxHp) < 0.5;

  for (const t of targets) {
    const tPrev = computePlayerAttackPreview(params.char, params.derived, t, skillDef);
    for (let h = 0; h < hits && t.hp > 0; h++) {
      const hitRoll = rollD100(rng);
      const isHit = hitRoll <= tPrev.hitChancePct;
      rolls.push({
        label: `Chính xác (${t.appraised ? t.name : t.obscuredName})`,
        formula: `1d100 ≤ ${tPrev.hitChancePct}%`,
        rolled: hitRoll,
        target: tPrev.hitChancePct,
        success: isHit,
      });
      if (!isHit) continue;
      anyHit = true;

      // Combo: a slowed target cannot avoid the next clean blow
      const slowIdx = t.statuses.findIndex((st) => st.kind === 'slow');
      const critRoll = rollD100(rng);
      const isCrit = slowIdx >= 0 || critRoll <= tPrev.critChancePct;
      if (slowIdx >= 0) {
        t.statuses.splice(slowIdx, 1);
        notes.push(`${t.name} đang chậm nên trúng bạo kích`);
      }
      if (isCrit) anyCrit = true;

      let mult = 1 + struck * (trait.chain ?? 0);
      if (style.id === 'berserk' && lowHp) mult *= 1.25;
      if (style.id === 'assassin' && t.hp >= t.maxHp) mult *= 1.35;
      if (style.id === 'element' && t.statuses.some((st) => st.kind === 'burn')) mult *= 1.2;
      if (t.statuses.some((st) => st.kind === 'stun')) mult *= 1.2;
      if (!skillDef && t.statuses.some((st) => st.kind === 'bleed')) mult *= 1.25;
      if (!skillDef && style.id === 'gambler' && rollD100(rng) <= 15) {
        mult *= 2;
        notes.push('Đỏ vận, sát thương nhân đôi');
      }

      const baseRoll = rollInt(tPrev.minDmg, tPrev.maxDmg, rng);
      const finalDmg = applyHit(t, Math.max(1, Math.round(baseRoll * mult * (isCrit ? tPrev.critMult : 1))), trait.pierce ?? 0, notes);
      totalDmg += finalDmg;

      rolls.push({
        label: isCrit ? `BẠO KÍCH x${tPrev.critMult}` : 'Sát thương',
        formula: `${tPrev.minDmg}–${tPrev.maxDmg}${isCrit ? ` (1d100=${critRoll} ≤ ${tPrev.critChancePct}%)` : ''}`,
        rolled: finalDmg,
        success: isCrit || undefined,
      });

      const leachPct = params.derived.lifesteal + (trait.lifesteal ?? 0);
      if (leachPct > 0) baseResult.playerDelta.hp += Math.max(0, Math.round(finalDmg * leachPct));

      if (trait.splash) {
        for (const other of living) {
          if (other === t || other.hp <= 0) continue;
          totalDmg += applyHit(other, Math.round(finalDmg * trait.splash), 0, notes);
        }
      }

      if (t.hp > 0) {
        const tries: Array<{ kind: NumericEnemyStatus['kind']; chance: number }> = [];
        if (skillDef?.statusEffect) tries.push({ kind: skillDef.statusEffect, chance: skillDef.statusEffect === 'stun' ? 35 : 55 });
        if (trait.inflict && trait.inflict.kind !== skillDef?.statusEffect) tries.push(trait.inflict);
        if (!skillDef && style.id === 'venom') tries.push({ kind: 'poison', chance: 35 });
        if (!skillDef && style.id === 'control') tries.push({ kind: 'slow', chance: 30 });
        for (const tr of tries) {
          const effRoll = rollD100(rng);
          const effOk = effRoll <= tr.chance;
          rolls.push({
            label: `Hiệu ứng ${STATUS_VI_LABEL[tr.kind] ?? tr.kind}`,
            formula: `1d100 ≤ ${tr.chance}%`,
            rolled: effRoll,
            target: tr.chance,
            success: effOk,
          });
          if (effOk && t.hp > 0) {
            if (tr.kind === 'stun') interruptCharge(t, notes);
            inflict(t, tr.kind, tr.kind === 'stun' ? 1 : tr.kind === 'slow' ? 2 : 3, finalDmg * 0.18, notes);
          }
        }
      }
    }
    struck++;
  }

  baseResult.didCrit = anyCrit;
  if (!anyHit) return finish(`${label} trượt mục tiêu`, 'warn');
  const downed = living.filter((e) => e.hp <= 0).length;
  return finish(
    `${label} gây ${totalDmg} sát thương${anyCrit ? ' (bạo kích)' : ''}${downed > 0 ? `, hạ ${downed} mục tiêu` : ''}`,
    anyCrit ? 'crit' : 'good'
  );
}

/** Apply player-side damage through guard, armour plates and charge barriers. Returns damage dealt. */
function applyHit(t: NumericEnemy, raw: number, pierce: number, notes: string[]): number {
  let dmg = raw;
  const helpless = t.statuses.some((st) => st.kind === 'stun' || st.kind === 'slow');
  if (t.intent === 'guard' && !t.chargeTurns && pierce < 0.3 && !helpless) {
    dmg *= 0.55;
    notes.push(`${t.name} đang thủ, chỉ nhận 55%`);
  }
  if ((t.armorPlates ?? 0) > 0) {
    if (pierce < 1) dmg *= 0.35;
    t.armorPlates = Math.max(0, t.armorPlates! - (pierce >= 0.3 ? 2 : 1));
    notes.push(t.armorPlates > 0 ? `Giáp còn ${t.armorPlates} lớp` : 'Giáp đã vỡ hết');
  }
  const dealt = Math.max(1, Math.round(dmg));
  t.hp = Math.max(0, t.hp - dealt);
  if ((t.barrier ?? 0) > 0) {
    t.barrier = Math.max(0, t.barrier! - dealt);
    if (t.barrier === 0) interruptCharge(t, notes);
  }
  return dealt;
}

function interruptCharge(t: NumericEnemy, notes: string[]): void {
  if (!t.chargeTurns) return;
  t.chargeTurns = 0;
  t.barrier = 0;
  t.barrierMax = 0;
  t.statuses = t.statuses.filter((st) => st.kind !== 'stun');
  t.statuses.push({ kind: 'stun', turns: 1, potency: 1 });
  notes.push(`Ngắt được đòn tụ lực, ${t.name} choáng váng`);
}

/** Add or refresh a status. Poison meeting fire explodes. */
function inflict(t: NumericEnemy, kind: NumericEnemyStatus['kind'], turns: number, potency: number, notes: string[]): void {
  if (t.hp <= 0) return;
  const power = Math.max(4, Math.round(potency));
  const partner = kind === 'burn' ? 'poison' : kind === 'poison' ? 'burn' : null;
  const other = partner ? t.statuses.find((st) => st.kind === partner) : undefined;
  if (other) {
    const burst = Math.round((power * turns + other.potency * other.turns) * 1.2);
    t.statuses = t.statuses.filter((st) => st !== other);
    t.hp = Math.max(0, t.hp - burst);
    notes.push(`Độc gặp lửa, ${t.name} nổ tung ${burst} sát thương`);
    return;
  }
  const existing = t.statuses.find((st) => st.kind === kind);
  if (existing) {
    existing.turns = Math.max(existing.turns, turns);
    existing.potency = Math.max(existing.potency, power);
    return;
  }
  t.statuses.push({ kind, turns, potency: power });
}

export function resolveEnemyAndPetTurn(params: {
  char: CharacterState;
  derived: DerivedStats;
  enemies: NumericEnemy[];
  defendBuff: boolean;
  shieldHp: number;
  isNight: boolean;
  fx?: BattleFx;
  rng?: () => number;
}): EnemyTurnResult {
  const fx: BattleFx = { ...(params.fx ?? EMPTY_BATTLE_FX) };
  const petStyleMult = getPlaystyle(params.char.systemId).id === 'summoner' ? 1.25 : 1;
  let cooldownPenalty = 0;
  const rng = params.rng ?? Math.random;
  const enemies = params.enemies.map((e) => ({ ...e, statuses: e.statuses.map((s) => ({ ...s })) }));
  const rolls: RngRollRecord[] = [];
  const summaryLines: string[] = [];
  const defeatedByDot: NumericEnemy[] = [];
  const defeatedByPet: NumericEnemy[] = [];
  let playerHpLoss = 0;
  let playerStaminaDelta = 0;
  let dodges = 0;
  let remainShield = Math.max(0, params.shieldHp);
  const woundProcs = { bleedDelta: 0, infectionDelta: 0, painDelta: 0, fracture: false };

  // 1. Active pets support (scales with hunger; starving pets refuse to fight)
  const activePets = (params.char.pets ?? []).filter((p) => p.active);
  for (const pet of activePets) {
    const target = enemies.find((e) => e.hp > 0);
    if (!target) break;
    const hStatus = getPetHungerStatus(pet);
    if (hStatus.atkMult <= 0) {
      summaryLines.push(`${pet.name} đói lả, không thể tấn công!`);
      continue;
    }
    const hitRoll = rollD100(rng);
    const hitOk = hitRoll <= 82;
    const rawMin = Math.max(4, Math.round(pet.atk * petStyleMult * (params.derived.petPowerMult ?? 1) * hStatus.atkMult * 0.85));
    const rawMax = Math.max(rawMin + 2, Math.round(rawMin * 1.25));
    const dmg = hitOk ? Math.max(1, rollInt(rawMin, rawMax, rng) - Math.round(target.def * 0.3)) : 0;
    if (hitOk) {
      target.hp = Math.max(0, target.hp - dmg);
      if (target.hp <= 0) defeatedByPet.push(target);
      summaryLines.push(`${pet.name} đánh ${target.appraised ? target.name : target.obscuredName}: ${dmg} DMG`);
    }
    rolls.push({
      label: `Thú: ${pet.name}`,
      formula: `1d100 ≤ 82%`,
      rolled: hitRoll,
      target: 82,
      success: hitOk,
      detail: hitOk ? `${dmg} DMG` : 'Trượt',
    });
  }

  // 1b. Summoned ally
  if (fx.ally && fx.ally.turns > 0) {
    const target = enemies.find((e) => e.hp > 0);
    if (target) {
      const dmg = Math.max(3, Math.round(fx.ally.atk * (0.9 + rng() * 0.2) - target.def * 0.3));
      const notes: string[] = [];
      const dealt = applyHit(target, dmg, 0, notes);
      if (target.hp <= 0) defeatedByPet.push(target);
      summaryLines.push(`${fx.ally.name} đánh ${target.name}: ${dealt} sát thương`, ...notes);
      rolls.push({ label: `Trợ thủ: ${fx.ally.name}`, formula: `Còn ${fx.ally.turns - 1} lượt`, rolled: dealt, success: true });
    }
  }

  // 2. DoT & enemy actions (with player injury penalties, realm hazards, perfect defend counter & wound procs)
  const inj = getPlayerInjuryPenalties(params.char);
  const isNonHazardFight = enemies.every((e) => e.isTraining || e.isPvp);
  const hasImmune = (params.char.buffs ?? []).some((b) => b.expiresAt > Date.now() && b.id.includes('immune'));
  const hazard = !isNonHazardFight && !hasImmune ? getZoneEnvironmentHazard(params.char.currentZone) : null;
  const dodgeChancePct = clamp(
    Math.round((params.derived.dodgeRate ?? 0.05) * 100) +
      (params.defendBuff ? 25 : 0) -
      inj.dodgePenaltyPct -
      (hazard?.dodgePenaltyPct ?? 0),
    3,
    78
  );
  if (inj.turnBleedDmg > 0) {
    playerHpLoss += inj.turnBleedDmg;
    summaryLines.push(`Chấn thương mất ${inj.turnBleedDmg} HP`);
  }
  if (hazard?.turnHpDrainPct && hazard.turnHpDrainPct > 0) {
    const hazDmg = Math.max(2, Math.round(params.derived.maxHp * hazard.turnHpDrainPct));
    playerHpLoss += hazDmg;
    summaryLines.push(`${hazard.label}: -${hazDmg} HP`);
  }
  const called: NumericEnemy[] = [];
  const effectiveDef = Math.round(params.derived.defense * (params.defendBuff ? 1.45 : 1));

  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    let stunned = false;
    const slowed = enemy.statuses.some((st) => st.kind === 'slow');
    const healBlocked = enemy.statuses.some((st) => st.kind === 'burn' || st.kind === 'poison' || st.kind === 'bleed');
    const nextStatuses: NumericEnemyStatus[] = [];
    for (const st of enemy.statuses) {
      if (st.kind === 'stun') {
        stunned = true;
        summaryLines.push(`${enemy.appraised ? enemy.name : enemy.obscuredName} bị choáng, mất lượt`);
      } else if (st.kind === 'burn' || st.kind === 'poison' || st.kind === 'bleed') {
        enemy.hp = Math.max(0, enemy.hp - st.potency);
        rolls.push({
          label: `Sát thương ${STATUS_VI_LABEL[st.kind] ?? st.kind}`,
          formula: enemy.appraised ? enemy.name : enemy.obscuredName,
          rolled: st.potency,
        });
      }
      if (st.turns - 1 > 0) {
        nextStatuses.push({ ...st, turns: st.turns - 1 });
      }
    }
    enemy.statuses = nextStatuses;
    if (enemy.hp <= 0) {
      defeatedByDot.push(enemy);
      continue;
    }

    if (stunned) {
      enemy.intent = rollEnemyIntent({ isBoss: enemy.isBoss, behavior: 'chaser' }, rng);
      enemy.intentMult = ENEMY_INTENT_META[enemy.intent].mult;
      continue;
    }

    // Boss kits run on their own rhythm, before the ordinary move
    let kitMult = 1;
    if (enemy.bossKit) {
      enemy.kitClock = (enemy.kitClock ?? 0) + 1;
      const clock = enemy.kitClock;
      if (enemy.bossKit === 'eruption') {
        if ((enemy.chargeTurns ?? 0) > 0) {
          enemy.chargeTurns = enemy.chargeTurns! - 1;
          if (enemy.chargeTurns > 0) {
            summaryLines.push(`${enemy.name} vẫn đang tụ hỏa, còn ${enemy.chargeTurns} lượt`);
            continue;
          }
          enemy.barrier = 0;
          enemy.barrierMax = 0;
          const blast = Math.max(8, Math.round((enemy.atk * 2.4 - effectiveDef * 0.5) * (params.defendBuff ? 0.45 : 1)));
          const absorbed = Math.min(remainShield, blast);
          remainShield -= absorbed;
          playerHpLoss += blast - absorbed;
          rolls.push({ label: `${enemy.name} phun trào`, formula: params.defendBuff ? 'Thủ giảm 55%' : 'Không né được', rolled: blast - absorbed, success: false });
          summaryLines.push(`${enemy.name} phun trào gây ${blast - absorbed} HP`);
          continue;
        }
        if (clock % 4 === 3) {
          enemy.chargeTurns = 2;
          enemy.barrierMax = Math.round(enemy.maxHp * 0.14);
          enemy.barrier = enemy.barrierMax;
          summaryLines.push(`${enemy.name} bắt đầu tụ hỏa. Phá lá chắn ${enemy.barrierMax} để ngắt!`);
          continue;
        }
      } else if (enemy.bossKit === 'frost' && clock % 3 === 0) {
        cooldownPenalty = 1;
        summaryLines.push(`${enemy.name} phả hàn khí: mọi chiêu hồi chậm thêm 1 lượt`);
      } else if (enemy.bossKit === 'judgement') {
        if (enemy.judgementArmed) {
          enemy.judgementArmed = false;
          if (params.defendBuff) {
            summaryLines.push('Bạn thủ vững, lôi kiếp bị hóa giải');
          } else {
            const bolt = Math.max(8, Math.round(enemy.atk * 1.9 - effectiveDef * 0.3));
            const absorbed = Math.min(remainShield, bolt);
            remainShield -= absorbed;
            playerHpLoss += bolt - absorbed;
            rolls.push({ label: 'Lôi kiếp giáng xuống', formula: 'Không né được', rolled: bolt - absorbed, success: false });
            summaryLines.push(`Lôi kiếp giáng xuống gây ${bolt - absorbed} HP`);
          }
          continue;
        }
        if (clock % 4 === 2) {
          enemy.judgementArmed = true;
          summaryLines.push(`${enemy.name} đánh dấu bạn. Lượt sau hãy Thủ!`);
          continue;
        }
      } else if (enemy.bossKit === 'pack_call') {
        const calls = enemy.packCalls ?? 0;
        const pct = enemy.hp / Math.max(1, enemy.maxHp);
        if ((calls === 0 && pct <= 0.6) || (calls === 1 && pct <= 0.3)) {
          enemy.packCalls = calls + 1;
          const normals = getZoneSpeciesPool(params.char.currentZone).filter((m) => !m.isBoss && !m.isElite);
          const species = normals[Math.floor(rng() * normals.length)];
          if (species) {
            called.push(buildEnemyFromSpecies(species, Math.max(1, enemy.level - 1), 0.55, { rng, rank: 'F' }));
            summaryLines.push(`${enemy.name} gọi thêm ${species.name}`);
            continue;
          }
        }
      }
      if (enemy.hp / Math.max(1, enemy.maxHp) <= 0.25) kitMult = 1.2;
    }

    if (enemy.intent === 'guard') {
      summaryLines.push(`${enemy.appraised ? enemy.name : enemy.obscuredName} thu mình phòng thủ`);
      enemy.intent = rollEnemyIntent({ isBoss: enemy.isBoss, behavior: 'chaser' }, rng);
      enemy.intentMult = ENEMY_INTENT_META[enemy.intent].mult;
      continue;
    }

    const dodgeRoll = rollD100(rng);
    const dodged = fx.evade || dodgeRoll <= dodgeChancePct;
    const displayName = enemy.appraised ? enemy.name : enemy.obscuredName;
    if (dodged) {
      dodges++;
      playerStaminaDelta += 4;
      rolls.push({
        label: `Né đòn (${displayName})`,
        formula: `1d100 ≤ ${dodgeChancePct}%`,
        rolled: dodgeRoll,
        target: dodgeChancePct,
        success: true,
      });
      summaryLines.push(`Né đòn ${ENEMY_INTENT_META[enemy.intent].label} của ${displayName}`);
    } else {
      const nightMult = params.isNight && !enemy.isTraining ? 1.12 : 1.0;
      const isTelegraphedHeavy = enemy.intent === 'heavy' || enemy.intent === 'charge';
      const perfectParry = Boolean(params.defendBuff && isTelegraphedHeavy);
      const raw = enemy.atk * Math.max(0.8, enemy.intentMult) * nightMult * kitMult * (slowed ? 0.75 : 1);
      const rolledDmg = rollInt(Math.max(2, Math.round(raw * 0.85)), Math.max(4, Math.round(raw * 1.15)), rng);
      const baseAfterDef = Math.max(1, Math.round(rolledDmg - effectiveDef * 0.55));
      const afterDef = perfectParry ? Math.max(1, Math.round(baseAfterDef * 0.55)) : baseAfterDef;
      const absorbed = Math.min(remainShield, afterDef);
      remainShield -= absorbed;
      const netLoss = Math.max(0, afterDef - absorbed);
      playerHpLoss += netLoss;
      rolls.push({
        label: `${displayName} đánh`,
        formula: `Gốc ${rolledDmg} - Giáp ${Math.round(effectiveDef * 0.55)}${perfectParry ? ' · Đỡ hoàn hảo (-45%)' : ''}${absorbed > 0 ? ` - Khiên ${absorbed}` : ''}`,
        rolled: netLoss,
        success: false,
      });
      summaryLines.push(`${displayName} gây ${netLoss} HP${perfectParry ? ' (đỡ hoàn hảo)' : ''}${absorbed > 0 ? ` (khiên đỡ ${absorbed})` : ''}`);

      if (enemy.bossKit === 'soul_drain' && netLoss > 0) {
        if (healBlocked) summaryLines.push(`${displayName} không hút hồn được vì đang bị thương`);
        else {
          const drained = Math.round(netLoss * 1.2);
          enemy.hp = Math.min(enemy.maxHp, enemy.hp + drained);
          summaryLines.push(`${displayName} hút hồn, hồi ${drained} HP`);
        }
      }

      if (fx.reflectPct > 0 && afterDef > 0) {
        const back = Math.max(1, Math.round(afterDef * fx.reflectPct));
        enemy.hp = Math.max(0, enemy.hp - back);
        rolls.push({ label: 'Phản đòn', formula: `${Math.round(fx.reflectPct * 100)}% sát thương`, rolled: back, success: true });
        summaryLines.push(`Phản lại ${displayName} ${back} sát thương`);
        if (enemy.hp <= 0) {
          defeatedByDot.push(enemy);
          continue;
        }
      }

      if (perfectParry) {
        const counterDmg = Math.max(10, Math.round(params.derived.defense * 1.15 + params.derived.physAtk * 0.45));
        enemy.hp = Math.max(0, enemy.hp - counterDmg);
        rolls.push({
          label: 'Phản kích hoàn hảo',
          formula: 'Thủ [D] chặn trọng kích',
          rolled: counterDmg,
          success: true,
        });
        summaryLines.push(`Đỡ hoàn hảo & Phản kích ${displayName}: -${counterDmg} HP`);
        if (enemy.hp <= 0) {
          defeatedByDot.push(enemy);
          continue;
        }
      }

      // Inflict realistic combat injuries/debuffs only on meaningful unblocked hits
      const meaningfulHitMin = Math.max(8, Math.round(params.derived.maxHp * 0.05));
      const heavyHitMin = Math.max(12, Math.round(params.derived.maxHp * 0.07));
      if (netLoss >= meaningfulHitMin && !enemy.isTraining) {
        const wRoll = rollD100(rng);
        if (!perfectParry && isTelegraphedHeavy && netLoss >= heavyHitMin && wRoll <= 18) {
          woundProcs.fracture = true;
          woundProcs.painDelta += 22;
          summaryLines.push('Chấn thương: Gãy chân (-30% Chạy, -12% Né)');
        } else if (enemy.intent === 'bleed_claw' && wRoll <= 30) {
          woundProcs.bleedDelta += 25;
          summaryLines.push('Chấn thương: Chảy máu');
        } else if (enemy.intent === 'poison_spit' && wRoll <= 30) {
          woundProcs.infectionDelta += 22;
          summaryLines.push('Chấn thương: Nhiễm độc (-15% Trúng)');
        } else if (wRoll <= 10) {
          woundProcs.painDelta += 14;
          if ((params.char.survival?.painLevel ?? 0) + woundProcs.painDelta >= 20) {
            summaryLines.push('Chấn thương: Đau nhức (-12% Sát thương)');
          }
        }
      }
    }

    // Roll next turn intent
    enemy.intent = rollEnemyIntent({ isBoss: enemy.isBoss, behavior: enemy.isBoss ? 'boss' : 'chaser' }, rng);
    enemy.intentMult = ENEMY_INTENT_META[enemy.intent].mult;
  }

  enemies.push(...called);

  return {
    enemies,
    playerHpLoss,
    playerStaminaDelta,
    cooldownPenalty,
    fx: {
      ally: fx.ally && fx.ally.turns > 1 ? { ...fx.ally, turns: fx.ally.turns - 1 } : null,
      reflectPct: 0,
      evade: false,
    },
    woundProcs,
    dodges,
    defeatedByDot,
    defeatedByPet,
    rolls,
    summaryLines,
    tone: woundProcs.fracture || woundProcs.bleedDelta > 0 || playerHpLoss > params.derived.maxHp * 0.25 ? 'danger' : playerHpLoss > 0 ? 'warn' : 'good',
  };
}

export function rollEnemyLootDrops(
  enemy: NumericEnemy,
  rewardMult: number,
  luckStat: number,
  rng: () => number = Math.random
): { loot: GroundLootEntry[]; rolls: RngRollRecord[] } {
  const loot: GroundLootEntry[] = [];
  const rolls: RngRollRecord[] = [];
  const goldAmt = Math.max(2, Math.round(rollInt(enemy.goldRange[0], enemy.goldRange[1], rng) * Math.max(0.6, rewardMult)));

  loot.push({
    uid: `loot_g_${Date.now()}_${rollInt(1000, 99999, rng)}`,
    kind: 'gold',
    label: `${goldAmt} Linh Thạch`,
    goldAmount: goldAmt,
    rarityColor: '#d4a853',
  });
  rolls.push({ label: `Rơi Linh Thạch (${enemy.name})`, formula: `${enemy.goldRange[0]}–${enemy.goldRange[1]} x${rewardMult.toFixed(1)}`, rolled: goldAmt });

  const luckBonus = clamp(luckStat * 0.0025, 0, 0.28);
  for (const drop of enemy.drops) {
    const chancePct = clamp(Math.round((drop.chance + luckBonus) * 100), 5, 98);
    const r = rollD100(rng);
    const ok = r <= chancePct;
    if (ok) {
      const item = createStaticItem(drop.templateId, 1);
      loot.push({
        uid: `loot_i_${Date.now()}_${rollInt(1000, 99999, rng)}`,
        kind: 'item',
        label: item.name,
        item,
        rarityColor: item.color,
      });
    }
    rolls.push({
      label: `Rơi ${STATIC_ITEMS[drop.templateId]?.name ?? drop.templateId}`,
      formula: `1d100 ≤ ${chancePct}%`,
      rolled: r,
      target: chancePct,
      success: ok,
    });
  }

  // Random equipment roll for non-training enemies
  if (!enemy.isTraining && !enemy.isPvp) {
    const eqChance = enemy.isBoss ? 88 : enemy.isElite ? 44 : 16;
    const eqRoll = rollD100(rng);
    const eqOk = eqRoll <= eqChance;
    rolls.push({ label: 'Rơi Trang Bị', formula: `1d100 ≤ ${eqChance}%`, rolled: eqRoll, target: eqChance, success: eqOk });
    if (eqOk) {
      const eq = generateRandomEquipment({
        level: Math.max(1, enemy.level),
        rank: enemy.rank,
        rarity: rankToLegacyRarity(enemy.rank),
        luk: luckStat,
      });
      loot.push({
        uid: `loot_eq_${Date.now()}_${rollInt(1000, 99999, rng)}`,
        kind: 'item',
        label: `${eq.name} [${RANK_META[eq.rank ?? 'D'].tier}]`,
        item: eq,
        rarityColor: eq.color,
      });
    }
  }

  return { loot, rolls };
}
