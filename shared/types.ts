import type { DuelEvent, DuelFighter, DuelMove } from './duel';
import type { RankTier } from './ranks';

export type { RankTier };

export type StatKey = 'atk' | 'def' | 'int' | 'agi' | 'vit' | 'luk' | 'spi' | 'cha';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';

export type EquipSlot = 'weapon' | 'offhand' | 'armor' | 'helm' | 'boots' | 'accessory';

export type WeaponStyle = 'melee' | 'ranged' | 'beam' | 'spread';

export type RaceId = string;

export type SkillTreeBranchId =
  | 'sword_martial'
  | 'element_space'
  | 'demon_blood'
  | 'divine_ward'
  | 'beast_alchemy';

export type ZoneId =
  | 'hub'
  | 'open_world'
  | 'forest'
  | 'urban_ruins'
  | 'desert_waste'
  | 'poison_swamp'
  | 'volcano'
  | 'glacier'
  | 'deep_ocean'
  | 'thunder_plains'
  | 'sword_grave'
  | 'ghost_nether'
  | 'demon_realm'
  | 'heaven_realm'
  | 'sky_islands'
  | 'chaos_abyss'
  | 'rift'
  | 'dungeon'
  | 'pvp_arena';

export type RealmId =
  | 'nhan_gioi'
  | 'tu_tien_gioi'
  | 'ma_gioi'
  | 'thien_gioi'
  | 'mat_the_gioi'
  | 'hai_vuc'
  | 'hon_don_gioi';

export type TerrainKind =
  | 'forest'
  | 'swamp'
  | 'lava'
  | 'glacier'
  | 'ruins'
  | 'desert'
  | 'celestial'
  | 'demon_waste'
  | 'water'
  | 'herb_grove';

export type SettlementTier = 'capital' | 'town' | 'outpost';

export type SurvivalAilmentKind =
  | 'poison'
  | 'bleed'
  | 'burn'
  | 'chill'
  | 'miasma'
  | 'deep_wound'
  | 'infection'
  | 'fracture'
  | 'pain'
  | 'exhausted'
  | 'sleepy';

export type ManualActionKind =
  | 'eat'
  | 'drink'
  | 'drink_raw'
  | 'bandage'
  | 'disinfect'
  | 'splint'
  | 'heal_potion'
  | 'mana_potion'
  | 'detox'
  | 'light_campfire'
  | 'boil_water'
  | 'cook_meat'
  | 'collect_water'
  | 'forage_wood'
  | 'loot_drop'
  | 'rest_sit';

export interface ManualActionState {
  kind: ManualActionKind;
  label: string;
  progress01: number;
  remainingSec: number;
  totalSec: number;
  cancelOnMove: boolean;
}

export type CharacterOriginId = string;

export type CharacterGender = 'male' | 'female';

export type ProfessionId = 'alchemist' | 'blacksmith' | 'tamer' | 'merchant' | 'botanist' | 'angler';

export type CombatClassId =
  | 'sword_vanguard'
  | 'iron_guardian'
  | 'element_mage'
  | 'shadow_scout'
  | 'spirit_healer'
  | 'beast_summoner';

export interface ExpeditionMemberSummary {
  charId: string;
  name: string;
  level: number;
  classId: CombatClassId | null;
  professions: ProfessionId[];
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  contribution: number;
  isAi: boolean;
  roleSkillCd: number;
  supplyCd: number;
}

export interface ExpeditionSynergySummary {
  activeSynergies: Array<{ id: string; name: string; desc: string; source: 'class' | 'profession' }>;
  atkBonusPct: number;
  defReductionPct: number;
  expBonusPct: number;
  goldBonusPct: number;
  lootBonusPct: number;
  healBonusPct: number;
  hazardMitigationPct: number;
}

export type ExpeditionEnemyIntent = 'strike' | 'sweep' | 'gather' | 'burst';
export type ExpeditionAction = 'attack' | 'role_skill' | 'supply_share' | 'guard';

export interface ExpeditionRoomSummary {
  id: string;
  expeditionId: string;
  expeditionName: string;
  zoneId: ZoneId;
  minLevel: number;
  rank: RankTier;
  leaderCharId: string;
  status: 'recruiting' | 'in_progress' | 'completed' | 'failed';
  stage: 1 | 2 | 3;
  totalStages: 3;
  stageName: string;
  enemyName: string;
  enemyHp: number;
  enemyMaxHp: number;
  enemyAtk: number;
  enemyIsBoss: boolean;
  armorBreakTurns: number;
  partyShieldTurns: number;
  bossWeakenedTurns: number;
  lootBonusRunPct: number;
  /** Everyone picks at once; the round resolves when all are ready or time runs out. */
  round: number;
  roundEndsAt: number | null;
  readyIds: string[];
  enemyIntent: ExpeditionEnemyIntent;
  members: ExpeditionMemberSummary[];
  synergy: ExpeditionSynergySummary;
  log: string[];
  claimedBy: string[];
  createdAt: number;
}

export interface ExpeditionInvitePayload {
  roomId: string;
  expeditionName: string;
  fromCharId: string;
  fromName: string;
  zoneName: string;
}

export interface CharacterBio {
  gender: CharacterGender;
  age: number;
  ageStageLabel: string;
  backgroundId: string;
  backgroundTitle: string;
  backgroundRank?: RankTier;
  birthplace: string;
  traitNote: string;
}

export interface TutorialQuestState {
  completedIds: string[];
  claimedIds: string[];
  dismissed?: boolean;
}

export interface HiddenQuestState {
  discoveredIds: string[];
  claimedIds: string[];
}

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SurvivalState {
  hunger: number;
  thirst: number;
  bodyTemp: number;
  ailments: Array<{ kind: SurvivalAilmentKind; expiresAt: number }>;
  worldTimeMinutes: number;
  dayOfSeason?: number;
  season?: SeasonId;
  year?: number;
  totalDaysElapsed?: number;
  fatigue?: number;
  pain?: number;
  bleedSeverity?: number;
  bandagedUntil?: number;
  infectionLevel?: number;
  painLevel?: number;
  fracture?: boolean;
  campfireActiveUntil?: number;
  campfireX?: number;
  campfireY?: number;
}

export interface ProfessionState {
  alchemyLevel: number;
  alchemyExp: number;
  alchemyExpToNext: number;
  alchemyRank: RankTier;
  totalBrewed: number;
  pillsCrafted: number;
}

export interface StoryChoice {
  id: string;
  label: string;
  desc: string;
  rewardSummary: string;
  rewardGold?: number;
  rewardPermStat?: Partial<CharacterStats>;
  rewardItemId?: string;
  rewardMapZone?: ZoneId;
  titleGrant?: string;
}

export interface StoryChapter {
  index: number;
  title: string;
  summary: string;
  lore: string;
  objectiveType: 'visit_settlement' | 'brew_alchemy' | 'slay_monsters' | 'buy_map' | 'enter_realm' | 'slay_boss';
  objectiveTarget: number;
  objectiveRealm?: RealmId;
  objectiveLabel: string;
  progress: number;
  completed: boolean;
  chosenOptionId?: string;
  choices: StoryChoice[];
}

export interface CharacterStoryline {
  originId: CharacterOriginId;
  originName: string;
  title: string;
  nemesisName: string;
  relicName: string;
  prologue: string;
  currentChapter: number;
  chapters: StoryChapter[];
  journal: string[];
}

export interface AuthUser {
  id: string;
  username: string;
  role: 'player' | 'admin';
}

export type CoinFace = 'yang' | 'yin' | 'supreme' | 'dark';

export interface CoinStatRoll {
  stat: StatKey;
  coins: CoinFace[];
  total: number;
  supremeCount: number;
  darkCount: number;
}

export type CharacterStats = Record<StatKey, number>;

export interface DerivedStats {
  maxHp: number;
  maxMp: number;
  maxStamina: number;
  physAtk: number;
  magAtk: number;
  defense: number;
  moveSpeed: number;
  attackSpeed: number;
  critRate: number;
  critMult: number;
  dodgeRate: number;
  dashCooldown: number;
  captureBonus: number;
  petPowerMult: number;
  maxActivePets: number;
  tradeSellMult: number;
  tradeBuyMult: number;
  farmSpeedMult: number;
  mutationBonus: number;
  lifesteal: number;
  reflectPct: number;
  mpRegen: number;
  hpRegen: number;
  cooldownReduction: number;
  dmgTakenMult: number;
  mpCostMult: number;
  goldGainMult: number;
  expGainMult: number;
  activeDebuffLabels: string[];
  powerScore: number;
}

export interface TalentDef {
  id: string;
  name: string;
  rarity: Rarity;
  rank?: RankTier;
  category: 'combat' | 'pet' | 'farm' | 'trade' | 'craft' | 'luck' | 'hybrid';
  isSupreme?: boolean;
  isFlawed?: boolean;
  description: string;
  effects: {
    statFlat?: Partial<CharacterStats>;
    statPct?: Partial<CharacterStats>;
    hpPct?: number;
    mpPct?: number;
    critRate?: number;
    critMult?: number;
    dodgeRate?: number;
    lifesteal?: number;
    reflectPct?: number;
    captureBonus?: number;
    petPowerMult?: number;
    maxActivePets?: number;
    farmSpeedMult?: number;
    mutationBonus?: number;
    tradeSellMult?: number;
    tradeBuyMult?: number;
    craftTierBonus?: number;
    cooldownReduction?: number;
    expMult?: number;
    goldMult?: number;
    intToPhysAtkRatio?: number;
    defToPhysAtkRatio?: number;
    vitToRegenRatio?: number;
  };
}

export type SystemGenre = 'doi_thuong' | 'mat_the' | 'tu_tien' | 'hac_am' | 'chu_thien';

export type SystemId = string;

export interface SystemDebuff {
  label: string;
  hpPct?: number;
  mpPct?: number;
  physAtkPct?: number;
  magAtkPct?: number;
  defPct?: number;
  moveSpeedPct?: number;
  atkSpeedPct?: number;
  critRateFlat?: number;
  critMultFlat?: number;
  dodgeFlat?: number;
  cdIncreasePct?: number;
  mpCostIncreasePct?: number;
  dmgTakenPct?: number;
  goldGainPct?: number;
  expGainPct?: number;
  tradeSellPct?: number;
  tradeBuyPct?: number;
  allStatPct?: number;
  standStillDrain?: boolean;
  combatDotPct?: number;
  debtTickGold?: number;
  backfireChance?: number;
}

export interface SystemDef {
  id: SystemId;
  name: string;
  shortName: string;
  tagline: string;
  rank: RankTier;
  genre: SystemGenre;
  rarity: Rarity;
  color: string;
  icon: string;
  passiveDesc: string;
  buffChips: string[];
  debuffs: SystemDebuff[];
  signatureSkillId: string;
  activeSkillName: string;
  activeSkillDesc: string;
  activeCooldown: number;
  activeMpCost: number;
  missionLabel: string;
  missionTarget: number;
  missionType: 'kills' | 'casts' | 'gold_spent' | 'harvest' | 'dungeon' | 'craft';
  gameplayStyle: string;
  passiveBonuses?: {
    statFlat?: Partial<CharacterStats>;
    allStatPct?: number;
    hpPct?: number;
    mpPct?: number;
    physAtkPct?: number;
    magAtkPct?: number;
    defPct?: number;
    moveSpeedPct?: number;
    atkSpeedBonus?: number;
    critRate?: number;
    critMult?: number;
    dodgeRate?: number;
    lifesteal?: number;
    reflectPct?: number;
    mpRegenMult?: number;
    hpRegenMult?: number;
    goldGainMult?: number;
    expGainMult?: number;
    petPowerMult?: number;
    maxActivePets?: number;
    farmSpeedMult?: number;
    tradeSellMult?: number;
    tradeBuyMult?: number;
  };
}

export interface GodChoiceOption {
  id: string;
  label: string;
  risk: 'Táo Bạo' | 'Ổn Trọng' | 'Hỗn Loạn';
  desc: string;
  rewardGold?: number;
  rewardExp?: number;
  rewardStat?: Partial<CharacterStats>;
  rewardTicket?: number;
  rewardSkillId?: string;
}

export interface LifeSimResult {
  years: number;
  events: string[];
  rewards: Array<{
    id: string;
    title: string;
    desc: string;
    gold?: number;
    exp?: number;
    statGain?: Partial<CharacterStats>;
    skillId?: string;
    itemRarity?: Rarity;
  }>;
}

export interface MutationOption {
  id: string;
  name: string;
  desc: string;
  rarity: Rarity;
  effectKey: string;
  value: number;
}

export interface ChatGroupEntry {
  id: string;
  sender: string;
  realm: string;
  message: string;
  redEnvelope?: {
    claimed: boolean;
    gold: number;
    ticket?: number;
    statKey?: StatKey;
    statVal?: number;
  };
  timestamp: number;
}

export interface SystemState {
  systemId: SystemId;
  level: number;
  lastSignInAt: number;
  signedZones: string[];
  signInCount: number;
  devourCount: number;
  devourEssence: number;
  hundredCritProcs: number;
  copiedSkills: string[];
  reflectCharge: number;
  vengeanceStored: number;
  forgeUpgrades: number;
  farmHarvestBonus: number;
  secretShopSeed: number;
  secretShopBoughtIds: string[];
  beastMutations: number;
  gachaTickets: number;
  gachaSpins: number;
  undeadSouls: number;
  idlePoints: number;
  lastIdleTickAt: number;
  lifeSimCount: number;
  pendingLifeSim?: LifeSimResult | null;
  pendingGodChoice?: {
    prompt: string;
    options: GodChoiceOption[];
  } | null;
  totalGoldSpent: number;
  totalRebateEarned: number;
  grievancePoints: number;
  turretLevel: number;
  enhanceEssence: number;
  lastDiceRoll: number;
  diceBuffUntil: number;
  cookedRecipes: string[];
  swordIntent: number;
  activeFormation: 'heal' | 'thunder' | 'void';
  chatGroupFeed: ChatGroupEntry[];
  mutations: Array<{ id: string; name: string; effectKey: string; value: number }>;
  mutationCharge: number;
  pendingMutations?: MutationOption[] | null;
  systemVersion?: number;
  systemPoints?: number;
  missionProgress?: number;
  missionCompletedCount?: number;
  viewers?: number;
  debtBalance?: number;
  lastWorldYieldAt?: number;
  lastActiveAt?: number;
  isSleeping?: boolean;
  sleepStartedAt?: number;
  totalSleepSec?: number;
  cheatCooldownUntil?: number;
  cheatHundredCritCharges?: number;
  cheatNoHungerUntil?: number;
  cheatGuaranteedCraftCharges?: number;
  cheatExecuteCharges?: number;
  cheatGodShieldUntil?: number;
}

export type CheatArchetype =
  | 'sleep_level'
  | 'hundred_crit'
  | 'money_cheat'
  | 'signin_cheat'
  | 'devour_cheat'
  | 'craft_cheat'
  | 'time_sim_cheat'
  | 'execute_cheat'
  | 'survival_cheat';

export interface OfflineSleepReport {
  elapsedSec: number;
  wasSleepingMode: boolean;
  isSleepCheatSystem: boolean;
  cheatTitle: string;
  expGain: number;
  goldGain: number;
  idlePointsGain: number;
  statGains: Partial<Record<StatKey, number>>;
  levelsEstimated: number;
}

export interface DaySummaryReport {
  reason: 'sleep' | 'passout';
  prevLabel: string;
  nextLabel: string;
  seasonChanged: boolean;
  yearChanged: boolean;
  nextSeason: SeasonId;
  nextWeather: CharacterState['farm']['weather'];
  hpRestoredPct: number;
  staminaRestoredPct: number;
  rescueFeeGold: number;
  returnedToHub: boolean;
  cropsMatured: number;
  cropsAutoWatered: number;
  sleepCheatExp: number;
  sleepCheatGold: number;
}

export type SkillBehavior =
  | 'melee_arc'
  | 'projectile'
  | 'multi_shot'
  | 'aoe_cursor'
  | 'aoe_self'
  | 'dash_strike'
  | 'blink'
  | 'shield_reflect'
  | 'summon_minion'
  | 'turret'
  | 'formation'
  | 'buff_pets'
  | 'drain_beam'
  | 'trap'
  | 'produce_bomb'
  | 'orbit_blades'
  | 'chain_lightning'
  | 'black_hole'
  | 'meteor_rain'
  | 'boomerang'
  | 'time_freeze'
  | 'blood_nova';

export interface SkillDef {
  id: string;
  name: string;
  archetype: 'Kiếm/Vật Lý' | 'Nguyên Tố/Ma Pháp' | 'Ngự Thú/Triệu Hồi' | 'Cơ Quan/Độc/Trận' | 'Thân Pháp/Hộ Thể' | 'Cấm Thuật/Dị Năng';
  rarity: Rarity;
  behavior: SkillBehavior;
  mpCost: number;
  cooldown: number;
  powerScale: number;
  scalingStat: StatKey | 'hybrid';
  range: number;
  radius?: number;
  projectileCount?: number;
  color: string;
  statusEffect?: 'burn' | 'slow' | 'poison' | 'stun' | 'bleed';
  description: string;
}

export interface Affix {
  id: string;
  label: string;
  stat?: StatKey;
  flat?: number;
  derivedKey?:
    | 'hp'
    | 'mp'
    | 'critRate'
    | 'critMult'
    | 'lifesteal'
    | 'reflectPct'
    | 'dodgeRate'
    | 'moveSpeed'
    | 'petPowerMult'
    | 'captureBonus'
    | 'farmSpeedMult'
    | 'tradeSellMult'
    | 'intToPhysAtk'
    | 'defToPhysAtk'
    | 'petInheritsLuk';
  value: number;
}

export type ItemCategory =
  | 'equipment'
  | 'seed'
  | 'crop'
  | 'material'
  | 'consumable'
  | 'pill'
  | 'map'
  | 'capture_orb'
  | 'ticket'
  | 'dish'
  | 'chest'
  | 'fish'
  | 'bait'
  | 'lure'
  | 'pass'
  | 'artifact'
  | 'tool';

export interface ItemInstance {
  uid: string;
  templateId: string;
  name: string;
  category: ItemCategory;
  rarity: Rarity;
  rank?: RankTier;
  quantity: number;
  slot?: EquipSlot;
  weaponStyle?: WeaponStyle;
  levelReq?: number;
  enhanceLevel?: number;
  basePower?: number;
  affixes?: Affix[];
  icon: string;
  color: string;
  basePrice: number;
  weightKg?: number;
  description: string;
  effect?: {
    healHp?: number;
    healMp?: number;
    restoreHunger?: number;
    restoreThirst?: number;
    restoreStamina?: number;
    cureAilments?: boolean;
    immuneAilmentsSec?: number;
    reduceBleed?: number;
    cureInfection?: boolean;
    cureFracture?: boolean;
    reducePain?: number;
    mpRegenBonus?: number;
    expGrant?: number;
    unlockMapZone?: ZoneId | 'all';
    treasureMap?: boolean;
    qualityLabel?: string;
    capturePower?: number;
    seedId?: string;
    chestRank?: RankTier;
    buffAtk?: number;
    buffDef?: number;
    buffSpeed?: number;
    buffDuration?: number;
    permStat?: Partial<CharacterStats>;
    reviveHpPct?: number;
    nearDeathTriggerPct?: number;
    nearDeathHealPct?: number;
    invulnSec?: number;
  };
}

export interface PetInstance {
  uid: string;
  speciesId: string;
  name: string;
  originalName: string;
  rarity: Rarity;
  rank?: RankTier;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  loyalty: number;
  evolutionStage: number;
  personality: 'Hung Hãn' | 'Trung Thành' | 'Tham Ăn' | 'Linh Mẫn' | 'Hộ Chủ';
  specialSkill: string;
  color: string;
  active: boolean;
  hunger?: number;
  lastFedAt?: number;
}

export interface FarmPlot {
  index: number;
  unlocked: boolean;
  seedId: string | null;
  plantedAt: number;
  growDurationMs: number;
  watered: boolean;
  fertilized: boolean;
  mutated: boolean;
  ready: boolean;
}

export interface FarmState {
  weather: 'Linh Vũ' | 'Nắng Đẹp' | 'Sương Mù' | 'Linh Khí Bạo Phát';
  weatherChangedAt: number;
  plots: FarmPlot[];
}

export interface RecipeDef {
  id: string;
  name: string;
  station: 'forge' | 'alchemy' | 'cooking';
  rarity: Rarity;
  description: string;
  ingredients: Array<{ templateId: string; name: string; count: number }>;
  goldCost: number;
  outputTemplateId: string;
  outputSlot?: EquipSlot;
  outputCategory: ItemCategory;
}

export interface MonsterSpecies {
  id: string;
  name: string;
  zone: Exclude<ZoneId, 'hub' | 'pvp_arena' | 'dungeon'>;
  terrains?: TerrainKind[];
  realm?: RealmId;
  isBoss?: boolean;
  isElite?: boolean;
  color: string;
  radius: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  behavior: 'chaser' | 'ranged' | 'charger' | 'exploder' | 'boss';
  captureBaseRate: number;
  expReward: number;
  goldReward: [number, number];
  drops: Array<{ templateId: string; chance: number }>;
  petSkill: string;
  description: string;
}

export interface RiftModifier {
  id: string;
  name: string;
  desc: string;
  type: 'buff_enemy' | 'chaos' | 'treasure';
  enemyHpMult?: number;
  enemyAtkMult?: number;
  dropRateMult?: number;
  goldMult?: number;
  speedMult?: number;
}

export interface MarketListing {
  id: string;
  sellerId: string;
  sellerName: string;
  listingType: 'item' | 'pet';
  title: string;
  rarity: Rarity;
  payload: ItemInstance | PetInstance;
  price: number;
  status: 'active' | 'sold' | 'cancelled';
  buyerId: string | null;
  createdAt: number;
}

export interface MailboxEntry {
  id: string;
  recipientId: string;
  title: string;
  gold: number;
  item: ItemInstance | null;
  pet: PetInstance | null;
  claimed: boolean;
  createdAt: number;
}

export interface CharacterAvatar {
  cloakColor: string;
  trimColor: string;
  auraColor: string;
}

export interface ActiveBuff {
  id: string;
  name: string;
  atkBonus?: number;
  defBonus?: number;
  speedBonus?: number;
  critBonus?: number;
  mpRegenBonus?: number;
  ailmentImmuneUntil?: number;
  expiresAt: number;
}

export interface SkillProgress {
  skillId: string;
  rank: RankTier;
  mastery: number;
  maxMastery: number;
  uses: number;
}

export type FeatureUnlockId =
  | 'auto_pilot'
  | 'fishing'
  | 'farm'
  | 'pets'
  | 'craft'
  | 'rift'
  | 'pvp'
  | 'faction';

export interface CharacterProgressionState {
  unlockedFeatures: FeatureUnlockId[];
  claimedMilestoneIds: string[];
  discoveredFateIds: string[];
}

export interface FishingState {
  rodRank: RankTier;
  totalCatches: number;
  biggestFishName?: string;
  biggestFishKg?: number;
  caughtSpecies: string[];
  lureDurability?: Record<string, number>;
  dailyAutoDate?: string;
  dailyAutoCount?: number;
}

export interface CharacterState {
  id: string;
  name: string;
  avatar: CharacterAvatar;
  level: number;
  exp: number;
  expToNext: number;
  realmIndex: number;
  hp: number;
  mp: number;
  stamina: number;
  gold: number;
  baseStats: CharacterStats;
  allocatedStats: CharacterStats;
  permBonusStats: CharacterStats;
  coinRolls: CoinStatRoll[];
  unspentStatPoints: number;
  talents: string[];
  raceId?: RaceId;
  systemId: SystemId;
  systemState: SystemState;
  unlockedSkills: string[];
  skillMastery: Record<string, SkillProgress>;
  equippedSkills: [string, string, string, string]; // Q, E, R, F
  skillPoints?: number;
  skillTreeNodes?: string[];
  equipment: Partial<Record<EquipSlot, ItemInstance>>;
  inventory: ItemInstance[];
  pets: PetInstance[];
  farm: FarmState;
  buffs: ActiveBuff[];
  fishing?: FishingState;
  survival?: SurvivalState;
  profession?: ProfessionState;
  story?: CharacterStoryline;
  bio?: CharacterBio;
  unlockedProfessions?: ProfessionId[];
  activeTitleId?: string | null;
  unlockedTitleIds?: string[];
  tutorial?: TutorialQuestState;
  hiddenQuests?: HiddenQuestState;
  progression?: CharacterProgressionState;
  unlockedMaps?: string[];
  discoveredSettlements?: string[];
  activeTreasureMarker?: { zone: ZoneId; x: number; y: number; label: string } | null;
  currentZone: ZoneId;
  riftFloor: number;
  bestRiftFloor: number;
  dungeonClears: Partial<Record<RankTier, number>>;
  kills: number;
  bossKills: number;
  captures: number;
  pvpRating: number;
  pvpWins: number;
  pvpLosses: number;
  powerScore: number;
  isDead?: boolean;
  diedAt?: number;
  deathCause?: string;
  revivesUsed?: number;
  adventurer?: AdventurerState;
  guildId?: string | null;
  classId?: CombatClassId | null;
  /** Karma, promises and grudges from choices made on the road. */
  wildStory?: { karma: number; flags: string[]; recent: string[]; choices: number };
  homeCooldowns?: {
    nextTeaAt?: number;
    nextRestAt?: number;
    huntingCooldowns?: Record<string, number>;
  };
  version?: number;
  createdAt: number;
  updatedAt: number;
}

export type QuestFrequency = 'daily' | 'monthly' | 'one_time';

export type QuestObjectiveType =
  | 'kill_monsters'
  | 'kill_boss'
  | 'brew_alchemy'
  | 'craft_item'
  | 'catch_fish'
  | 'harvest_crop'
  | 'clear_dungeon'
  | 'visit_settlement';

export interface NpcQuestGiverDef {
  id: string;
  name: string;
  title: string;
  icon: string;
  color: string;
  zone: ZoneId;
  desc: string;
}

export interface GuildQuestDef {
  id: string;
  npcId: string;
  frequency: QuestFrequency;
  title: string;
  desc: string;
  rank: RankTier;
  minAdvRank: RankTier;
  objectiveType: QuestObjectiveType;
  target: number;
  targetZone?: ZoneId;
  rewardGold: number;
  rewardExp: number;
  rewardAdvPoints: number;
  rewardItemIds?: Array<{ id: string; qty: number }>;
}

export interface ActiveQuestEntry {
  questId: string;
  progress: number;
  completed: boolean;
  claimed: boolean;
  periodKey: string;
  acceptedAt: number;
}

export interface AdventurerState {
  registered: boolean;
  registeredAt: number;
  points: number;
  rank: RankTier;
  completedCount: number;
  dailyCompletedIds: string[];
  monthlyCompletedIds: string[];
  oneTimeCompletedIds: string[];
  lastDailyKey: string;
  lastMonthlyKey: string;
  activeQuests: ActiveQuestEntry[];
}

export interface WorldRelicEvent {
  id: string;
  dayKey: string;
  title: string;
  desc: string;
  zone: ZoneId;
  x: number;
  y: number;
  relicName: string;
  relicRank: RankTier;
  relicIcon: string;
  relicColor: string;
  itemTemplateId?: string;
  claimedByCharId?: string | null;
  claimedByName?: string | null;
  claimedAt?: number | null;
  createdAt: number;
}

export type GuildKind = 'guild' | 'sect' | 'merchant' | 'shadow';

export type GuildRoleKey =
  | 'leader'
  | 'vice_leader'
  | 'elder'
  | 'merchant_master'
  | 'city_lord'
  | 'elite'
  | 'member';

export interface GuildMemberInfo {
  charId: string;
  name: string;
  roleKey: GuildRoleKey;
  customTitle: string;
  contribution: number;
  joinedAt: number;
}

export interface PlayerGuildInfo {
  id: string;
  name: string;
  kind: GuildKind;
  motto: string;
  leaderCharId: string;
  leaderName: string;
  level: number;
  treasuryGold: number;
  homeZone: ZoneId;
  members: GuildMemberInfo[];
  createdAt: number;
}

export type CityBuildingKey = 'market' | 'guild_hall' | 'forge' | 'walls' | 'spirit_vein';

export interface PlayerCityInfo {
  id: string;
  name: string;
  zone: ZoneId;
  x: number;
  y: number;
  isAutonomous: boolean;
  ownerCharId: string | null;
  ownerName: string;
  guildId: string | null;
  guildName?: string | null;
  level: number;
  treasuryGold: number;
  taxRate: number;
  marketName: string;
  roles: Record<string, string>;
  buildings: Record<CityBuildingKey, number>;
  createdAt: number;
}

export interface CityMarketListing {
  id: string;
  cityId: string;
  sellerCharId: string | null;
  sellerName: string;
  isNpcStock: boolean;
  item: ItemInstance;
  price: number;
  createdAt: number;
}

export interface WorldTombstone {
  id: string;
  charId: string;
  charName: string;
  userId: string;
  level: number;
  advRank: RankTier;
  deathCause: string;
  zone: ZoneId;
  x: number;
  y: number;
  gold: number;
  lootItem?: ItemInstance | null;
  lootedByName?: string | null;
  respectsCount: number;
  createdAt: number;
}

export interface SharedWorldBoss {
  id: string;
  name: string;
  title: string;
  zone: ZoneId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  rank: RankTier;
  color: string;
  radius: number;
  active: boolean;
  defeatedBy?: string | null;
  topDamagers: Array<{ charId: string; name: string; damage: number }>;
  spawnedAt: number;
  defeatedAt?: number | null;
}

export interface PartyInfo {
  id: string;
  name: string;
  leaderCharId: string;
  leaderName: string;
  members: Array<{ charId: string; name: string; level: number; powerScore: number }>;
  createdAt: number;
}

export interface CaravanMissionState {
  active: boolean;
  tier: 'D' | 'B' | 'A' | 'S';
  fromName: string;
  targetName: string;
  targetZone: ZoneId;
  targetX: number;
  targetY: number;
  depositGold: number;
  rewardGold: number;
  rewardAdvPoints: number;
  cartHp: number;
  cartMaxHp: number;
  startedAt: number;
}

export interface CharacterSummary {
  id: string;
  name: string;
  gender?: CharacterGender;
  age?: number;
  backgroundTitle?: string;
  activeTitleName?: string;
  raceId?: RaceId;
  systemId: SystemId;
  originName?: string;
  title?: string;
  level: number;
  gold: number;
  powerScore: number;
  pvpRating: number;
  pvpWins: number;
  pvpLosses: number;
  isDead?: boolean;
  deathCause?: string;
  adventurerRank?: RankTier;
  updatedAt: number;
}

export interface OnlinePlayerPresence {
  charId: string;
  name: string;
  level: number;
  systemId: SystemId;
  powerScore: number;
  zone: ZoneId;
  x: number;
  y: number;
  cloakColor: string;
  inPvp: boolean;
  unlockedProfessions?: ProfessionId[];
  classId?: CombatClassId | null;
}

export type WorldServiceId =
  | 'craft'
  | 'market'
  | 'guild'
  | 'farm'
  | 'mentor'
  | 'pvp'
  | 'faction'
  | 'rift'
  | 'tamer_service'
  | 'angler_service';

export interface NearbyServiceSource {
  service: WorldServiceId;
  sourceKind: 'npc' | 'player';
  sourceName: string;
  professionId?: ProfessionId;
}

export interface NearbyInteractionState {
  services: Partial<Record<WorldServiceId, NearbyServiceSource>>;
  nearbyProfessions: ProfessionId[];
}

export interface PvpOpponentPreview {
  id: string;
  name: string;
  isShadow: boolean;
  isBot: boolean;
  level: number;
  systemId: SystemId;
  powerScore: number;
  pvpRating: number;
  talents: string[];
  state: CharacterState;
}

export type { DuelEvent, DuelFighter, DuelMove };

export type WsClientMsg =
  | { type: 'auth'; charId: string; token?: string | null }
  | { type: 'hub:move'; zone: ZoneId; x: number; y: number; professions?: ProfessionId[]; classId?: CombatClassId | null }
  | { type: 'chat:send'; text: string }
  | { type: 'pvp:queue' }
  | { type: 'pvp:cancel_queue' }
  | { type: 'pvp:invite'; targetCharId: string }
  | { type: 'pvp:accept'; fromCharId: string }
  | { type: 'pvp:decline'; fromCharId: string }
  | {
      type: 'pvp:state';
      roomId: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      aimAngle: number;
      hp: number;
      maxHp: number;
      mp: number;
    }
  | {
      type: 'pvp:skill_fx';
      roomId: string;
      skillId: string;
      x: number;
      y: number;
      angle: number;
      color: string;
    }
  | { type: 'pvp:hit'; roomId: string; damage: number; isCrit?: boolean }
  | { type: 'pvp:move'; roomId: string; round: number; move: DuelMove }
  | { type: 'pvp:forfeit'; roomId: string };

export type WsServerMsg =
  | { type: 'auth:ok'; charId: string }
  | { type: 'hub:players'; players: OnlinePlayerPresence[] }
  | { type: 'chat:msg'; id: string; sender: string; systemId: SystemId; text: string; ts: number }
  | { type: 'market:update' }
  | { type: 'mailbox:new'; recipientId: string; title: string }
  | { type: 'pvp:queued' }
  | { type: 'pvp:queue_cancelled' }
  | { type: 'pvp:invited'; fromCharId: string; fromName: string; powerScore: number }
  | { type: 'pvp:declined'; byName: string }
  | {
      type: 'pvp:duel';
      roomId: string;
      /** Which of the two fighters is you. */
      you: 0 | 1;
      round: number;
      endsInMs: number;
      fighters: [DuelFighter, DuelFighter];
      /** What happened in the round that just resolved. */
      events: DuelEvent[];
      youReady: boolean;
      foeReady: boolean;
    }
  | {
      type: 'pvp:start';
      roomId: string;
      side: 'left' | 'right';
      opponent: {
        charId: string;
        name: string;
        level: number;
        systemId: SystemId;
        maxHp: number;
        powerScore: number;
        cloakColor: string;
      };
    }
  | {
      type: 'pvp:opponent_state';
      x: number;
      y: number;
      vx: number;
      vy: number;
      aimAngle: number;
      hp: number;
      maxHp: number;
      mp: number;
    }
  | {
      type: 'pvp:opponent_fx';
      skillId: string;
      x: number;
      y: number;
      angle: number;
      color: string;
    }
  | { type: 'pvp:hp_sync'; yourHp: number; opponentHp: number; lastDmgToYou?: number; lastDmgToOpp?: number }
  | { type: 'pvp:end'; winnerId: string; loserId: string; ratingDelta: number; goldReward: number; reason: string }
  | { type: 'world:event_announce'; event: WorldRelicEvent; message: string }
  | { type: 'world:event_claimed'; eventId: string; winnerName: string; itemName: string; message: string }
  | { type: 'world:announcement'; title: string; message: string; tone?: 'event' | 'death' | 'city' }
  | { type: 'world:boss_state'; boss: SharedWorldBoss }
  | { type: 'world:boss_defeated'; bossName: string; killerName: string; message: string }
  | { type: 'expedition:update'; room: ExpeditionRoomSummary }
  | { type: 'expedition:invited'; invite: ExpeditionInvitePayload }
  | { type: 'error'; message: string };
