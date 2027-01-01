import type {
  CharacterState,
  CharacterStats,
  CoinFace,
  CoinStatRoll,
  DerivedStats,
  StatKey,
} from './types';
import { getTalentRank, TALENT_MAP } from './talents';
import { COMBAT_CLASS_MAP } from './classes';
import { getDebuffScale, SYSTEM_MAP } from './systems';
import { RACES } from './races';
import { SKILL_TREE_NODE_MAP } from './skillTree';
import { ORIGIN_MAP } from './story';
import { BACKGROUND_MAP, GENDER_DEFS, getAgeStage } from './bio';
import { PROFESSION_MAP } from './professions';
import { TITLE_MAP } from './titles';

export const STAT_KEYS: StatKey[] = ['atk', 'def', 'int', 'agi', 'vit', 'luk', 'spi', 'cha'];

export const MAX_LEVEL = 9999;
export const INITIAL_EXP_TO_NEXT = 900;

export function getExpToNextForLevel(level: number): number {
  const lvl = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level || 1)));
  return Math.round(900 + (lvl - 1) * 780 + Math.pow(lvl - 1, 2.45) * 48);
}

export function computeNextLevelExp(currentReq: number, nextLevel?: number): number {
  if (typeof nextLevel === 'number') {
    return getExpToNextForLevel(nextLevel);
  }
  if (currentReq < 120_000) return Math.round(currentReq * 1.58 + 420);
  if (currentReq < 10_000_000) return Math.round(currentReq * 1.16 + 9500);
  return Math.min(100_000_000_000, Math.round(currentReq * 1.02 + 500_000));
}

export function applyExpGain(
  level: number,
  exp: number,
  expToNext: number,
  expGain: number
): { level: number; exp: number; expToNext: number; gainedLevels: number } {
  let nextLevel = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level || 1)));
  let nextExp = Math.max(0, (Number.isFinite(exp) ? exp : 0) + Math.max(0, Number.isFinite(expGain) ? expGain : 0));
  let nextReq = Number.isFinite(expToNext) && expToNext > 0 ? expToNext : getExpToNextForLevel(nextLevel);
  let gainedLevels = 0;

  while (nextExp >= nextReq && nextLevel < MAX_LEVEL) {
    nextExp -= nextReq;
    nextLevel += 1;
    gainedLevels += 1;
    nextReq = getExpToNextForLevel(nextLevel);
  }

  if (nextLevel >= MAX_LEVEL) {
    nextLevel = MAX_LEVEL;
    nextExp = 0;
    nextReq = getExpToNextForLevel(MAX_LEVEL);
  }

  return { level: nextLevel, exp: nextExp, expToNext: nextReq, gainedLevels };
}

export const STAT_META: Record<
  StatKey,
  {
    key: StatKey;
    name: string;
    short: string;
    color: string;
    desc: string;
  }
> = {
  atk: {
    key: 'atk',
    name: 'Công Kích (ATK)',
    short: 'ATK',
    color: '#ef4444',
    desc: 'Sát thương vật lý',
  },
  def: {
    key: 'def',
    name: 'Phòng Ngự (DEF)',
    short: 'DEF',
    color: '#3b82f6',
    desc: 'Giảm sát thương & phản đòn',
  },
  int: {
    key: 'int',
    name: 'Trí Tuệ (INT)',
    short: 'INT',
    color: '#a855f7',
    desc: 'Sát thương phép & hồi chiêu',
  },
  agi: {
    key: 'agi',
    name: 'Thân Pháp (AGI)',
    short: 'AGI',
    color: '#10b981',
    desc: 'Tốc đánh, chạy & né tránh',
  },
  vit: {
    key: 'vit',
    name: 'Thể Phách (VIT)',
    short: 'VIT',
    color: '#f97316',
    desc: 'Máu tối đa & hồi máu',
  },
  luk: {
    key: 'luk',
    name: 'Khí Vận (LUK)',
    short: 'LUK',
    color: '#eab308',
    desc: 'Bạo kích, rớt đồ & mở rương',
  },
  spi: {
    key: 'spi',
    name: 'Linh Lực (SPI)',
    short: 'SPI',
    color: '#06b6d4',
    desc: 'MP, bắt quái & sức mạnh Pet',
  },
  cha: {
    key: 'cha',
    name: 'Mị Lực (CHA)',
    short: 'CHA',
    color: '#ec4899',
    desc: 'Giá buôn bán & thân thiện Pet',
  },
};

export const REALMS = [
  'Phàm Nhân',
  'Luyện Khí Kỳ',
  'Trúc Cơ Kỳ',
  'Kim Đan Kỳ',
  'Nguyên Anh Kỳ',
  'Hóa Thần Kỳ',
  'Luyện Hư Kỳ',
  'Hợp Thể Kỳ',
  'Đại Thừa Kỳ',
  'Độ Kiếp Kỳ',
  'Chân Tiên',
  'Kim Tiên',
  'Đại La Kim Tiên',
  'Chuẩn Thánh',
  'Hồng Mông Chí Tôn',
];

export const HIGH_REALMS = [
  'Hỗn Độn Chúa Tể',
  'Thái Cổ Đạo Tổ',
  'Chư Thiên Đế Tôn',
  'Vạn Giới Sáng Thế Thần',
  'Vô Thượng Đại Đạo',
  'Siêu Thoát Hư Vô',
  'Vĩnh Hằng Chí Cao',
  'Vạn Giới Độc Tôn',
];

export const REALM_SUB_STAGES = ['Sơ Kỳ', 'Trung Kỳ', 'Hậu Kỳ', 'Đỉnh Phong'] as const;

export function getRealmName(level: number): string {
  const lvl = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level || 1)));
  const levelsPerBaseRealm = 15;
  if (lvl <= REALMS.length * levelsPerBaseRealm) {
    const idx = Math.min(REALMS.length - 1, Math.floor((lvl - 1) / levelsPerBaseRealm));
    const localLvl = (lvl - 1) % levelsPerBaseRealm; // 0..14
    const stageIdx = localLvl < 4 ? 0 : localLvl < 8 ? 1 : localLvl < 12 ? 2 : 3;
    return `${REALMS[idx]} · ${REALM_SUB_STAGES[stageIdx]}`;
  }
  if (lvl >= MAX_LEVEL) {
    return 'Vạn Giới Độc Tôn · Cực Hạn Lv.9999';
  }
  const offset = lvl - REALMS.length * levelsPerBaseRealm - 1;
  const spanPerHigh = Math.ceil((MAX_LEVEL - REALMS.length * levelsPerBaseRealm) / HIGH_REALMS.length);
  const highIdx = Math.min(HIGH_REALMS.length - 1, Math.floor(offset / spanPerHigh));
  const subTier = 1 + Math.floor(((offset % spanPerHigh) / Math.max(1, spanPerHigh)) * 9);
  return `${HIGH_REALMS[highIdx]} · Tầng ${subTier}`;
}

export interface FatedComebackBonus {
  stacks: number;
  expPct: number;
  atkDefPct: number;
  critPct: number;
  label: string | null;
}

export function computeFatedComebackBonus(char: Pick<CharacterState, 'raceId' | 'story' | 'bio' | 'systemId' | 'talents'>): FatedComebackBonus {
  let fCount = 0;
  if (RACES[char.raceId ?? 'human']?.rank === 'F') fCount++;
  if (char.story?.originId && ORIGIN_MAP[char.story.originId]?.rank === 'F') fCount++;
  if (char.bio?.backgroundId && BACKGROUND_MAP[char.bio.backgroundId]?.rank === 'F') fCount++;
  if (SYSTEM_MAP[char.systemId]?.rank === 'F') fCount++;
  for (const tid of char.talents ?? []) {
    const tDef = TALENT_MAP[tid];
    if (tDef && getTalentRank(tDef) === 'F') fCount++;
  }
  const stacks = Math.min(5, fCount);
  if (stacks < 2) {
    return { stacks: 0, expPct: 0, atkDefPct: 0, critPct: 0, label: null };
  }
  return {
    stacks,
    expPct: stacks * 4,
    atkDefPct: stacks * 3,
    critPct: stacks * 2,
    label: `Nghịch Thiên Cải Mệnh · Tầng ${stacks}`,
  };
}

export const COIN_VALUE: Record<CoinFace, number> = {
  yang: 2,
  yin: 1,
  supreme: 5,
  dark: 0,
};

export function flipSingleCoin(): CoinFace {
  const r = Math.random();
  if (r < 0.05) return 'supreme';
  if (r < 0.1) return 'dark';
  if (r < 0.55) return 'yang';
  return 'yin';
}

export function rollStatWithCoins(stat: StatKey): CoinStatRoll {
  const coins: CoinFace[] = [];
  let total = 0;
  let supremeCount = 0;
  let darkCount = 0;

  for (let i = 0; i < 10; i++) {
    const face = flipSingleCoin();
    coins.push(face);
    total += COIN_VALUE[face];
    if (face === 'supreme') supremeCount++;
    if (face === 'dark') darkCount++;
  }

  // Ensure minimum 6 so a roll never feels unusable, while keeping huge variance (6..50)
  total = Math.max(6, total);

  return {
    stat,
    coins,
    total,
    supremeCount,
    darkCount,
  };
}

export function rollAllStatsWithCoins(): {
  rolls: CoinStatRoll[];
  stats: CharacterStats;
} {
  const rolls = STAT_KEYS.map((k) => rollStatWithCoins(k));
  const stats = {} as CharacterStats;
  for (const r of rolls) {
    stats[r.stat] = r.total;
  }
  return { rolls, stats };
}

export function createEmptyStats(defaultVal = 0): CharacterStats {
  return {
    atk: defaultVal,
    def: defaultVal,
    int: defaultVal,
    agi: defaultVal,
    vit: defaultVal,
    luk: defaultVal,
    spi: defaultVal,
    cha: defaultVal,
  };
}

export const RARITY_ORDER = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const;

export const RARITY_LABEL: Record<(typeof RARITY_ORDER)[number], string> = {
  common: 'Cấp F',
  uncommon: 'Cấp D',
  rare: 'Cấp C',
  epic: 'Cấp B',
  legendary: 'Cấp A/S',
  mythic: 'Cấp SSS',
};

export const RARITY_COLOR: Record<(typeof RARITY_ORDER)[number], string> = {
  common: '#94a3b8',
  uncommon: '#22c55e',
  rare: '#38bdf8',
  epic: '#a855f7',
  legendary: '#f59e0b',
  mythic: '#fde047',
};

export function computeDerivedStats(char: CharacterState, now = Date.now()): DerivedStats {
  const totalStats: CharacterStats = { ...char.baseStats };
  for (const k of STAT_KEYS) {
    totalStats[k] +=
      (char.allocatedStats?.[k] ?? 0) +
      (char.permBonusStats?.[k] ?? 0) +
      (char.level - 1) * 1.2;
  }

  let flatHp = 0;
  let flatMp = 0;
  let hpPct = 0;
  let mpPct = 0;
  let critRate = 0.06;
  let critMult = 1.65;
  let dodgeRate = 0.03;
  let lifesteal = 0;
  let reflectPct = 0;
  let captureBonus = 0;
  let petPowerMult = 1.0;
  let maxActivePets = 2;
  let farmSpeedMult = 1.0;
  let mutationBonus = 0;
  let tradeSellMult = 1.0;
  let tradeBuyMult = 1.0;
  let cooldownReduction = 0;
  let bonusSpeed = 0;
  let intToPhysAtk = 0;
  let defToPhysAtk = 0;
  let petInheritsLuk = false;
  let equipPowerSum = 0;

  // Coin roll dark & supreme hidden bonuses
  let totalDark = 0;
  let totalSupreme = 0;
  for (const roll of char.coinRolls || []) {
    totalDark += roll.darkCount;
    totalSupreme += roll.supremeCount;
  }
  lifesteal += totalDark * 0.01;
  critRate += totalDark * 0.008 + totalSupreme * 0.012;

  // Talents
  const pctBoosts: Partial<CharacterStats> = {};
  for (const tid of char.talents || []) {
    const t = TALENT_MAP[tid];
    if (!t) continue;
    const e = t.effects;
    if (e.statFlat) {
      for (const k of STAT_KEYS) totalStats[k] += e.statFlat[k] ?? 0;
    }
    if (e.statPct) {
      for (const k of STAT_KEYS) pctBoosts[k] = (pctBoosts[k] ?? 0) + (e.statPct[k] ?? 0);
    }
    if (e.hpPct) hpPct += e.hpPct;
    if (e.mpPct) mpPct += e.mpPct;
    if (e.critRate) critRate += e.critRate;
    if (e.critMult) critMult += e.critMult;
    if (e.dodgeRate) dodgeRate += e.dodgeRate;
    if (e.lifesteal) lifesteal += e.lifesteal;
    if (e.reflectPct) reflectPct += e.reflectPct;
    if (e.captureBonus) captureBonus += e.captureBonus;
    if (e.petPowerMult) petPowerMult += e.petPowerMult;
    if (e.maxActivePets) maxActivePets += e.maxActivePets;
    if (e.farmSpeedMult) farmSpeedMult += e.farmSpeedMult;
    if (e.mutationBonus) mutationBonus += e.mutationBonus;
    if (e.tradeSellMult) tradeSellMult += e.tradeSellMult;
    if (e.tradeBuyMult) tradeBuyMult += e.tradeBuyMult;
    if (e.cooldownReduction) cooldownReduction += e.cooldownReduction;
    if (e.intToPhysAtkRatio) intToPhysAtk += e.intToPhysAtkRatio;
    if (e.defToPhysAtkRatio) defToPhysAtk += e.defToPhysAtkRatio;
  }

  // Equipment & Affixes
  for (const item of Object.values(char.equipment || {})) {
    if (!item) continue;
    const enhMult = 1 + (item.enhanceLevel ?? 0) * 0.1;
    equipPowerSum += (item.basePower ?? 0) * enhMult;
    if (item.slot === 'weapon') {
      totalStats.atk += (item.basePower ?? 0) * 0.65 * enhMult;
      totalStats.int += (item.basePower ?? 0) * 0.35 * enhMult;
    } else if (item.slot === 'armor' || item.slot === 'helm' || item.slot === 'offhand') {
      totalStats.def += (item.basePower ?? 0) * 0.6 * enhMult;
      flatHp += (item.basePower ?? 0) * 4 * enhMult;
    } else if (item.slot === 'boots') {
      totalStats.agi += (item.basePower ?? 0) * 0.5 * enhMult;
      bonusSpeed += (item.basePower ?? 0) * 1.4 * enhMult;
    } else if (item.slot === 'accessory') {
      totalStats.luk += (item.basePower ?? 0) * 0.35 * enhMult;
      totalStats.spi += (item.basePower ?? 0) * 0.35 * enhMult;
    }

    for (const af of item.affixes ?? []) {
      const val = af.value * (1 + (item.enhanceLevel ?? 0) * 0.05);
      if (af.stat) totalStats[af.stat] += val;
      if (af.derivedKey === 'hp') flatHp += val;
      if (af.derivedKey === 'mp') flatMp += val;
      if (af.derivedKey === 'critRate') critRate += val;
      if (af.derivedKey === 'critMult') critMult += val;
      if (af.derivedKey === 'lifesteal') lifesteal += val;
      if (af.derivedKey === 'reflectPct') reflectPct += val;
      if (af.derivedKey === 'dodgeRate') dodgeRate += val;
      if (af.derivedKey === 'moveSpeed') bonusSpeed += val;
      if (af.derivedKey === 'petPowerMult') petPowerMult += val;
      if (af.derivedKey === 'captureBonus') captureBonus += val;
      if (af.derivedKey === 'farmSpeedMult') farmSpeedMult += val;
      if (af.derivedKey === 'tradeSellMult') tradeSellMult += val;
      if (af.derivedKey === 'intToPhysAtk') intToPhysAtk += val;
      if (af.derivedKey === 'defToPhysAtk') defToPhysAtk += val;
      if (af.derivedKey === 'petInheritsLuk') petInheritsLuk = true;
    }
  }

  // System Passives & Progressive Debuffs
  const sys = char.systemState;
  const sysDef = SYSTEM_MAP[char.systemId];
  let physAtkPct = 0;
  let magAtkPct = 0;
  let defPct = 0;
  let moveSpeedPct = 0;
  let atkSpeedBonus = 0;
  let hpRegenMult = 1;
  let mpRegenMult = 1;
  let flatHpRegen = 0;
  let flatMpRegen = 0;
  let dmgTakenMult = 1;
  let mpCostMult = 1;
  let goldGainMult = 1;
  let expGainMult = 1;
  const activeDebuffLabels: string[] = [];

  for (const tid of char.talents || []) {
    const t = TALENT_MAP[tid];
    if (!t) continue;
    if (t.effects.goldMult) goldGainMult += t.effects.goldMult;
    if (t.effects.expMult) expGainMult += t.effects.expMult;
  }

  // Race passive bonuses
  const raceDef = char.raceId ? RACES[char.raceId] : RACES.human;
  if (raceDef) {
    for (const k of STAT_KEYS) {
      totalStats[k] += raceDef.statBonuses[k] ?? 0;
    }
    const rp = raceDef.pctBonuses;
    if (rp.hpPct) hpPct += rp.hpPct / 100;
    if (rp.mpPct) mpPct += rp.mpPct / 100;
    if (rp.atkPct) {
      physAtkPct += rp.atkPct / 100;
      magAtkPct += rp.atkPct / 100;
    }
    if (rp.defPct) defPct += rp.defPct / 100;
    if (rp.speedPct) moveSpeedPct += rp.speedPct / 100;
    if (rp.critPct) critRate += rp.critPct / 100;
    if (rp.dodgePct) dodgeRate += rp.dodgePct / 100;
    if (rp.lifestealPct) lifesteal += rp.lifestealPct / 100;
    if (rp.mpRegenFlat) flatMpRegen += rp.mpRegenFlat;
  }

  // Origin permanent & percentage bonuses
  const originDef = char.story?.originId ? ORIGIN_MAP[char.story.originId] : undefined;
  if (originDef) {
    if (originDef.permStatBonus) {
      for (const k of STAT_KEYS) {
        totalStats[k] += originDef.permStatBonus[k] ?? 0;
      }
    }
    const op = originDef.pctBonus;
    if (op) {
      if (op.hpPct) hpPct += op.hpPct / 100;
      if (op.mpPct) mpPct += op.mpPct / 100;
      if (op.atkPct) {
        physAtkPct += op.atkPct / 100;
        magAtkPct += op.atkPct / 100;
      }
      if (op.expPct) expGainMult += op.expPct / 100;
      if (op.goldPct) goldGainMult += op.goldPct / 100;
      if (op.critPct) critRate += op.critPct / 100;
    }
  }

  // Gender, Age Stage & Background passive modifiers
  if (char.bio) {
    const gDef = GENDER_DEFS[char.bio.gender];
    if (gDef) {
      for (const k of STAT_KEYS) {
        totalStats[k] += gDef.statBonuses[k] ?? 0;
      }
      if (gDef.pctBonuses.physAtkPct) physAtkPct += gDef.pctBonuses.physAtkPct / 100;
      if (gDef.pctBonuses.hpPct) hpPct += gDef.pctBonuses.hpPct / 100;
      if (gDef.pctBonuses.dodgePct) dodgeRate += gDef.pctBonuses.dodgePct / 100;
      if (gDef.pctBonuses.critPct) critRate += gDef.pctBonuses.critPct / 100;
      if (gDef.pctBonuses.speedPct) moveSpeedPct += gDef.pctBonuses.speedPct / 100;
    }
    const ageStage = getAgeStage(char.bio.age);
    for (const k of STAT_KEYS) {
      totalStats[k] += ageStage.statBonuses[k] ?? 0;
    }
    if (ageStage.pctBonuses.speedPct) moveSpeedPct += ageStage.pctBonuses.speedPct / 100;
    if (ageStage.pctBonuses.hpPct) hpPct += ageStage.pctBonuses.hpPct / 100;
    if (ageStage.pctBonuses.mpPct) mpPct += ageStage.pctBonuses.mpPct / 100;
    if (ageStage.pctBonuses.expPct) expGainMult += ageStage.pctBonuses.expPct / 100;

    const bgDef = BACKGROUND_MAP[char.bio.backgroundId];
    if (bgDef?.bonusStat) {
      for (const k of STAT_KEYS) {
        totalStats[k] += bgDef.bonusStat[k] ?? 0;
      }
    }
    const bgPct = bgDef?.pctBonus;
    if (bgPct) {
      if (bgPct.hpPct) hpPct += bgPct.hpPct / 100;
      if (bgPct.mpPct) mpPct += bgPct.mpPct / 100;
      if (bgPct.atkPct) {
        physAtkPct += bgPct.atkPct / 100;
        magAtkPct += bgPct.atkPct / 100;
      }
      if (bgPct.expPct) expGainMult += bgPct.expPct / 100;
      if (bgPct.goldPct) goldGainMult += bgPct.goldPct / 100;
      if (bgPct.critPct) critRate += bgPct.critPct / 100;
    }
  }

  // Bounded F-rank comeback passive ("Nghịch Thiên Cải Mệnh")
  const comeback = computeFatedComebackBonus(char);
  if (comeback.stacks >= 2) {
    physAtkPct += comeback.atkDefPct / 100;
    magAtkPct += comeback.atkDefPct / 100;
    defPct += comeback.atkDefPct / 100;
    critRate += comeback.critPct / 100;
    expGainMult += comeback.expPct / 100;
  }

  // Specialized Combat Class passive bonuses
  const classDef = char.classId ? COMBAT_CLASS_MAP[char.classId] : undefined;
  if (classDef) {
    const cp = classDef.passive;
    if (cp.hpPct) hpPct += cp.hpPct;
    if (cp.mpPct) mpPct += cp.mpPct;
    if (cp.physAtkPct) physAtkPct += cp.physAtkPct;
    if (cp.magAtkPct) magAtkPct += cp.magAtkPct;
    if (cp.defPct) defPct += cp.defPct;
    if (cp.critRate) critRate += cp.critRate;
    if (cp.critMult) critMult += cp.critMult;
    if (cp.dodgeRate) dodgeRate += cp.dodgeRate;
    if (cp.moveSpeedPct) moveSpeedPct += cp.moveSpeedPct;
    if (cp.reflectPct) reflectPct += cp.reflectPct;
    if (cp.cooldownReduction) cooldownReduction += cp.cooldownReduction;
    if (cp.petPowerMult) petPowerMult += cp.petPowerMult;
    if (cp.maxActivePets) maxActivePets += cp.maxActivePets;
    if (cp.captureBonus) captureBonus += cp.captureBonus;
    if (cp.flatHpRegen) flatHpRegen += cp.flatHpRegen;
    if (cp.flatMpRegen) flatMpRegen += cp.flatMpRegen;
  }

  // Unlocked Professions passive bonuses
  for (const pid of char.unlockedProfessions ?? []) {
    const pDef = PROFESSION_MAP[pid];
    if (!pDef) continue;
    const pb = pDef.bonuses;
    if (pb.mpPct) mpPct += pb.mpPct / 100;
    if (pb.mpRegenFlat) flatMpRegen += pb.mpRegenFlat;
    if (pb.physAtkPct) physAtkPct += pb.physAtkPct / 100;
    if (pb.defPct) defPct += pb.defPct / 100;
    if (pb.critPct) critRate += pb.critPct / 100;
    if (pb.dodgePct) dodgeRate += pb.dodgePct / 100;
    if (pb.capturePct) captureBonus += pb.capturePct / 100;
    if (pb.petPowerPct) petPowerMult += pb.petPowerPct / 100;
    if (pb.tradeSellPct) tradeSellMult += pb.tradeSellPct / 100;
    if (pb.tradeBuyDiscountPct) tradeBuyMult -= pb.tradeBuyDiscountPct / 100;
    if (pb.goldPct) goldGainMult += pb.goldPct / 100;
    if (pb.farmSpeedPct) farmSpeedMult += pb.farmSpeedPct / 100;
    if (pb.mutationPct) mutationBonus += pb.mutationPct / 100;
  }

  // Active Title & Title Collection bonuses
  const activeTitle = char.activeTitleId ? TITLE_MAP[char.activeTitleId] : undefined;
  if (activeTitle) {
    if (activeTitle.statBonuses) {
      for (const k of STAT_KEYS) {
        totalStats[k] += activeTitle.statBonuses[k] ?? 0;
      }
    }
    const sb = activeTitle.specialBonuses;
    if (sb) {
      if (sb.hpPct) hpPct += sb.hpPct / 100;
      if (sb.mpPct) mpPct += sb.mpPct / 100;
      if (sb.atkPct) {
        physAtkPct += sb.atkPct / 100;
        magAtkPct += sb.atkPct / 100;
      }
      if (sb.defPct) defPct += sb.defPct / 100;
      if (sb.critPct) critRate += sb.critPct / 100;
      if (sb.critDmgPct) critMult += sb.critDmgPct / 100;
      if (sb.dodgePct) dodgeRate += sb.dodgePct / 100;
      if (sb.lifestealPct) lifesteal += sb.lifestealPct / 100;
      if (sb.speedPct) moveSpeedPct += sb.speedPct / 100;
      if (sb.expPct) expGainMult += sb.expPct / 100;
      if (sb.goldPct) goldGainMult += sb.goldPct / 100;
      if (sb.cdrPct) cooldownReduction += sb.cdrPct / 100;
      if (sb.capturePct) captureBonus += sb.capturePct / 100;
      if (sb.petPowerPct) petPowerMult += sb.petPowerPct / 100;
      if (sb.farmSpeedPct) farmSpeedMult += sb.farmSpeedPct / 100;
      if (sb.mpRegenFlat) flatMpRegen += sb.mpRegenFlat;
    }
  }
  const titleCollectionCount = Math.min(15, (char.unlockedTitleIds ?? []).length);
  if (titleCollectionCount > 0) {
    const colBonus = titleCollectionCount * 0.01;
    hpPct += colBonus;
    physAtkPct += colBonus;
    magAtkPct += colBonus;
    defPct += colBonus;
  }

  // Skill Tree unlocked node bonuses
  for (const nid of char.skillTreeNodes ?? []) {
    const node = SKILL_TREE_NODE_MAP[nid];
    if (!node) continue;
    if (node.statBonuses) {
      for (const k of STAT_KEYS) {
        totalStats[k] += node.statBonuses[k] ?? 0;
      }
    }
    const np = node.pctBonuses;
    if (np) {
      if (np.hpPct) hpPct += np.hpPct / 100;
      if (np.mpPct) mpPct += np.mpPct / 100;
      if (np.atkPct) {
        physAtkPct += np.atkPct / 100;
        magAtkPct += np.atkPct / 100;
      }
      if (np.skillDmgPct) {
        physAtkPct += np.skillDmgPct / 100;
        magAtkPct += np.skillDmgPct / 100;
      }
      if (np.defPct) defPct += np.defPct / 100;
      if (np.speedPct) moveSpeedPct += np.speedPct / 100;
      if (np.critPct) critRate += np.critPct / 100;
      if (np.critDmgPct) critMult += np.critDmgPct / 100;
      if (np.dodgePct) dodgeRate += np.dodgePct / 100;
      if (np.lifestealPct) lifesteal += np.lifestealPct / 100;
      if (np.hpRegenFlat) flatHpRegen += np.hpRegenFlat;
      if (np.mpRegenFlat) flatMpRegen += np.mpRegenFlat;
    }
  }

  switch (char.systemId) {
    case 'shipper':
      moveSpeedPct += 0.35;
      dodgeRate += 0.15;
      break;
    case 'study_god':
      pctBoosts.int = (pctBoosts.int ?? 0) + 0.3;
      break;
    case 'cleaner':
      goldGainMult += 0.3;
      break;
    case 'scavenger':
      totalStats.luk += 20;
      break;
    case 'sect_sweeper':
      dodgeRate += 0.15;
      mpRegenMult += 0.2;
      break;
    case 'debt_curse':
      critRate += 0.2;
      break;
    case 'live_stream':
      atkSpeedBonus += 0.15;
      break;
    case 'shelter':
      defPct += 0.25;
      hpPct += 0.2;
      break;
    case 'pill_cauldron':
      magAtkPct += 0.3;
      break;
    case 'doctor_urban':
      hpRegenMult += 0.45;
      mpPct += 0.2;
      break;
    case 'superstar':
      pctBoosts.cha = (pctBoosts.cha ?? 0) + 0.3;
      tradeSellMult += 0.25;
      dodgeRate += 0.1;
      break;
    case 'virus_evolve':
      lifesteal += 0.14;
      physAtkPct += 0.15;
      magAtkPct += 0.15;
      break;
    case 'thief_god':
      dodgeRate += 0.2;
      moveSpeedPct += 0.18;
      goldGainMult += 0.25;
      break;
    case 'stock_god':
      tradeSellMult += 0.4;
      tradeBuyMult -= 0.15;
      critRate += 0.15;
      break;
    case 'mecha_pilot':
      defPct += 0.3;
      hpPct += 0.2;
      physAtkPct += 0.15;
      break;
    case 'sci_tech':
      pctBoosts.int = (pctBoosts.int ?? 0) + 0.15;
      break;
    case 'formation':
      pctBoosts.spi = (pctBoosts.spi ?? 0) + 0.15;
      break;
    case 'apocalypse_base':
      petPowerMult += 0.35;
      maxActivePets += 1;
      break;
    case 'nuclear_core':
      magAtkPct += 0.3;
      critMult += 0.25;
      mpRegenMult += 0.35;
      break;
    case 'time_loop':
      for (const k of STAT_KEYS) pctBoosts[k] = (pctBoosts[k] ?? 0) + 0.15;
      break;
    case 'world_creator':
      for (const k of STAT_KEYS) pctBoosts[k] = (pctBoosts[k] ?? 0) + 0.2;
      break;
    case 'reflect':
      reflectPct += 0.35 + sys.level * 0.03;
      totalStats.def += 12 + sys.level * 2;
      break;
    case 'beast_tamer':
      captureBonus += 0.4;
      maxActivePets += 1;
      petPowerMult += 0.35 + sys.beastMutations * 0.1;
      break;
    case 'farm_god':
      farmSpeedMult += 1.5;
      mutationBonus += 0.25;
      break;
    case 'merchant':
      tradeSellMult += 0.35;
      tradeBuyMult -= 0.15;
      break;
    case 'tycoon': {
      const tycoonBonus = Math.min(80, Math.floor((sys.totalGoldSpent || 0) / 150));
      for (const k of STAT_KEYS) totalStats[k] += tycoonBonus;
      break;
    }
    case 'villain':
      critMult += 0.25 + Math.min(0.8, (sys.grievancePoints || 0) * 0.005);
      break;
    case 'gourmet':
      hpPct += Math.min(0.6, (sys.cookedRecipes?.length ?? 0) * 0.06);
      break;
    case 'one_slash':
      critRate += 0.12;
      critMult += 0.4;
      break;
    case 'fate_dice':
      if (sys.diceBuffUntil > now) {
        if (sys.lastDiceRoll === 6) {
          for (const k of STAT_KEYS) totalStats[k] *= 1.5;
          critRate += 0.5;
        } else if (sys.lastDiceRoll >= 4) {
          totalStats.atk *= 1.25;
          totalStats.int *= 1.25;
        }
      }
      break;
    case 'procrastinator':
      dodgeRate += 0.05;
      break;
    case 'broken_radar':
      totalStats.luk += 8;
      break;
    case 'rusty_hoe':
      farmSpeedMult += 0.15;
      break;
    case 'mosquito_aura':
      reflectPct += 0.08;
      break;
    case 'mutation':
      for (const m of sys.mutations ?? []) {
        if (m.effectKey === 'crit_rate') critRate += m.value;
        if (m.effectKey === 'lifesteal') lifesteal += m.value;
        if (m.effectKey === 'def_to_atk') defToPhysAtk += m.value;
        if (m.effectKey === 'pet_power') petPowerMult += m.value;
        if (m.effectKey === 'speed') bonusSpeed += m.value;
      }
      break;
    default:
      break;
  }

  if (sysDef?.passiveBonuses) {
    const pb = sysDef.passiveBonuses;
    if (pb.statFlat) {
      for (const k of STAT_KEYS) totalStats[k] += pb.statFlat[k] ?? 0;
    }
    if (pb.allStatPct) {
      for (const k of STAT_KEYS) pctBoosts[k] = (pctBoosts[k] ?? 0) + pb.allStatPct;
    }
    if (pb.hpPct) hpPct += pb.hpPct;
    if (pb.mpPct) mpPct += pb.mpPct;
    if (pb.physAtkPct) physAtkPct += pb.physAtkPct;
    if (pb.magAtkPct) magAtkPct += pb.magAtkPct;
    if (pb.defPct) defPct += pb.defPct;
    if (pb.moveSpeedPct) moveSpeedPct += pb.moveSpeedPct;
    if (pb.atkSpeedBonus) atkSpeedBonus += pb.atkSpeedBonus;
    if (pb.critRate) critRate += pb.critRate;
    if (pb.critMult) critMult += pb.critMult;
    if (pb.dodgeRate) dodgeRate += pb.dodgeRate;
    if (pb.lifesteal) lifesteal += pb.lifesteal;
    if (pb.reflectPct) reflectPct += pb.reflectPct;
    if (pb.mpRegenMult) mpRegenMult += pb.mpRegenMult;
    if (pb.hpRegenMult) hpRegenMult += pb.hpRegenMult;
    if (pb.goldGainMult) goldGainMult += pb.goldGainMult;
    if (pb.expGainMult) expGainMult += pb.expGainMult;
    if (pb.petPowerMult) petPowerMult += pb.petPowerMult;
    if (pb.maxActivePets) maxActivePets += pb.maxActivePets;
    if (pb.farmSpeedMult) farmSpeedMult += pb.farmSpeedMult;
    if (pb.tradeSellMult) tradeSellMult += pb.tradeSellMult;
    if (pb.tradeBuyMult) tradeBuyMult += pb.tradeBuyMult;
  }

  const debuffScale = getDebuffScale(sys.systemVersion ?? 1);
  if (sysDef && debuffScale > 0 && sysDef.debuffs.length > 0) {
    for (const db of sysDef.debuffs) {
      activeDebuffLabels.push(db.label);
      if (db.hpPct) hpPct += db.hpPct * debuffScale;
      if (db.mpPct) mpPct += db.mpPct * debuffScale;
      if (db.physAtkPct) physAtkPct += db.physAtkPct * debuffScale;
      if (db.magAtkPct) magAtkPct += db.magAtkPct * debuffScale;
      if (db.defPct) defPct += db.defPct * debuffScale;
      if (db.moveSpeedPct) moveSpeedPct += db.moveSpeedPct * debuffScale;
      if (db.atkSpeedPct) atkSpeedBonus += db.atkSpeedPct * debuffScale;
      if (db.critRateFlat) critRate += db.critRateFlat * debuffScale;
      if (db.critMultFlat) critMult += db.critMultFlat * debuffScale;
      if (db.dodgeFlat) dodgeRate += db.dodgeFlat * debuffScale;
      if (db.cdIncreasePct) cooldownReduction -= db.cdIncreasePct * debuffScale;
      if (db.mpCostIncreasePct) mpCostMult += db.mpCostIncreasePct * debuffScale;
      if (db.dmgTakenPct) dmgTakenMult += db.dmgTakenPct * debuffScale;
      if (db.goldGainPct) goldGainMult += db.goldGainPct * debuffScale;
      if (db.expGainPct) expGainMult += db.expGainPct * debuffScale;
      if (db.tradeSellPct) tradeSellMult += db.tradeSellPct * debuffScale;
      if (db.tradeBuyPct) tradeBuyMult += db.tradeBuyPct * debuffScale;
      if (db.allStatPct) {
        for (const k of STAT_KEYS) pctBoosts[k] = (pctBoosts[k] ?? 0) + db.allStatPct * debuffScale;
      }
    }
  }

  // Apply stat percentage boosts
  for (const k of STAT_KEYS) {
    if (pctBoosts[k]) {
      totalStats[k] *= 1 + pctBoosts[k]!;
    }
  }

  // Active Buffs
  let buffAtk = 0;
  let buffDef = 0;
  let buffSpeed = 0;
  let buffCrit = 0;
  let buffMpRegen = 0;
  for (const b of char.buffs ?? []) {
    if (b.expiresAt > now) {
      buffAtk += b.atkBonus ?? 0;
      buffDef += b.defBonus ?? 0;
      buffSpeed += b.speedBonus ?? 0;
      buffCrit += b.critBonus ?? 0;
      buffMpRegen += b.mpRegenBonus ?? 0;
    }
  }

  // Survival penalties (hunger / thirst / chill) — bypassed by cheatNoHungerUntil
  const survival = char.survival;
  const noHungerCheat = (sys.cheatNoHungerUntil ?? 0) > now;
  let starveZeroHpRegen = false;
  if (survival && !noHungerCheat) {
    if (survival.hunger < 20) {
      physAtkPct -= 0.38;
      magAtkPct -= 0.38;
      moveSpeedPct -= 0.22;
      starveZeroHpRegen = true;
      activeDebuffLabels.push('Đói lả kiệt quệ (-38% ATK, -22% Tốc, ngưng hồi HP)');
    } else if (survival.hunger < 40) {
      physAtkPct -= 0.2;
      magAtkPct -= 0.2;
      moveSpeedPct -= 0.1;
      activeDebuffLabels.push('Đói bụng (-20% ATK, -10% Tốc)');
    }
    if (survival.thirst < 20) {
      moveSpeedPct -= 0.32;
      mpRegenMult *= 0.2;
      activeDebuffLabels.push('Khát khô (-32% Tốc, -80% hồi MP)');
    } else if (survival.thirst < 40) {
      moveSpeedPct -= 0.16;
      mpRegenMult *= 0.55;
      activeDebuffLabels.push('Khát nước (-16% Tốc, -45% hồi MP)');
    }
    if (survival.ailments?.some((a) => a.kind === 'chill' && a.expiresAt > now)) {
      moveSpeedPct -= 0.24;
    }
  }

  if (petInheritsLuk) {
    petPowerMult += totalStats.luk * 0.015;
  }

  const maxHp = Math.max(60, Math.round((105 + char.level * 18 + totalStats.vit * 10.5 + flatHp) * Math.max(0.4, 1 + hpPct)));
  const maxMp = Math.max(40, Math.round((65 + char.level * 11 + totalStats.spi * 7.5 + totalStats.int * 2.8 + flatMp) * Math.max(0.4, 1 + mpPct)));
  const maxStamina = Math.round(95 + totalStats.vit * 1.8 + totalStats.agi * 1.3);

  const physAtk = Math.max(
    5,
    Math.round(
      (10 +
        char.level * 3.0 +
        totalStats.atk * 2.15 +
        totalStats.int * intToPhysAtk +
        totalStats.def * defToPhysAtk +
        buffAtk) *
        Math.max(0.35, 1 + physAtkPct)
    )
  );
  const magAtk = Math.max(
    5,
    Math.round((10 + char.level * 3.0 + totalStats.int * 2.25 + totalStats.spi * 0.75 + buffAtk) * Math.max(0.35, 1 + magAtkPct))
  );
  const defense = Math.max(1, Math.round((4 + char.level * 1.35 + totalStats.def * 1.35 + buffDef) * Math.max(0.35, 1 + defPct)));

  const moveSpeed = Math.round(Math.max(120, Math.min(460, (205 + totalStats.agi * 2.2 + bonusSpeed + buffSpeed) * Math.max(0.55, 1 + moveSpeedPct))));
  const attackSpeed = Number(Math.max(0.65, Math.min(3.2, 1 + totalStats.agi * 0.014 + atkSpeedBonus)).toFixed(2));
  const finalCritRate = Math.max(0.01, Math.min(0.85, critRate + totalStats.luk * 0.0045 + buffCrit));
  const finalCritMult = Number(Math.max(1.25, critMult + totalStats.luk * 0.008).toFixed(2));
  const finalDodge = Math.max(0, Math.min(0.65, dodgeRate + totalStats.agi * 0.0035 + totalStats.luk * 0.002));
  const dashCooldown = Math.max(1.5, Number((3.4 - totalStats.agi * 0.014).toFixed(2)));

  const finalCaptureBonus = Math.max(0, captureBonus + totalStats.spi * 0.004 + totalStats.luk * 0.003);
  const finalPetPower = Number(Math.max(0.25, petPowerMult + totalStats.spi * 0.012 + totalStats.cha * 0.008).toFixed(2));
  const finalTradeSell = Math.max(0.5, Number((tradeSellMult + totalStats.cha * 0.008).toFixed(2)));
  const finalTradeBuy = Math.max(0.55, Number((tradeBuyMult - totalStats.cha * 0.005).toFixed(2)));
  const finalFarmSpeed = Number(Math.max(0.3, farmSpeedMult + totalStats.spi * 0.005).toFixed(2));
  const finalMutation = Math.min(0.75, mutationBonus + totalStats.luk * 0.005);
  const finalCdr = Math.max(-0.4, Math.min(0.4, cooldownReduction + totalStats.int * 0.0035));

  const mpRegen = Number(Math.max(0.2, (1.1 + totalStats.spi * 0.09 + totalStats.int * 0.04) * mpRegenMult + buffMpRegen + flatMpRegen).toFixed(1));
  const hpRegen = starveZeroHpRegen ? 0 : Number(Math.max(0.1, (0.8 + totalStats.vit * 0.12) * hpRegenMult + flatHpRegen).toFixed(1));

  const powerScore = Math.round(
    maxHp * 0.25 +
      (physAtk + magAtk) * 2.4 +
      defense * 2.1 +
      finalCritRate * 450 +
      finalPetPower * 120 +
      equipPowerSum * 1.5 +
      char.level * 40
  );

  return {
    maxHp,
    maxMp,
    maxStamina,
    physAtk,
    magAtk,
    defense,
    moveSpeed,
    attackSpeed,
    critRate: finalCritRate,
    critMult: finalCritMult,
    dodgeRate: finalDodge,
    dashCooldown,
    captureBonus: finalCaptureBonus,
    petPowerMult: finalPetPower,
    maxActivePets,
    tradeSellMult: finalTradeSell,
    tradeBuyMult: finalTradeBuy,
    farmSpeedMult: finalFarmSpeed,
    mutationBonus: finalMutation,
    lifesteal: Math.min(0.5, lifesteal),
    reflectPct: Math.min(1.5, reflectPct),
    mpRegen,
    hpRegen,
    cooldownReduction: finalCdr,
    dmgTakenMult: Number(Math.max(0.5, dmgTakenMult).toFixed(2)),
    mpCostMult: Number(Math.max(0.6, mpCostMult).toFixed(2)),
    goldGainMult: Number(Math.max(0.5, goldGainMult).toFixed(2)),
    expGainMult: Number(Math.max(0.5, expGainMult).toFixed(2)),
    activeDebuffLabels,
    powerScore,
  };
}
