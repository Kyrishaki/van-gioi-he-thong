import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  CharacterAvatar,
  CharacterGender,
  CharacterOriginId,
  CharacterProgressionState,
  CharacterState,
  CharacterStats,
  CoinStatRoll,
  FarmPlot,
  FeatureUnlockId,
  PetInstance,
  RaceId,
  SkillProgress,
  SystemId,
} from '../../shared/types';
import { rollRandomCharacterBio } from '../../shared/bio';
import { ALL_FEATURE_UNLOCK_IDS, createInitialProgressionState } from '../../shared/milestones';
import { createInitialHiddenQuestState, createInitialTutorialState, TUTORIAL_QUESTS } from '../../shared/progression';
import { computeDerivedStats, createEmptyStats, getExpToNextForLevel, INITIAL_EXP_TO_NEXT, MAX_LEVEL, rollAllStatsWithCoins, STAT_KEYS } from '../../shared/stats';
import { createInitialAdventurerState } from '../../shared/quests';
import { RACES } from '../../shared/races';
import { createInitialProfessionState } from '../../shared/alchemy';
import { CHARACTER_ORIGINS, generatePersonalStoryline, ORIGIN_MAP, rollRandomOrigin } from '../../shared/story';
import { createInitialSystemState, SYSTEM_MAP } from '../../shared/systems';
import { pickStarterSkills, SKILL_MAP } from '../../shared/skills';
import { createStaticItem, generateRandomEquipment } from '../../shared/items';
import { hasInnateAffinity } from '../../shared/capabilities';
import { createCapturedPet, MONSTERS } from '../../shared/monsters';
import { rollRandomTalents } from '../../shared/talents';
import { ensureCalendarSurvival } from '../../shared/timeSystem';
import { RANK_META, toRankTier } from '../../shared/ranks';
import { ZONES } from '../../shared/zones';
import { ECONOMY_CONFIG } from '../../shared/economyConfig';

export function buildSkillMasteryMap(unlockedSkills: string[], existing?: Record<string, SkillProgress>): Record<string, SkillProgress> {
  const map: Record<string, SkillProgress> = { ...(existing ?? {}) };
  for (const sid of unlockedSkills) {
    if (!map[sid]) {
      const def = SKILL_MAP[sid];
      const rank = def ? toRankTier(def.rarity) : 'F';
      map[sid] = {
        skillId: sid,
        rank,
        mastery: 0,
        maxMastery: RANK_META[rank].masteryReq,
        uses: 0,
      };
    }
  }
  return map;
}

function safeFiniteNumber(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function safeFiniteInt(val: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function normalizeStatsBlock(raw: Partial<CharacterStats> | undefined, minVal: number, defaultVal: number): CharacterStats {
  const out = createEmptyStats(defaultVal);
  if (!raw || typeof raw !== 'object') return out;
  for (const k of STAT_KEYS) {
    out[k] = safeFiniteInt(raw[k], defaultVal, minVal, 999_999);
  }
  return out;
}

export function normalizeHomeCooldowns(
  raw?: CharacterState['homeCooldowns']
): CharacterState['homeCooldowns'] | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const normalized: NonNullable<CharacterState['homeCooldowns']> = {};
  if (typeof raw.nextTeaAt === 'number' && Number.isFinite(raw.nextTeaAt) && raw.nextTeaAt >= 0) {
    normalized.nextTeaAt = Math.floor(raw.nextTeaAt);
  }
  if (typeof raw.nextRestAt === 'number' && Number.isFinite(raw.nextRestAt) && raw.nextRestAt >= 0) {
    normalized.nextRestAt = Math.floor(raw.nextRestAt);
  }
  if (raw.huntingCooldowns && typeof raw.huntingCooldowns === 'object' && !Array.isArray(raw.huntingCooldowns)) {
    const cleanCooldowns: Record<string, number> = {};
    let count = 0;
    for (const [key, expiry] of Object.entries(raw.huntingCooldowns)) {
      if (count >= 500) break;
      if (typeof key !== 'string') continue;
      const trimmedKey = key.trim();
      if (!trimmedKey || trimmedKey.length > 128) continue;
      if (typeof expiry === 'number' && Number.isFinite(expiry) && expiry >= 0) {
        cleanCooldowns[trimmedKey] = Math.floor(expiry);
        count++;
      }
    }
    normalized.huntingCooldowns = cleanCooldowns;
  }
  return normalized;
}

export function normalizeCharacter(raw: CharacterState): CharacterState {
  const baseStats = normalizeStatsBlock(raw.baseStats, 1, 10);
  const allocatedStats = normalizeStatsBlock(raw.allocatedStats, 0, 0);
  const permBonusStats = normalizeStatsBlock(raw.permBonusStats, 0, 0);
  const unlockedSkills = Array.isArray(raw.unlockedSkills)
    ? raw.unlockedSkills.filter((s): s is string => typeof s === 'string' && s.length > 0)
    : [];
  const skillMastery = buildSkillMasteryMap(unlockedSkills, raw.skillMastery);
  const clampedLevel = safeFiniteInt(raw.level, 1, 1, MAX_LEVEL);
  const allocatedSum = Object.values(allocatedStats).reduce((s, v) => s + (v ?? 0), 0);
  const unspentStatPoints =
    typeof raw.unspentStatPoints === 'number' && Number.isFinite(raw.unspentStatPoints)
      ? Math.max(0, Math.floor(raw.unspentStatPoints))
      : Math.max(0, 5 + (clampedLevel - 1) * 5 - allocatedSum);

  const equipment = { ...(raw.equipment ?? {}) };
  for (const [slot, item] of Object.entries(equipment)) {
    if (item && !item.rank) {
      equipment[slot as keyof typeof equipment] = {
        ...item,
        rank: item.effect?.chestRank ?? toRankTier(item.rarity),
      };
    }
  }

  const inventory = (Array.isArray(raw.inventory) ? raw.inventory : [])
    .filter((it) => it && typeof it === 'object' && typeof it.templateId === 'string')
    .map((it) => {
      const safeQty = safeFiniteInt(it.quantity, 1, 0, 999_999);
      if (safeQty <= 0) return null;
      const hydrated = it.rank ? it : { ...it, rank: it.effect?.chestRank ?? toRankTier(it.rarity) };
      return hydrated.quantity === safeQty ? hydrated : { ...hydrated, quantity: safeQty };
    })
    .filter((it): it is NonNullable<typeof it> => it !== null);

  const pets = (Array.isArray(raw.pets) ? raw.pets : [])
    .filter((p) => p && typeof p === 'object')
    .map((p) => ({
      ...p,
      ...(p.rank ? {} : { rank: toRankTier(p.rarity) }),
      hunger:
        typeof p.hunger === 'number' && Number.isFinite(p.hunger)
          ? Math.max(0, Math.min(100, Math.round(p.hunger)))
          : 85,
    }));
  const currentZone = raw.currentZone && ZONES[raw.currentZone] ? raw.currentZone : 'open_world';
  const fishing = raw.fishing ?? {
    rodRank: 'F',
    totalCatches: 0,
    caughtSpecies: [],
  };

  const survival = ensureCalendarSurvival(raw.survival);
  const profession = raw.profession ?? createInitialProfessionState();
  const story =
    raw.story ??
    generatePersonalStoryline({
      name: raw.name ?? 'Đạo Hữu',
      originId: 'phe_sai',
      systemId: raw.systemId,
    });
  const unlockedMaps = Array.isArray(raw.unlockedMaps) ? raw.unlockedMaps : [];
  const discoveredSettlements = Array.isArray(raw.discoveredSettlements) ? raw.discoveredSettlements : [];
  const bio = raw.bio ?? rollRandomCharacterBio('male');
  const unlockedProfessions = Array.isArray(raw.unlockedProfessions) ? raw.unlockedProfessions : [];
  const unlockedTitleIds = Array.isArray(raw.unlockedTitleIds) ? raw.unlockedTitleIds : [];
  const activeTitleId = raw.activeTitleId ?? null;
  let tutorial = raw.tutorial ?? createInitialTutorialState();
  const safeKillsCheck = safeFiniteInt(raw.kills, 0, 0, Number.MAX_SAFE_INTEGER);
  const newStepIds = new Set(TUTORIAL_QUESTS.map((q) => q.id));
  const hasAnyNewStep =
    (tutorial.completedIds ?? []).some((id) => newStepIds.has(id)) ||
    (tutorial.claimedIds ?? []).some((id) => newStepIds.has(id));
  if (!hasAnyNewStep && (clampedLevel >= 5 || safeKillsCheck >= 15)) {
    const allIds = TUTORIAL_QUESTS.map((q) => q.id);
    tutorial = { completedIds: allIds, claimedIds: allIds, dismissed: true };
  }
  const hiddenQuests = raw.hiddenQuests ?? createInitialHiddenQuestState();
  let progression: CharacterProgressionState;
  if (raw.progression && Array.isArray(raw.progression.unlockedFeatures)) {
    progression = {
      unlockedFeatures: Array.from(new Set(raw.progression.unlockedFeatures)),
      claimedMilestoneIds: Array.isArray(raw.progression.claimedMilestoneIds) ? raw.progression.claimedMilestoneIds : [],
      discoveredFateIds: Array.isArray(raw.progression.discoveredFateIds) ? raw.progression.discoveredFateIds : [],
    };
  } else {
    const inferred: FeatureUnlockId[] = [];
    if (clampedLevel >= 6 || safeKillsCheck >= 20) {
      inferred.push(...ALL_FEATURE_UNLOCK_IDS);
    } else {
      if (safeKillsCheck >= 2) inferred.push('auto_pilot');
      if (inventory.some((i) => i.templateId === 'tool_fishing_rod') || (fishing.totalCatches ?? 0) > 0) inferred.push('fishing');
      if (inventory.some((i) => i.templateId === 'tool_farm_hoe') || (raw.farm?.plots ?? []).some((p) => Boolean(p.seedId))) inferred.push('farm');
      if (inventory.some((i) => i.category === 'capture_orb') || pets.length > 0) inferred.push('pets');
      if (inventory.some((i) => i.templateId === 'tool_smith_hammer' || i.templateId === 'tool_alchemy_cauldron')) inferred.push('craft');
      if (clampedLevel >= 5 || safeKillsCheck >= 18) inferred.push('rift');
    }
    progression = createInitialProgressionState(inferred);
  }
  const raceId: RaceId = raw.raceId && RACES[raw.raceId] ? raw.raceId : 'human';
  const skillTreeNodes = Array.isArray(raw.skillTreeNodes) ? raw.skillTreeNodes : [];
  const skillPoints =
    typeof raw.skillPoints === 'number' && Number.isFinite(raw.skillPoints)
      ? Math.max(0, Math.floor(raw.skillPoints))
      : Math.max(0, 2 + clampedLevel - skillTreeNodes.length);

  const fixedExpToNext =
    typeof raw.expToNext === 'number' && Number.isFinite(raw.expToNext) && raw.expToNext > 0
      ? Math.floor(raw.expToNext)
      : getExpToNextForLevel(clampedLevel);
  const safeGold = safeFiniteInt(raw.gold, 0, 0, Number.MAX_SAFE_INTEGER);
  const safeExp = safeFiniteInt(raw.exp, 0, 0, Number.MAX_SAFE_INTEGER);
  const safeHp = safeFiniteInt(raw.hp, 0, 0, Number.MAX_SAFE_INTEGER);
  const safeMp = safeFiniteInt(raw.mp, 0, 0, Number.MAX_SAFE_INTEGER);
  const safeStamina = safeFiniteInt(raw.stamina, 0, 0, Number.MAX_SAFE_INTEGER);
  const safeRealmIndex = safeFiniteInt(raw.realmIndex, 0, 0, 100);
  const homeCooldowns = normalizeHomeCooldowns(raw.homeCooldowns);
  const safeVersion =
    typeof raw.version === 'number' && Number.isFinite(raw.version) && raw.version >= 1
      ? Math.floor(raw.version)
      : undefined;

  return {
    ...raw,
    level: clampedLevel,
    exp: safeExp,
    expToNext: fixedExpToNext,
    realmIndex: safeRealmIndex,
    hp: safeHp,
    mp: safeMp,
    stamina: safeStamina,
    gold: safeGold,
    baseStats,
    raceId,
    skillPoints,
    skillTreeNodes,
    isDead: Boolean(raw.isDead),
    revivesUsed: safeFiniteInt(raw.revivesUsed, 0, 0, 999_999),
    riftFloor: safeFiniteInt(raw.riftFloor, 1, 1, 999_999),
    bestRiftFloor: safeFiniteInt(raw.bestRiftFloor, 0, 0, 999_999),
    kills: safeFiniteInt(raw.kills, 0, 0, Number.MAX_SAFE_INTEGER),
    bossKills: safeFiniteInt(raw.bossKills, 0, 0, Number.MAX_SAFE_INTEGER),
    captures: safeFiniteInt(raw.captures, 0, 0, Number.MAX_SAFE_INTEGER),
    powerScore: safeFiniteInt(raw.powerScore, 100, 0, Number.MAX_SAFE_INTEGER),
    adventurer: raw.adventurer ?? createInitialAdventurerState(),
    guildId: raw.guildId ?? null,
    currentZone,
    fishing,
    survival,
    profession,
    story,
    bio,
    unlockedProfessions,
    activeTitleId,
    unlockedTitleIds,
    tutorial,
    hiddenQuests,
    progression,
    unlockedMaps,
    discoveredSettlements,
    activeTreasureMarker: raw.activeTreasureMarker ?? null,
    allocatedStats,
    permBonusStats,
    unspentStatPoints,
    skillMastery,
    unlockedSkills,
    dungeonClears: raw.dungeonClears ?? {},
    systemState: {
      ...raw.systemState,
      systemVersion: safeFiniteNumber(raw.systemState?.systemVersion, 1),
      systemPoints: safeFiniteInt(raw.systemState?.systemPoints, 0, 0),
      missionProgress: safeFiniteInt(raw.systemState?.missionProgress, 0, 0),
      missionCompletedCount: safeFiniteInt(raw.systemState?.missionCompletedCount, 0, 0),
      viewers: safeFiniteInt(raw.systemState?.viewers, 0, 0),
      debtBalance: safeFiniteInt(raw.systemState?.debtBalance, 0, 0),
      lastWorldYieldAt: safeFiniteInt(raw.systemState?.lastWorldYieldAt, 0, 0),
      lastActiveAt: safeFiniteInt(raw.systemState?.lastActiveAt, Date.now(), 0),
      isSleeping: Boolean(raw.systemState?.isSleeping),
      sleepStartedAt: safeFiniteInt(raw.systemState?.sleepStartedAt, 0, 0),
      totalSleepSec: safeFiniteInt(raw.systemState?.totalSleepSec, 0, 0),
      cheatCooldownUntil: safeFiniteInt(raw.systemState?.cheatCooldownUntil, 0, 0),
      cheatHundredCritCharges: safeFiniteInt(raw.systemState?.cheatHundredCritCharges, 0, 0),
      cheatNoHungerUntil: safeFiniteInt(raw.systemState?.cheatNoHungerUntil, 0, 0),
      cheatGuaranteedCraftCharges: safeFiniteInt(raw.systemState?.cheatGuaranteedCraftCharges, 0, 0),
      cheatExecuteCharges: safeFiniteInt(raw.systemState?.cheatExecuteCharges, 0, 0),
      cheatGodShieldUntil: safeFiniteInt(raw.systemState?.cheatGodShieldUntil, 0, 0),
    },
    equipment,
    inventory,
    pets,
    ...(homeCooldowns !== undefined ? { homeCooldowns } : {}),
    ...(safeVersion !== undefined ? { version: safeVersion } : {}),
  };
}

export function hydrateCharacterState(raw: CharacterState): CharacterState {
  return normalizeCharacter(raw);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return timingSafeEqual(keyBuf, derivedBuf);
}

export function normalizeName(name: string): string {
  return name.trim().normalize('NFC').replace(/\s+/g, ' ').toLowerCase();
}

export function createInitialFarmPlots(systemId: SystemId): FarmPlot[] {
  const unlockedCount = systemId === 'farm_god' ? 1 : 0;
  return Array.from({ length: 16 }, (_, index) => ({
    index,
    unlocked: index < unlockedCount,
    seedId: null,
    plantedAt: 0,
    growDurationMs: 0,
    watered: false,
    fertilized: false,
    mutated: false,
    ready: false,
  }));
}

export function buildNewCharacterState(params: {
  id: string;
  name: string;
  avatar: CharacterAvatar;
  coinRolls: CoinStatRoll[];
  talents: string[];
  systemId: SystemId;
  originId?: CharacterOriginId;
  raceId?: RaceId;
  gender?: CharacterGender;
  age?: number;
  backgroundId?: string;
  manualBaseStats?: Partial<CharacterStats>;
}): CharacterState {
  const now = Date.now();
  const baseStats = createEmptyStats(10);
  for (const r of params.coinRolls) {
    baseStats[r.stat] = r.total;
  }
  if (params.manualBaseStats) {
    for (const k of STAT_KEYS) {
      const v = params.manualBaseStats[k];
      if (typeof v === 'number' && Number.isFinite(v)) {
        baseStats[k] = Math.max(1, Math.min(9999, Math.round(v)));
      }
    }
  }

  const raceId: RaceId = params.raceId && RACES[params.raceId] ? params.raceId : 'human';
  const raceDef = RACES[raceId];

  const originId: CharacterOriginId =
    params.originId && ORIGIN_MAP[params.originId]
      ? params.originId
      : rollRandomOrigin().id;
  const originDef = ORIGIN_MAP[originId];
  const bio = rollRandomCharacterBio(params.gender, {
    age: params.age,
    backgroundId: params.backgroundId,
  });
  const innate = hasInnateAffinity({
    talents: params.talents,
    systemId: params.systemId,
    originId,
    backgroundId: bio.backgroundId,
  });

  const sigSkill = SYSTEM_MAP[params.systemId]?.signatureSkillId;
  const starterSkills = pickStarterSkills(baseStats, sigSkill, raceDef.signatureSkillId);
  const starterWeapon = generateRandomEquipment({
    level: 1,
    slot: 'weapon',
    rank: 'D',
    luk: baseStats.luk,
  });

  const cleanName = params.name.trim().replace(/\s+/g, ' ');
  const starterState: CharacterState = {
    id: params.id,
    name: cleanName,
    avatar: params.avatar,
    level: 1,
    exp: 0,
    expToNext: INITIAL_EXP_TO_NEXT,
    realmIndex: 0,
    hp: 200,
    mp: 100,
    stamina: 100,
    gold: ECONOMY_CONFIG.STARTER_BASE_GOLD + (originDef?.starterGoldBonus ?? 0),
    baseStats,
    allocatedStats: createEmptyStats(0),
    permBonusStats: createEmptyStats(0),
    coinRolls: params.coinRolls,
    unspentStatPoints: 5,
    talents: params.talents,
    raceId,
    systemId: params.systemId,
    systemState: {
      ...createInitialSystemState(params.systemId),
      lastActiveAt: now,
      isSleeping: false,
      totalSleepSec: 0,
    },
    unlockedSkills: starterSkills.unlocked,
    skillMastery: buildSkillMasteryMap(starterSkills.unlocked),
    equippedSkills: starterSkills.equipped,
    skillPoints: 3,
    skillTreeNodes: [],
    equipment: {
      weapon: starterWeapon,
    },
    inventory: [
      createStaticItem('mat_ngo_dao', 2),
      createStaticItem('pot_hp_small', 5),
      createStaticItem('pot_mp_small', 5),
      createStaticItem('art_substitute_talisman', 1),
      ...(innate.fishing ? [createStaticItem('tool_fishing_rod', 1), createStaticItem('bait_worm', 5)] : []),
      ...(innate.farming ? [createStaticItem('tool_farm_hoe', 1), createStaticItem('seed_linh_thao', 4)] : []),
      ...(innate.pets ? [createStaticItem('orb_basic', 5), createStaticItem('pet_kibble', 3)] : []),
      ...(innate.forging ? [createStaticItem('tool_smith_hammer', 1), createStaticItem('mat_huyen_thiet', 3)] : []),
      ...(innate.alchemy ? [createStaticItem('tool_alchemy_cauldron', 1), createStaticItem('mat_thao_duoc', 4)] : []),
      ...(innate.appraisal ? [createStaticItem('book_appraisal', 1)] : []),
      ...(originDef?.starterItemId ? [createStaticItem(originDef.starterItemId, 1)] : []),
      ...(originDef?.extraStarterItems ?? []).map((x) => createStaticItem(x.id, x.count)),
    ],
    pets: [],
    farm: {
      weather: 'Nắng Đẹp',
      weatherChangedAt: now,
      plots: createInitialFarmPlots(params.systemId),
    },
    buffs: [],
    fishing: {
      rodRank: 'F',
      totalCatches: 0,
      caughtSpecies: [],
    },
    survival: ensureCalendarSurvival({ bleedSeverity: 0 }),
    profession: createInitialProfessionState(),
    story: generatePersonalStoryline({
      name: cleanName,
      originId,
      systemId: params.systemId,
      bio,
    }),
    bio,
    unlockedProfessions: [],
    activeTitleId: null,
    unlockedTitleIds: [],
    tutorial: createInitialTutorialState(),
    hiddenQuests: createInitialHiddenQuestState(),
    progression: createInitialProgressionState([
      ...(innate.fishing ? (['fishing'] as FeatureUnlockId[]) : []),
      ...(innate.farming ? (['farm'] as FeatureUnlockId[]) : []),
      ...(innate.pets ? (['pets'] as FeatureUnlockId[]) : []),
      ...(innate.forging || innate.alchemy ? (['craft'] as FeatureUnlockId[]) : []),
    ]),
    unlockedMaps: [],
    discoveredSettlements: [],
    activeTreasureMarker: null,
    currentZone: 'open_world',
    riftFloor: 1,
    bestRiftFloor: 0,
    dungeonClears: {},
    kills: 0,
    bossKills: 0,
    captures: 0,
    pvpRating: 1000,
    pvpWins: 0,
    pvpLosses: 0,
    powerScore: 100,
    isDead: false,
    revivesUsed: 0,
    adventurer: createInitialAdventurerState(now),
    guildId: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };

  const derived = computeDerivedStats(starterState, now);
  starterState.hp = derived.maxHp;
  starterState.mp = derived.maxMp;
  starterState.stamina = derived.maxStamina;
  starterState.powerScore = derived.powerScore;

  return starterState;
}

export function initDatabase(dbPath?: string): DatabaseSync {
  const targetPath = dbPath ?? process.env.DB_PATH ?? path.resolve(process.cwd(), 'server/data/vangioi.db');
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  const db = new DatabaseSync(targetPath);
  snapshotBeforeUpgrade(db, targetPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      username_normalized TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'player',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL DEFAULT 'system_seed',
      name TEXT NOT NULL,
      name_normalized TEXT NOT NULL UNIQUE,
      system_id TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      gold INTEGER NOT NULL DEFAULT 0,
      power_score INTEGER NOT NULL DEFAULT 100,
      pvp_rating INTEGER NOT NULL DEFAULT 1000,
      pvp_wins INTEGER NOT NULL DEFAULT 0,
      pvp_losses INTEGER NOT NULL DEFAULT 0,
      is_dead INTEGER NOT NULL DEFAULT 0,
      version INTEGER NOT NULL DEFAULT 1,
      state_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS world_events (
      id TEXT PRIMARY KEY,
      day_key TEXT NOT NULL,
      title TEXT NOT NULL,
      desc TEXT NOT NULL,
      zone TEXT NOT NULL,
      x INTEGER NOT NULL,
      y INTEGER NOT NULL,
      relic_name TEXT NOT NULL,
      relic_rank TEXT NOT NULL,
      relic_icon TEXT NOT NULL,
      relic_color TEXT NOT NULL,
      item_json TEXT NOT NULL,
      claimed_by_char_id TEXT,
      claimed_by_name TEXT,
      claimed_at INTEGER,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS guilds (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_normalized TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL,
      motto TEXT NOT NULL,
      leader_char_id TEXT NOT NULL,
      leader_name TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1,
      treasury_gold INTEGER NOT NULL DEFAULT 0,
      home_zone TEXT NOT NULL DEFAULT 'open_world',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS guild_members (
      guild_id TEXT NOT NULL,
      char_id TEXT NOT NULL,
      char_name TEXT NOT NULL,
      role_key TEXT NOT NULL DEFAULT 'member',
      custom_title TEXT NOT NULL DEFAULT 'Thành Viên',
      contribution INTEGER NOT NULL DEFAULT 0,
      joined_at INTEGER NOT NULL,
      PRIMARY KEY (guild_id, char_id)
    );

    CREATE TABLE IF NOT EXISTS player_cities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_normalized TEXT NOT NULL UNIQUE,
      zone TEXT NOT NULL,
      x INTEGER NOT NULL,
      y INTEGER NOT NULL,
      is_autonomous INTEGER NOT NULL DEFAULT 0,
      owner_char_id TEXT,
      owner_name TEXT NOT NULL,
      guild_id TEXT,
      level INTEGER NOT NULL DEFAULT 1,
      treasury_gold INTEGER NOT NULL DEFAULT 0,
      tax_rate INTEGER NOT NULL DEFAULT 5,
      market_name TEXT NOT NULL,
      roles_json TEXT NOT NULL,
      buildings_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS city_market_items (
      id TEXT PRIMARY KEY,
      city_id TEXT NOT NULL,
      seller_char_id TEXT,
      seller_name TEXT NOT NULL,
      is_npc_stock INTEGER NOT NULL DEFAULT 0,
      item_json TEXT NOT NULL,
      price INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tombstones (
      id TEXT PRIMARY KEY,
      char_id TEXT NOT NULL,
      char_name TEXT NOT NULL,
      user_id TEXT NOT NULL,
      level INTEGER NOT NULL,
      adv_rank TEXT NOT NULL,
      death_cause TEXT NOT NULL,
      zone TEXT NOT NULL,
      x INTEGER NOT NULL,
      y INTEGER NOT NULL,
      gold INTEGER NOT NULL DEFAULT 0,
      loot_json TEXT,
      looted_by_name TEXT,
      respects_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS heirlooms (
      char_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      from_name TEXT NOT NULL,
      item_json TEXT NOT NULL,
      claimed_by TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parties (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      leader_char_id TEXT NOT NULL,
      leader_name TEXT NOT NULL,
      members_json TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS market_listings (
      id TEXT PRIMARY KEY,
      seller_id TEXT NOT NULL,
      seller_name TEXT NOT NULL,
      listing_type TEXT NOT NULL,
      title TEXT NOT NULL,
      rarity TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      price INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      buyer_id TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mailbox (
      id TEXT PRIMARY KEY,
      recipient_id TEXT NOT NULL,
      title TEXT NOT NULL,
      gold INTEGER NOT NULL DEFAULT 0,
      item_json TEXT,
      pet_json TEXT,
      claimed INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
  `);

  // Safe migration for existing SQLite databases
  const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!userCols.some((c) => c.name === 'role')) {
    db.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'player'`);
  }

  const charCols = db.prepare('PRAGMA table_info(characters)').all() as Array<{ name: string }>;
  if (!charCols.some((c) => c.name === 'user_id')) {
    db.exec(`ALTER TABLE characters ADD COLUMN user_id TEXT NOT NULL DEFAULT 'system_seed'`);
  }
  if (!charCols.some((c) => c.name === 'is_dead')) {
    db.exec(`ALTER TABLE characters ADD COLUMN is_dead INTEGER NOT NULL DEFAULT 0`);
  }
  if (!charCols.some((c) => c.name === 'version')) {
    db.exec(`ALTER TABLE characters ADD COLUMN version INTEGER NOT NULL DEFAULT 1`);
  }

  seedAdminAccount(db);
  seedAutonomousCities(db);
  seedInitialWorld(db);
  return db;
}

function seedAutonomousCities(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM player_cities').get();
  if (row && Number(row.cnt) > 0) return;

  const now = Date.now();
  const seeds = [
    { id: 'city_auto_nhan', name: 'Thiên Hạ Đế Đô (Tự Trị)', zone: 'open_world', x: 5200, y: 3900, marketName: 'Chợ Đế Đô Nhân Giới', owner: 'Thái Thú NPC Lý Chính' },
    { id: 'city_auto_tien', name: 'Thái Huyền Tiên Thành (Tự Trị)', zone: 'forest', x: 4500, y: 3400, marketName: 'Tiên Phường Thanh Mộc', owner: 'Thành Chủ NPC Thanh Hư' },
    { id: 'city_auto_mat', name: 'Pháo Đài Bình Minh (Tự Trị)', zone: 'urban_ruins', x: 4500, y: 3400, marketName: 'Chợ Quân Nhu Phế Tích', owner: 'Chỉ Huy NPC Thiết Tâm' },
    { id: 'city_auto_hai', name: 'Long Cung Thủy Đô (Tự Trị)', zone: 'deep_ocean', x: 4500, y: 3400, marketName: 'Chợ Ngọc Long Cung', owner: 'Thủy Tướng NPC Ngao Quảng' },
    { id: 'city_auto_ma', name: 'Ma Hoàng Huyết Thành (Tự Trị)', zone: 'demon_realm', x: 4600, y: 3500, marketName: 'Hắc Thị Ma Vực', owner: 'Ma Tướng NPC Huyết Ảnh' },
    { id: 'city_auto_thien', name: 'Cửu Trùng Thần Đô (Tự Trị)', zone: 'heaven_realm', x: 4600, y: 3500, marketName: 'Thiên Đình Bảo Các', owner: 'Thiên Tướng NPC Lôi Chấn' },
  ];

  const defaultRoles = JSON.stringify({
    city_lord: 'Thái Thú Tự Trị (NPC)',
    merchant_master: 'Chưởng Quỹ Chợ Tự Trị',
    guard_captain: 'Đội Trưởng Tuần Thành',
  });
  const defaultBuildings = JSON.stringify({
    market: 2,
    guild_hall: 1,
    forge: 2,
    walls: 2,
    spirit_vein: 1,
  });

  const insertCity = db.prepare(
    `INSERT INTO player_cities (
      id, name, name_normalized, zone, x, y, is_autonomous, owner_char_id, owner_name, guild_id, level, treasury_gold, tax_rate, market_name, roles_json, buildings_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 1, NULL, ?, NULL, 2, 1500, 5, ?, ?, ?, ?)`
  );
  const insertStock = db.prepare(
    `INSERT INTO city_market_items (
      id, city_id, seller_char_id, seller_name, is_npc_stock, item_json, price, status, created_at
    ) VALUES (?, ?, NULL, ?, 1, ?, ?, 'active', ?)`
  );

  for (const s of seeds) {
    insertCity.run(
      s.id,
      s.name,
      normalizeName(s.name),
      s.zone,
      s.x,
      s.y,
      s.owner,
      s.marketName,
      defaultRoles,
      defaultBuildings,
      now
    );

    const npcGoods = [
      { item: createStaticItem('art_substitute_talisman', 1), price: 290 },
      { item: createStaticItem('art_revive_doll', 1), price: 580 },
      { item: createStaticItem('pot_dai_hoan', 1), price: 150 },
      { item: createStaticItem('chest_B', 1), price: 420 },
    ];
    npcGoods.forEach((g, idx) => {
      insertStock.run(
        `cmi_seed_${s.id}_${idx}`,
        s.id,
        s.owner,
        JSON.stringify(g.item),
        g.price,
        now
      );
    });
  }
}

// Keeps one copy of the data from before the heirloom release, next to the database
function snapshotBeforeUpgrade(db: DatabaseSync, dbFile: string): void {
  const has = (name: string) => Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name));
  const copy = `${dbFile}.truoc-nang-cap`;
  if (dbFile === ':memory:' || !has('users') || has('heirlooms') || fs.existsSync(copy)) return;
  try {
    db.prepare('VACUUM INTO ?').run(copy);
    console.log(`[DB] Đã sao lưu dữ liệu cũ: ${copy} (${fs.statSync(copy).size} byte)`);
  } catch (err) {
    console.error('[DB] Không sao lưu được dữ liệu cũ', err);
  }
}

// The well-known dev password must never reach a public server: production takes
// ADMIN_PASSWORD, or locks the account behind a random one when it is missing.
function initialAdminPassword(): string {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  return process.env.NODE_ENV === 'production' ? randomBytes(24).toString('hex') : 'admin123';
}

function seedAdminAccount(db: DatabaseSync): void {
  const existing = db.prepare("SELECT id, role, password_hash FROM users WHERE username_normalized = 'admin'").get() as
    | { id: string; role: string; password_hash: string }
    | undefined;
  if (!existing) {
    db.prepare(
      'INSERT INTO users (id, username, username_normalized, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run('usr_admin_root', 'admin', 'admin', hashPassword(initialAdminPassword()), 'admin', Date.now());
    return;
  }
  if (existing.role !== 'admin') {
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
  }
  // Servers created before ADMIN_PASSWORD existed still have the default password
  if (process.env.ADMIN_PASSWORD && verifyPassword('admin123', existing.password_hash)) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(process.env.ADMIN_PASSWORD), existing.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(existing.id);
    console.log('[DB] Đã thay mật khẩu admin mặc định');
  }
}

function seedInitialWorld(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) as cnt FROM characters').get();
  if (row && Number(row.cnt) > 0) return;

  const pioneers: Array<{
    id: string;
    name: string;
    systemId: SystemId;
    level: number;
    pvpRating: number;
    cloakColor: string;
    skills: [string, string, string, string];
  }> = [
    {
      id: 'seed_han_lap',
      name: 'Hàn Lập',
      systemId: 'signin',
      level: 8,
      pvpRating: 1185,
      cloakColor: '#0f766e',
      skills: ['van_kiem_quy_tong', 'bat_quai_tran_phap', 'tuc_anh_thien_hanh', 'kim_chung_ho_the'],
    },
    {
      id: 'seed_tieu_viem',
      name: 'Tiêu Viêm',
      systemId: 'devour',
      level: 9,
      pvpRating: 1210,
      cloakColor: '#b91c1c',
      skills: ['hoa_lien_no', 'pha_thien_tram', 'thon_phe_huyet_quang', 'cuong_bao_chan_nhac'],
    },
    {
      id: 'seed_lam_dong',
      name: 'Lâm Động',
      systemId: 'beast_tamer',
      level: 7,
      pvpRating: 1120,
      cloakColor: '#4338ca',
      skills: ['trieu_hoan_u_linh', 'thu_than_cuong_hoa', 'cuu_tieu_than_loi', 'toai_thach_xung_phong'],
    },
    {
      id: 'seed_bach_tieu_thuan',
      name: 'Bạch Tiểu Thuần',
      systemId: 'reflect',
      level: 6,
      pvpRating: 1090,
      cloakColor: '#1d4ed8',
      skills: ['bat_diet_kim_than', 'kim_chung_ho_the', 'van_doc_thien_la', 'tuc_anh_thien_hanh'],
    },
    {
      id: 'seed_luc_chau',
      name: 'Lục Châu',
      systemId: 'one_slash',
      level: 11,
      pvpRating: 1290,
      cloakColor: '#7e22ce',
      skills: ['doc_co_cuu_kiem', 'hon_don_pha_toai', 'thien_thach_giang_lam', 'bat_diet_kim_than'],
    },
    {
      id: 'seed_to_minh',
      name: 'Tô Minh',
      systemId: 'hundred_crit',
      level: 5,
      pvpRating: 1055,
      cloakColor: '#b45309',
      skills: ['kim_tien_khai_dao', 'hoa_cau_thuat', 'bay_no_dia_loi', 'anh_sat_phan_kich'],
    },
  ];

  const insertChar = db.prepare(`
    INSERT INTO characters (
      id, name, name_normalized, system_id, level, gold, power_score, pvp_rating, pvp_wins, pvp_losses, state_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertListing = db.prepare(`
    INSERT INTO market_listings (
      id, seller_id, seller_name, listing_type, title, rarity, payload_json, price, status, buyer_id, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', NULL, ?)
  `);

  const now = Date.now();
  for (const p of pioneers) {
    const rolled = rollAllStatsWithCoins();
    const talents = rollRandomTalents(3).map((t) => t.id);
    const state = buildNewCharacterState({
      id: p.id,
      name: p.name,
      avatar: {
        cloakColor: p.cloakColor,
        trimColor: '#f5b942',
        auraColor: '#38bdf8',
      },
      coinRolls: rolled.rolls,
      talents,
      systemId: p.systemId,
    });
    state.level = p.level;
    state.gold = 900 + p.level * 120;
    state.pvpRating = p.pvpRating;
    state.pvpWins = Math.floor(p.level * 1.5);
    state.pvpLosses = Math.floor(p.level * 0.4);
    state.unlockedSkills = Array.from(new Set([...state.unlockedSkills, ...p.skills]));
    state.equippedSkills = p.skills;
    state.equipment.weapon = generateRandomEquipment({ level: p.level, slot: 'weapon', rarity: 'epic', luk: 20 });
    state.equipment.armor = generateRandomEquipment({ level: p.level, slot: 'armor', rarity: 'rare', luk: 20 });
    state.equipment.accessory = generateRandomEquipment({ level: p.level, slot: 'accessory', rarity: 'rare', luk: 20 });

    const petSpecies = MONSTERS[Math.floor(Math.random() * 6)];
    const pet = createCapturedPet(petSpecies, 1);
    pet.active = true;
    pet.level = Math.max(1, p.level - 1);
    state.pets = [pet];

    const derived = computeDerivedStats(state, now);
    state.hp = derived.maxHp;
    state.mp = derived.maxMp;
    state.powerScore = derived.powerScore;

    insertChar.run(
      state.id,
      state.name,
      normalizeName(state.name),
      state.systemId,
      state.level,
      state.gold,
      state.powerScore,
      state.pvpRating,
      state.pvpWins,
      state.pvpLosses,
      JSON.stringify(state),
      now,
      now
    );
  }

  // Seed initial player auction listings so the online market feels alive immediately
  const sampleItems = [
    {
      seller: pioneers[0],
      item: generateRandomEquipment({ level: 5, slot: 'weapon', rarity: 'epic', luk: 22 }),
      price: 220,
    },
    {
      seller: pioneers[1],
      item: generateRandomEquipment({ level: 6, slot: 'armor', rarity: 'epic', luk: 20 }),
      price: 260,
    },
    {
      seller: pioneers[4],
      item: generateRandomEquipment({ level: 8, slot: 'accessory', rarity: 'legendary', luk: 30 }),
      price: 490,
    },
    {
      seller: pioneers[3],
      item: createStaticItem('pot_dai_hoan', 3),
      price: 165,
    },
  ];

  sampleItems.forEach((entry, idx) => {
    insertListing.run(
      `lst_seed_${idx}`,
      entry.seller.id,
      entry.seller.name,
      'item',
      entry.item.name,
      entry.item.rarity,
      JSON.stringify(entry.item),
      entry.price,
      now - idx * 60000
    );
  });

  // Seed 2 Pets on the Market
  const pet1: PetInstance = { ...createCapturedPet(MONSTERS[1], 1), active: false };
  const pet2: PetInstance = { ...createCapturedPet(MONSTERS[6], 1), active: false };
  insertListing.run(
    'lst_seed_pet_1',
    pioneers[2].id,
    pioneers[2].name,
    'pet',
    `${pet1.name} (Lv.${pet1.level})`,
    pet1.rarity,
    JSON.stringify(pet1),
    310,
    now - 120000
  );
  insertListing.run(
    'lst_seed_pet_2',
    pioneers[2].id,
    pioneers[2].name,
    'pet',
    `${pet2.name} (Lv.${pet2.level})`,
    pet2.rarity,
    JSON.stringify(pet2),
    540,
    now - 180000
  );
}
