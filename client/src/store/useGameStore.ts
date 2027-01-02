import { create } from 'zustand';
import { rollFor } from '../../../shared/worldVariety';
import type {
  AuthUser,
  CaravanMissionState,
  CharacterState,
  CharacterStats,
  CombatClassId,
  DaySummaryReport,
  DerivedStats,
  EquipSlot,
  ExpeditionInvitePayload,
  ItemInstance,
  NearbyInteractionState,
  OfflineSleepReport,
  OnlinePlayerPresence,
  PetInstance,
  PlayerCityInfo,
  ProfessionId,
  PvpOpponentPreview,
  QuestObjectiveType,
  RaceId,
  RankTier,
  RealmId,
  RiftModifier,
  SharedWorldBoss,
  StatKey,
  StoryChapter,
  SystemDef,
  SystemId,
  WeaponStyle,
  WorldRelicEvent,
  WorldServiceId,
  WorldTombstone,
  ZoneId,
} from '../../../shared/types';
import {
  computeAdventurerRank,
  createInitialAdventurerState,
  getPeriodKeys,
  GUILD_QUEST_MAP,
} from '../../../shared/quests';
import {
  ALCHEMY_RECIPE_MAP,
  createInitialProfessionState,
  grantAlchemyExp,
  rollAlchemyQuality,
} from '../../../shared/alchemy';
import { WORLD_MAP_BY_ID, WORLD_MAP_ITEMS } from '../../../shared/realms';
import { checkZoneAccess, PASS_ITEMS, RACES } from '../../../shared/races';
import { CLASS_CHANGE_FEE, COMBAT_CLASS_MAP } from '../../../shared/classes';
import { checkProfessionRequirement, PROFESSION_MAP } from '../../../shared/professions';
import { TITLE_MAP } from '../../../shared/titles';
import {
  createInitialHiddenQuestState,
  createInitialTutorialState,
  getNextTutorialQuest,
  HIDDEN_QUEST_MAP,
  isTutorialFinished,
  TUTORIAL_QUEST_MAP,
  TUTORIAL_QUESTS,
} from '../../../shared/progression';
import { SKILL_TREE_NODE_MAP, SKILL_TREE_NODES } from '../../../shared/skillTree';
import { advanceStoryProgress } from '../../../shared/story';
import {
  DEFAULT_LAND_FISHING_LOCATION,
  evaluateFishingLocation,
  FISHING_SPOTS,
  getDailyAutoFishStatus,
  getFishingLocationForZone,
  getNextFishingRod,
  getRodForRank,
  getSystemOfficialPrice,
  LURE_MAP,
  rollFishingCatch,
  validateFishingCast,
  type WaterProximityInfo,
} from '../../../shared/fishing';
import { applyFeedPet, drainPetHunger, getItemPetFoodStats } from '../../../shared/pets';
import { evaluatePlantingSuitability, SOIL_META } from '../../../shared/farming';

const OPEN_WORLD_SERVICES: NearbyInteractionState = {
  services: {
    craft: { service: 'craft', sourceKind: 'npc', sourceName: 'Lò rèn & Đan đỉnh' },
    market: { service: 'market', sourceKind: 'npc', sourceName: 'Thương hội' },
    guild: { service: 'guild', sourceKind: 'npc', sourceName: 'Công hội' },
    farm: { service: 'farm', sourceKind: 'npc', sourceName: 'Linh điền' },
    mentor: { service: 'mentor', sourceKind: 'npc', sourceName: 'Sư phụ võ đạo' },
    pvp: { service: 'pvp', sourceKind: 'npc', sourceName: 'Đài luận võ' },
    faction: { service: 'faction', sourceKind: 'npc', sourceName: 'Bang hội & Thành trì' },
    rift: { service: 'rift', sourceKind: 'npc', sourceName: 'Cổng truyền tống' },
    tamer_service: { service: 'tamer_service', sourceKind: 'npc', sourceName: 'Ngự thú sư' },
    angler_service: { service: 'angler_service', sourceKind: 'npc', sourceName: 'Bến câu cá' },
  },
  nearbyProfessions: [],
};

const OPEN_FISHING_LOCATION: WaterProximityInfo = {
  canFish: true,
  waterKind: 'ocean',
  allowedSpotIds: FISHING_SPOTS.map((s) => s.id),
  locationLabel: 'Hồ & Biển Vạn Giới',
};
import {
  getJourneyChestRank,
  getPotionRestore,
  getRealmName,
  getStandardKillExp,
  getTribulationInsight,
  isAwaitingTribulation,
  JOURNEY_STAGE_STAT_POINTS,
  JOURNEY_STAGES,
  scaleActivityExp,
  TRIBULATION_BONUS_STAT_POINTS,
  TRIBULATION_FAIL_EXP_LOSS,
} from '../../../shared/leveling';
import { applyExpGain, computeDerivedStats, createEmptyStats, getExpToNextForLevel, MAX_LEVEL, RARITY_ORDER, rollAllStatsWithCoins, rollStatWithCoins, STAT_KEYS, STAT_META } from '../../../shared/stats';
import { computeOfflineSleepReward, getSystemCheatConfig, getIdleGoldScale } from '../../../shared/systemCheats';
import {
  advanceCalendarDay,
  ensureCalendarSurvival,
  formatCalendarDate,
  rollWeatherForSeason,
  SEASON_META,
  STARDEW_DAY_START_MIN,
  STARDEW_SUNSET_START_MIN,
} from '../../../shared/timeSystem';
import {
  generateChatGroupEntry,
  generateGodChoice,
  rollHundredCritMultiplier,
  rollMutationChoices,
  runLifeSimulation,
  SYSTEM_MAP,
} from '../../../shared/systems';
import { getSkillLearnRequirement, SKILL_MAP, SKILLS } from '../../../shared/skills';
import { createStaticItem, generateRandomEquipment, LIFE_ARTIFACT_IDS, openBlindBox, openTreasureChest, RECIPES, rollRarity, SEED_MAP } from '../../../shared/items';
import { getMilestoneStatus, PROGRESSION_MILESTONE_MAP } from '../../../shared/milestones';
import { canAccessModal } from '../../../shared/capabilities';
import {
  ECONOMY_CONFIG,
  FERTILIZER_FEE,
  getBlackMarketSellUnitPrice,
  getDungeonEntryFee,
  getFarmPlotUnlockFee,
  getNpcBuyPrice,
  getStrictCraftFee,
  getSystemSellAfterTax,
  getTeleportFee,
  scaleStrictGoldReward,
} from '../../../shared/economyConfig';
import { canAccessWorldService, PROXIMITY_GATED_MODALS } from '../../../shared/worldInteraction';
import { evolvePet } from '../../../shared/monsters';
import { getNextRank, RANK_META, rollRankTier, toRankTier } from '../../../shared/ranks';
import { DUNGEON_MAP } from '../../../shared/dungeons';
import { rollRiftModifiers, OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import { api, setStoredAuthToken, type BlackMarketOffer, type BlackMarketResponse, type NpcMarketResponse } from '../api/http';
import { wsClient } from '../api/wsClient';
import { sfx } from '../audio/sfx';

export type ModalId =
  | 'house'
  | 'city'
  | 'expedition'
  | null
  | 'progress'
  | 'system'
  | 'inventory'
  | 'pets'
  | 'farm'
  | 'fishing'
  | 'craft'
  | 'market'
  | 'pvp'
  | 'rift'
  | 'guild'
  | 'faction'
  | 'leaderboard'
  | 'admin';

export interface ToastMsg {
  id: string;
  title: string;
  body: string;
  tone: 'system' | 'loot' | 'warn' | 'pvp';
}

export interface ChatMessage {
  id: string;
  sender: string;
  systemId: string;
  text: string;
  ts: number;
}

export interface LivePvpSession {
  mode: 'live' | 'shadow';
  roomId?: string;
  side?: 'left' | 'right';
  opponentName: string;
  opponentSystemId: string;
  opponentLevel: number;
  opponentMaxHp: number;
  opponentHp: number;
  opponentPowerScore: number;
  opponentCloakColor: string;
  opponentRating: number;
  shadowState?: CharacterState;
  remoteX?: number;
  remoteY?: number;
  remoteAim?: number;
}

export interface ActiveDungeonState {
  runId: number;
  rank: RankTier;
  name: string;
  wave: number;
  totalWaves: number;
  cleared: boolean;
  chestClaimed: boolean;
  modifierName: string;
  enemyHpMult: number;
  enemyAtkMult: number;
  goldMult: number;
}

export interface ChestRevealState {
  chestName: string;
  rank: RankTier;
  gold: number;
  items: ItemInstance[];
  skillName?: string;
  permStatText?: string;
}

interface GameStoreState {
  authUser: AuthUser | null;
  authChecked: boolean;
  character: CharacterState | null;
  derived: DerivedStats | null;
  activeModal: ModalId;
  toasts: ToastMsg[];
  onlinePlayers: OnlinePlayerPresence[];
  worldChat: ChatMessage[];
  npcMarket: NpcMarketResponse | null;
  blackMarket: BlackMarketResponse | null;
  unclaimedMailCount: number;
  pvpQueued: boolean;
  incomingInvite: { fromCharId: string; fromName: string; powerScore: number } | null;
  activePvp: LivePvpSession | null;
  pvpResultBanner: { won: boolean; text: string } | null;
  riftModifiers: RiftModifier[];
  worldSeed: number;
  zoneVisit: number;
  activeDungeon: ActiveDungeonState | null;
  chestReveal: ChestRevealState | null;
  autosavePaused: boolean;
  muted: boolean;
  shiftHeld: boolean;
  detailsPinned: boolean;
  adminGodMode: boolean;
  adminBypassGates: boolean;
  pendingTeleportCoords: { x: number; y: number } | null;
  worldEvent: WorldRelicEvent | null;
  globalBanner: { title: string; message: string; tone: 'event' | 'death' | 'city'; expiresAt: number } | null;
  worldBoss: SharedWorldBoss | null;
  worldCities: PlayerCityInfo[];
  worldTombstones: WorldTombstone[];
  caravan: CaravanMissionState | null;
  relicCarrierUntil: number;
  legacyBonusPct: number;
  coopPartner: { id: string; name: string; zone: ZoneId } | null;
  incomingExpeditionInvite: ExpeditionInvitePayload | null;
  pendingJoinExpeditionId: string | null;
  fishingLocation: WaterProximityInfo;
  showHotkeysModal: boolean;
  inventoryDefaultTab: 'char_bag' | 'skills' | 'skill_tree' | 'titles_professions';
  offlineSleepReport: OfflineSleepReport | null;
  daySummaryReport: DaySummaryReport | null;
  nearbyInteraction: NearbyInteractionState;
  currencyLedger: Array<{
    id: string;
    ts: number;
    delta: number;
    reason: string;
    balanceAfter: number;
  }>;

  setAuthUser: (user: AuthUser | null) => void;
  setAuthChecked: (checked: boolean) => void;
  logoutAccount: () => Promise<void>;
  setCharacter: (char: CharacterState, mailCount?: number) => void;
  logoutCharacter: () => void;
  setActiveModal: (modal: ModalId) => void;
  pushToast: (title: string, body: string, tone?: ToastMsg['tone']) => void;
  dismissToast: (id: string) => void;
  toggleMute: () => void;
  setShiftHeld: (held: boolean) => void;
  toggleDetailsPinned: () => void;
  setDetailsPinned: (pinned: boolean) => void;

  // Mutators
  updateCharacter: (updater: (c: CharacterState) => CharacterState) => void;
  grantGold: (baseAmount: number, reason?: string) => number;
  spendGold: (amount: number, reason?: string) => boolean;
  addItemToInventory: (item: ItemInstance) => void;
  removeItemFromInventory: (uid: string, qty?: number) => boolean;
  countTemplateInInventory: (templateId: string) => number;
  consumeTemplateFromInventory: (templateId: string, count: number) => boolean;

  // Character Stat Points & Skill Mastery/Evolution
  allocateStat: (stat: StatKey, amount: number) => void;
  completeTribulation: () => void;
  failTribulation: () => void;
  claimJourneyStage: (stageId: number) => void;
  resetAllocatedStats: () => void;
  gainSkillMastery: (skillId: string, amount: number) => void;
  learnSkillFromMentor: (skillId: string, costGold: number) => void;
  trainSkillWithStone: (skillId: string) => void;
  evolveSkill: (skillId: string) => void;
  setNearbyInteraction: (state: NearbyInteractionState) => void;
  openMentorModal: (tab?: 'skills' | 'skill_tree' | 'titles_professions') => void;
  openChest: (uid: string, openAll?: boolean) => void;
  clearChestReveal: () => void;
  sellJunkItems: () => void;

  equipItem: (uid: string) => void;
  unequipSlot: (slot: EquipSlot) => void;
  useItem: (uid: string) => void;
  equipSkillToSlot: (skillId: string, slotIdx: 0 | 1 | 2 | 3) => void;
  unlockSkill: (skillId: string) => void;

  // Map / Zone / Dungeon
  travelToZone: (zone: ZoneId, floor?: number, opts?: { fromPortal?: boolean; free?: boolean }) => void;
  rerollOpenWorldSpawn: () => void;
  enterDungeon: (rank: RankTier) => void;
  advanceDungeonWave: () => void;
  claimDungeonBossChest: () => void;

  // Pets
  togglePetActive: (uid: string) => void;
  feedPet: (uid: string, foodItemUid?: string) => void;
  drainActivePetsHunger: (turns?: number) => void;
  evolvePetByUid: (uid: string) => void;
  renamePet: (uid: string, name: string) => void;

  // Farm
  tickFarmPlots: () => void;
  plantSeed: (plotIndex: number, seedId: string) => void;
  plantAllEmptyPlots: (seedId: string) => void;
  waterPlot: (plotIndex: number) => void;
  waterAllPlots: () => void;
  fertilizePlot: (plotIndex: number) => void;
  harvestPlot: (plotIndex: number) => void;
  harvestAllPlots: () => void;
  unlockFarmPlot: (plotIndex: number) => void;

  // Craft & Custom Weapon Forge & Alchemy
  craftRecipe: (recipeId: string, catalystUid?: string) => void;
  brewAlchemyRecipe: (recipeId: string) => {
    itemName: string;
    qty: number;
    qualityLabel: string;
    qualityColor: string;
    alchemyLevel: number;
    leveledUp: boolean;
  } | null;
  forgeCustomWeapon: (style: WeaponStyle, tier: 'standard' | 'masterwork', catalystUid?: string) => ItemInstance | null;
  enhanceEquipment: (uid: string) => void;
  fuseEquipment: (uid1: string, uid2: string) => void;

  // World Maps & Storyline
  buyWorldMap: (mapItemId: string) => void;
  progressStory: (type: StoryChapter['objectiveType'], amount?: number, realm?: RealmId) => void;
  claimStoryChoice: (chapterIndex: number, choiceId: string) => void;

  // Fishing
  completeFishingCatch: (params: {
    spotId: string;
    mode: 'bait' | 'lure';
    baitId: string | null;
    lureId: string | null;
    manualBonus: boolean;
  }) => {
    fishItem: ItemInstance;
    fishName: string;
    rank: RankTier;
    weightKg: number;
    officialPrice: number;
    bonusText?: string;
    lureRemaining?: number;
  } | null;
  consumeFishingFailResources: (mode: 'bait' | 'lure', baitId: string | null, lureId: string | null) => void;
  upgradeFishingRod: () => void;
  setFishingLocation: (info: WaterProximityInfo) => void;

  // System Fixed-Price Sale & Black Market
  sellToSystemFixed: (uid: string, qty?: number) => void;
  sellAllByCategoryToSystem: (category: 'fish' | 'crop') => void;
  sellToBlackMarket: (
    uid: string,
    qty: number,
    mult: number,
    riskChance: number
  ) => {
    caught: boolean;
    goldEarned: number;
    roll: number;
    needed: number;
    fine: number;
    itemName: string;
  } | null;
  buyBlackMarketOffer: (offer: BlackMarketOffer) => void;

  // System Actions (43 Systems, Missions & Version Upgrade)
  progressSystemMission: (type: SystemDef['missionType'], amount?: number) => void;
  claimSystemMission: () => void;
  upgradeSystemVersion: () => void;
  borrowHellDebt: () => void;
  repayHellDebt: () => void;
  claimLivestreamDonate: () => void;
  claimWorldCreatorYield: () => void;
  useStudyInsight: () => void;
  scavengeScrap: () => void;
  performSignIn: () => void;
  devourItem: (uid: string) => void;
  devourMonsterSouls: () => void;
  spinSystemGacha: (times: 1 | 10) => void;
  breakthroughIdle: () => void;
  triggerLifeSim: () => void;
  claimLifeSimReward: (rewardId: string) => void;
  chooseGodOption: (optionId: string) => void;
  triggerNewGodChoice: () => void;
  rollFateDice: () => void;
  rerollStatCoinSystem: (stat: StatKey) => void;
  raiseUndeadFromSouls: () => void;
  claimChatGroupEnvelope: (entryId: string) => void;
  refreshChatGroup: () => void;
  pickMutationOption: (mutId: string) => void;
  setActiveFormation: (mode: 'heal' | 'thunder' | 'void') => void;
  buySecretShopItem: (idx: number) => void;
  buyVillainSkill: (skillId: string, cost: number) => void;
  upgradeTurretSystem: () => void;

  // Online / Market / PvP
  setNpcMarket: (m: NpcMarketResponse) => void;
  setBlackMarket: (bm: BlackMarketResponse) => void;
  setOnlinePlayers: (p: OnlinePlayerPresence[]) => void;
  addChatMessage: (m: ChatMessage) => void;
  setUnclaimedMailCount: (n: number) => void;
  setPvpQueued: (q: boolean) => void;
  setIncomingInvite: (inv: { fromCharId: string; fromName: string; powerScore: number } | null) => void;
  startShadowPvp: (opp: PvpOpponentPreview) => void;
  startLivePvp: (session: LivePvpSession) => void;
  updateActivePvpRemote: (patch: Partial<LivePvpSession>) => void;
  endPvpSession: (won: boolean, text: string, newGold?: number, newRating?: number) => void;
  clearPvpResultBanner: () => void;
  setAutosavePaused: (p: boolean) => void;
  saveNow: () => Promise<void>;
  claimOfflineSleepReward: () => void;
  dismissOfflineSleepReport: () => void;
  advanceToNextDay: (reason: 'sleep' | 'passout' | 'afk_sleep', isOutdoors?: boolean) => void;
  sleepUntilNextMorning: (inSafeZone: boolean) => void;
  dismissDaySummaryReport: () => void;
  toggleSleepMode: (force?: boolean) => void;
  triggerSystemCheatAction: () => void;

  // Skill Tree
  unlockSkillTreeNode: (nodeId: string) => void;
  resetSkillTree: () => void;

  // Admin Console (role === 'admin')
  toggleAdminGodMode: () => void;
  toggleAdminBypassGates: () => void;
  clearPendingTeleport: () => void;
  adminSetStats: (patch: {
    level?: number;
    gold?: number;
    skillPoints?: number;
    unspentStatPoints?: number;
    baseStats?: Partial<CharacterStats>;
    raceId?: RaceId;
    systemId?: SystemId;
  }) => void;
  adminUnlockAllSkillsAndTree: () => void;
  adminUnlockAllMaps: () => void;
  adminGiveAllPasses: () => void;
  adminSpawnItem: (templateId: string, qty: number) => void;
  adminSpawnMythicGear: () => void;
  adminTeleport: (zone: ZoneId, x?: number, y?: number) => void;
  adminFullRestore: () => void;

  // World Events, Adventurer Guild & 1-Life Permadeath
  setWorldEvent: (evt: WorldRelicEvent | null) => void;
  showGlobalBanner: (title: string, message: string, tone?: 'event' | 'death' | 'city') => void;
  clearGlobalBanner: () => void;
  registerAdventurerGuild: () => void;
  acceptGuildQuest: (questId: string) => void;
  progressGuildQuests: (type: QuestObjectiveType, amount?: number, zone?: ZoneId) => void;
  claimGuildQuest: (questId: string) => void;
  adminAddAdvPoints: (pts: number) => void;
  adminGiveLifeArtifacts: () => void;
  tryNearDeathOrRevive: (kind: 'ward' | 'revive') => {
    triggered: boolean;
    itemName: string;
    healHp: number;
    invulnSec: number;
  };
  markCharacterDead: (cause: string, x?: number, y?: number) => void;
  adminReviveCurrentCharacter: () => Promise<void>;

  // World Boss, Cities on Map, Tombstones, Caravan, Relic Bounty & Shortcuts
  setWorldBoss: (boss: SharedWorldBoss | null) => void;
  setWorldCities: (cities: PlayerCityInfo[]) => void;
  setWorldTombstones: (tombs: WorldTombstone[]) => void;
  setLegacyBonusPct: (pct: number) => void;
  toggleHotkeysModal: () => void;
  openSkillTreeShortcut: () => void;
  recallToHub: () => void;
  startCaravanMission: (
    tier: CaravanMissionState['tier'],
    targetZone: ZoneId,
    targetName: string,
    targetX: number,
    targetY: number
  ) => void;
  damageCaravanCart: (dmg: number) => void;
  completeCaravanMission: () => void;
  setRelicCarrier: (durationMs: number) => void;
  completeRelicSafeReturn: () => void;
  openProfessionsTab: () => void;
  unlockProfession: (profId: ProfessionId) => void;
  equipTitle: (titleId: string | null) => void;
  completeTutorialStep: (stepId: string) => void;
  claimTutorialReward: (stepId: string) => void;
  dismissTutorialBanner: () => void;
  grantTutorialSupplies: () => void;
  triggerHiddenQuest: (hqId: string) => void;
  claimHiddenQuestReward: (hqId: string) => void;
  claimProgressionMilestone: (milestoneId: string) => boolean;
  triggerSerendipityFate: (milestoneId: string) => boolean;
  treatPlayerInjuries: () => void;
  applyCombatWounds: (wounds: { bleedDelta: number; infectionDelta: number; painDelta: number; fracture: boolean }) => void;
  runAutoFarmStep: () => string | null;
  runAutoCraftStep: () => string | null;
  runAutoTradeStep: () => string | null;
  setCoopPartner: (partner: { id: string; name: string; zone: ZoneId } | null) => void;
  setIncomingExpeditionInvite: (invite: ExpeditionInvitePayload | null) => void;
  setPendingJoinExpeditionId: (roomId: string | null) => void;
  selectCombatClass: (classId: CombatClassId) => void;
  applyExpeditionReward: (reward: {
    gold: number;
    exp: number;
    chestRank: RankTier;
    bonusItems: Array<{ templateId: string; count: number; name: string }>;
    expeditionName: string;
    synergyBonusText: string;
  }) => void;
  restAtCitadelInn: (fee: number) => boolean;
}

let saveTimer: number | null = null;

function scheduleSave(get: () => GameStoreState) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    get().saveNow();
  }, 1500);
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  authUser: null,
  authChecked: false,
  character: null,
  derived: null,
  activeModal: null,
  toasts: [],
  onlinePlayers: [],
  worldChat: [],
  npcMarket: null,
  blackMarket: null,
  unclaimedMailCount: 0,
  pvpQueued: false,
  incomingInvite: null,
  activePvp: null,
  pvpResultBanner: null,
  riftModifiers: rollRiftModifiers(1),
  worldSeed: 1,
  zoneVisit: 0,
  activeDungeon: null,
  chestReveal: null,
  autosavePaused: false,
  muted: false,
  shiftHeld: false,
  detailsPinned: false,
  adminGodMode: false,
  adminBypassGates: false,
  pendingTeleportCoords: null,
  worldEvent: null,
  globalBanner: null,
  worldBoss: null,
  worldCities: [],
  worldTombstones: [],
  caravan: null,
  relicCarrierUntil: 0,
  legacyBonusPct: 0,
  coopPartner: null,
  incomingExpeditionInvite: null,
  pendingJoinExpeditionId: null,
  fishingLocation: OPEN_FISHING_LOCATION,
  currencyLedger: [],
  showHotkeysModal: false,
  inventoryDefaultTab: 'char_bag',
  offlineSleepReport: null,
  daySummaryReport: null,
  nearbyInteraction: OPEN_WORLD_SERVICES,

  setAuthUser: (user) => set({ authUser: user }),
  setAuthChecked: (checked) => set({ authChecked: checked }),
  logoutAccount: async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredAuthToken(null);
    get().logoutCharacter();
    set({ authUser: null });
  },

  setCharacter: (char, mailCount = 0) => {
    let worldSeed = Math.floor(rollFor('atlas',char.id)()*2147483646)+1;
    try {
      const saved=Number(localStorage.getItem('atlas:'+char.id));
      if(Number.isSafeInteger(saved) && saved>0 && saved<=2147483647) worldSeed=saved;
    } catch { /* Use the character's default world without storage. */ }
    if(get().character?.id===char.id) worldSeed=get().worldSeed;
    const normalizedChar: CharacterState = {
      ...char,
      survival: ensureCalendarSurvival(char.survival),
    };
    const derived = computeDerivedStats(normalizedChar);
    const sleepReport = computeOfflineSleepReward(normalizedChar, Date.now());
    set({
      character: normalizedChar,
      worldSeed,
      derived,
      unclaimedMailCount: mailCount,
      activeModal: null,
      activePvp: null,
      offlineSleepReport: sleepReport,
      daySummaryReport: null,
      fishingLocation: getFishingLocationForZone(normalizedChar.currentZone),
    });
    wsClient.connect(normalizedChar.id);
    api.getNpcMarket().then((m) => set({ npcMarket: m })).catch(() => {});
    api.getBlackMarket().then((bm) => set({ blackMarket: bm })).catch(() => {});
  },

  logoutCharacter: () => {
    get().saveNow();
    wsClient.disconnect();
    set({
      character: null,
      derived: null,
      activeModal: null,
      activePvp: null,
      pvpQueued: false,
      incomingInvite: null,
      daySummaryReport: null,
    });
  },

  setNearbyInteraction: (nearbyInteraction) => set({ nearbyInteraction }),

  openMentorModal: (tab = 'skills') =>
    set({
      inventoryDefaultTab: tab,
      activeModal: 'inventory',
    }),

  setActiveModal: (modal) => {
    set((s) => ({
      activeModal: modal,
      inventoryDefaultTab: modal === 'inventory' ? 'char_bag' : s.inventoryDefaultTab,
    }));
  },

  pushToast: (title, body, tone = 'system') => {
    const existing = get().toasts;
    if (existing.some((t) => t.title === title && t.body === body)) {
      return;
    }
    const id = `tst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({
      toasts: [...s.toasts.slice(-4), { id, title, body, tone }],
    }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 4600);
  },

  dismissToast: (id) =>
    set((s) => ({
      toasts: s.toasts.filter((t) => t.id !== id),
    })),

  toggleMute: () =>
    set((s) => {
      const next = !s.muted;
      sfx.muted = next;
      return { muted: next };
    }),

  setShiftHeld: (held) => set({ shiftHeld: held }),
  toggleDetailsPinned: () => set((s) => ({ detailsPinned: !s.detailsPinned })),
  setDetailsPinned: (pinned) => set({ detailsPinned: pinned }),

  updateCharacter: (updater) => {
    const cur = get().character;
    if (!cur) return;
    const next = updater({ ...cur });
    const derived = computeDerivedStats(next);
    next.powerScore = derived.powerScore;
    next.hp = Math.min(next.hp, derived.maxHp);
    next.mp = Math.min(next.mp, derived.maxMp);
    next.stamina = Math.min(next.stamina, derived.maxStamina);
    set({ character: next, derived });
    scheduleSave(get);
  },

  grantGold: (baseAmount, reason) => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || baseAmount <= 0) return 0;
    const mult = rollHundredCritMultiplier(cur.systemId);
    const goldGainMult = derived?.goldGainMult ?? 1;
    const total = Math.max(1, Math.round(baseAmount * goldGainMult * mult));
    get().updateCharacter((c) => {
      const next = { ...c, gold: c.gold + total };
      if (mult > 1) {
        next.systemState = {
          ...c.systemState,
          hundredCritProcs: (c.systemState.hundredCritProcs ?? 0) + 1,
        };
      }
      return next;
    });
    const balanceAfter = get().character?.gold ?? cur.gold + total;
    set((s) => ({
      currencyLedger: [
        {
          id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          ts: Date.now(),
          delta: total,
          reason: reason ?? 'Thu nhập Linh Thạch',
          balanceAfter,
        },
        ...s.currencyLedger,
      ].slice(0, 25),
    }));
    if (mult > 1) {
      sfx.playSystemDing();
      get().pushToast(
        `Đinh! Bách Bội Bạo Kích x${mult}!`,
        `${reason ? `${reason}: ` : ''}+${total.toLocaleString()} Linh Thạch`,
        'system'
      );
    }
    if ((get().character?.gold ?? 0) >= 3000) {
      get().triggerHiddenQuest('hq_wealthy_tycoon');
    }
    return total;
  },

  spendGold: (amount, reason) => {
    const cur = get().character;
    if (!cur || cur.gold < amount) {
      get().pushToast('Không đủ Linh Thạch', `Cần ${amount} Linh Thạch${reason ? ` cho ${reason}` : ''}.`, 'warn');
      return false;
    }

    let rebate = 0;
    if (cur.systemId === 'tycoon' && amount > 0) {
      const ratio =
        ECONOMY_CONFIG.TYCOON_CASHBACK_MIN +
        Math.random() * (ECONOMY_CONFIG.TYCOON_CASHBACK_MAX - ECONOMY_CONFIG.TYCOON_CASHBACK_MIN);
      rebate = Math.round(amount * ratio);
    }

    get().updateCharacter((c) => ({
      ...c,
      gold: c.gold - amount + rebate,
      systemState: {
        ...c.systemState,
        totalGoldSpent: (c.systemState.totalGoldSpent ?? 0) + amount,
        totalRebateEarned: (c.systemState.totalRebateEarned ?? 0) + rebate,
      },
    }));
    const balanceAfterSpend = get().character?.gold ?? Math.max(0, cur.gold - amount + rebate);
    set((s) => ({
      currencyLedger: [
        {
          id: `led_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          ts: Date.now(),
          delta: -(amount - rebate),
          reason: reason ?? 'Chi tiêu Linh Thạch',
          balanceAfter: balanceAfterSpend,
        },
        ...s.currencyLedger,
      ].slice(0, 25),
    }));
    get().progressSystemMission('gold_spent', amount);

    if (rebate > 0) {
      sfx.playSystemDing();
      get().pushToast(
        'Đinh! Thần Hào Phản Lợi!',
        `Tiêu ${amount} Linh Thạch, Hệ Thống hoàn trả lại +${rebate} Linh Thạch!`,
        'system'
      );
    }
    return true;
  },

  addItemToInventory: (item) => {
    get().updateCharacter((c) => {
      const inv = [...c.inventory];
      if (item.category !== 'equipment') {
        const idx = inv.findIndex((i) => i.templateId === item.templateId);
        if (idx >= 0) {
          inv[idx] = { ...inv[idx], quantity: inv[idx].quantity + item.quantity };
          return { ...c, inventory: inv };
        }
      }
      inv.unshift(item);
      return { ...c, inventory: inv };
    });
  },

  removeItemFromInventory: (uid, qty = 1) => {
    const cur = get().character;
    if (!cur) return false;
    const idx = cur.inventory.findIndex((i) => i.uid === uid);
    if (idx < 0 || cur.inventory[idx].quantity < qty) return false;
    get().updateCharacter((c) => {
      const inv = [...c.inventory];
      if (inv[idx].quantity <= qty) {
        inv.splice(idx, 1);
      } else {
        inv[idx] = { ...inv[idx], quantity: inv[idx].quantity - qty };
      }
      return { ...c, inventory: inv };
    });
    return true;
  },

  countTemplateInInventory: (templateId) => {
    const cur = get().character;
    if (!cur) return 0;
    return cur.inventory
      .filter((i) => i.templateId === templateId)
      .reduce((s, i) => s + i.quantity, 0);
  },

  consumeTemplateFromInventory: (templateId, count) => {
    if (get().countTemplateInInventory(templateId) < count) return false;
    let remaining = count;
    get().updateCharacter((c) => {
      const inv: ItemInstance[] = [];
      for (const item of c.inventory) {
        if (item.templateId === templateId && remaining > 0) {
          if (item.quantity <= remaining) {
            remaining -= item.quantity;
            continue;
          } else {
            inv.push({ ...item, quantity: item.quantity - remaining });
            remaining = 0;
            continue;
          }
        }
        inv.push(item);
      }
      return { ...c, inventory: inv };
    });
    return true;
  },

  equipItem: (uid) => {
    const cur = get().character;
    if (!cur) return;
    const item = cur.inventory.find((i) => i.uid === uid);
    if (!item || !item.slot) return;
    const slot = item.slot;
    sfx.playForge();
    get().updateCharacter((c) => {
      const prevEquipped = c.equipment[slot];
      const nextInv = c.inventory.filter((i) => i.uid !== uid);
      if (prevEquipped) nextInv.unshift(prevEquipped);
      return {
        ...c,
        equipment: { ...c.equipment, [slot]: item },
        inventory: nextInv,
      };
    });
  },

  unequipSlot: (slot) => {
    const cur = get().character;
    if (!cur || !cur.equipment[slot]) return;
    get().updateCharacter((c) => {
      const eq = { ...c.equipment };
      const removed = eq[slot];
      delete eq[slot];
      return {
        ...c,
        equipment: eq,
        inventory: removed ? [removed, ...c.inventory] : c.inventory,
      };
    });
  },

  useItem: (uid) => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || !derived) return;
    const item = cur.inventory.find((i) => i.uid === uid);
    if (!item) return;

    if (item.category === 'equipment') {
      get().equipItem(uid);
      return;
    }

    if (item.category === 'chest') {
      get().openChest(uid, false);
      return;
    }

    if (item.category === 'ticket') {
      get().removeItemFromInventory(uid, 1);
      get().updateCharacter((c) => ({
        ...c,
        systemState: { ...c.systemState, gachaTickets: (c.systemState.gachaTickets ?? 0) + 1 },
      }));
      sfx.playSystemDing();
      get().pushToast('Đã nạp Vé Quay', '+1 Vé Quay Vạn Giới vào Hệ Thống.', 'loot');
      return;
    }

    if (item.category === 'map') {
      const eff = item.effect;
      if (eff?.treasureMap) {
        const z = cur.currentZone;
        const zoneDef = ZONES[z];
        const tx = Math.round(350 + Math.random() * (Math.max(900, zoneDef.width) - 700));
        const ty = Math.round(320 + Math.random() * (Math.max(800, zoneDef.height) - 640));
        get().removeItemFromInventory(uid, 1);
        get().updateCharacter((c) => ({
          ...c,
          activeTreasureMarker: { zone: z, x: tx, y: ty, label: 'Kho Báu Cổ Đại' },
        }));
        sfx.playSystemDing();
        get().pushToast('🧭 Đã Giải Mã Tàng Bảo Đồ!', `Mở bản đồ [B] hoặc xem minimap để tìm dấu ❌ Kho Báu tại ${zoneDef.name}!`, 'system');
        return;
      }
      if (eff?.unlockMapZone) {
        get().removeItemFromInventory(uid, 1);
        const zonesToAdd = eff.unlockMapZone === 'all' ? OPEN_WORLD_ZONE_IDS : [eff.unlockMapZone];
        get().updateCharacter((c) => ({
          ...c,
          unlockedMaps: Array.from(new Set([...(c.unlockedMaps ?? []), ...zonesToAdd])),
        }));
        get().progressStory('buy_map', 1);
        get().completeTutorialStep('tut_market_map');
        if ((get().character?.unlockedMaps?.length ?? 0) >= 3) {
          get().triggerHiddenQuest('hq_cartographer');
        }
        sfx.playSystemDing();
        get().pushToast('🗺️ Đã Tích Hợp Bản Đồ!', `${item.name} đã đồng bộ vào Hệ Thống & Minimap!`, 'system');
        return;
      }
    }

    if (item.category === 'consumable' || item.category === 'dish' || item.category === 'pill') {
      const eff = item.effect;
      if (!eff) return;
      const gourmetMult = cur.systemId === 'gourmet' && item.category === 'dish' ? 2 : 1;
      const now = Date.now();
      get().removeItemFromInventory(uid, 1);
      get().updateCharacter((c) => {
        const perm = { ...c.permBonusStats };
        if (eff.permStat) {
          for (const [k, v] of Object.entries(eff.permStat)) {
            perm[k as StatKey] = (perm[k as StatKey] ?? 0) + (v ?? 0);
          }
        }
        const nextBuffs = [...(c.buffs ?? []).filter((b) => b.expiresAt > now)];
        if (eff.buffAtk || eff.buffDef || eff.buffSpeed || eff.mpRegenBonus || eff.immuneAilmentsSec) {
          nextBuffs.push({
            id: `buff_${item.templateId}_${now}`,
            name: item.name,
            atkBonus: (eff.buffAtk ?? 0) * gourmetMult,
            defBonus: (eff.buffDef ?? 0) * gourmetMult,
            speedBonus: (eff.buffSpeed ?? 0) * gourmetMult,
            mpRegenBonus: eff.mpRegenBonus ?? 0,
            ailmentImmuneUntil: eff.immuneAilmentsSec ? now + eff.immuneAilmentsSec * 1000 : undefined,
            expiresAt: now + Math.max(eff.buffDuration ?? 60000, (eff.immuneAilmentsSec ?? 0) * 1000),
          });
        }

        const prevSurv = ensureCalendarSurvival(c.survival);
        const rawWaterInfected = item.templateId === 'raw_water_flask' && Math.random() < 0.45;
        const nextBleed = Math.max(0, prevSurv.bleedSeverity - (eff.reduceBleed ?? 0));
        const nextPain = Math.max(
          0,
          Math.min(100, prevSurv.pain - (eff.reducePain ?? 0) + (rawWaterInfected ? 15 : 0))
        );
        const nextInfection = eff.cureInfection
          ? 0
          : Math.max(0, Math.min(100, prevSurv.infectionLevel + (rawWaterInfected ? 18 : 0)));
        const nextAilments = eff.cureAilments
          ? []
          : prevSurv.ailments.filter((a) => !(eff.cureFracture && a.kind === 'fracture'));
        const nextSurv = {
          ...prevSurv,
          hunger: Math.min(100, prevSurv.hunger + (eff.restoreHunger ?? 0)),
          thirst: Math.min(100, prevSurv.thirst + (eff.restoreThirst ?? 0)),
          bleedSeverity: nextBleed,
          bandagedUntil: (eff.reduceBleed ?? 0) > 0 ? Math.max(prevSurv.bandagedUntil, now + 90_000) : prevSurv.bandagedUntil,
          pain: nextPain,
          infectionLevel: nextInfection,
          ailments: nextAilments,
        };

        const { level: nextLevel, exp: nextExp, expToNext: nextExpReq, gainedLevels } = applyExpGain(
          c.level,
          c.exp,
          c.expToNext,
          scaleActivityExp(eff.expGrant ?? 0, c.level)
        );
        const gainedPts = gainedLevels * 5;

        return {
          ...c,
          level: nextLevel,
          exp: nextExp,
          expToNext: nextExpReq,
          unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedPts,
          skillPoints: (c.skillPoints ?? 0) + Math.floor(gainedPts / 5),
          hp: Math.min(derived.maxHp, c.hp + getPotionRestore(eff.healHp, derived.maxHp) * gourmetMult),
          mp: Math.min(derived.maxMp, c.mp + getPotionRestore(eff.healMp, derived.maxMp) * gourmetMult),
          stamina: Math.min(derived.maxStamina, c.stamina + (eff.restoreStamina ?? 0)),
          survival: nextSurv,
          permBonusStats: perm,
          buffs: nextBuffs,
        };
      });
      sfx.playHarvest();
      get().pushToast('Sử dụng Dược / Đan', `${item.name} đã phát huy dược lực!`, 'loot');
    }
  },

  equipSkillToSlot: (skillId, slotIdx) => {
    get().updateCharacter((c) => {
      if (!c.unlockedSkills.includes(skillId)) return c;
      const nextEq = [...c.equippedSkills] as [string, string, string, string];
      const existingIdx = nextEq.indexOf(skillId);
      if (existingIdx >= 0) {
        nextEq[existingIdx] = nextEq[slotIdx];
      }
      nextEq[slotIdx] = skillId;
      return { ...c, equippedSkills: nextEq };
    });
    sfx.playCardReveal();
  },

  unlockSkill: (skillId) => {
    get().updateCharacter((c) => {
      if (c.unlockedSkills.includes(skillId)) return c;
      const def = SKILL_MAP[skillId];
      const rank = def ? toRankTier(def.rarity) : 'F';
      return {
        ...c,
        unlockedSkills: [...c.unlockedSkills, skillId],
        skillMastery: {
          ...(c.skillMastery ?? {}),
          [skillId]: {
            skillId,
            rank,
            mastery: 0,
            maxMastery: RANK_META[rank].masteryReq,
            uses: 0,
          },
        },
      };
    });
  },

  completeTribulation: () => {
    const cur = get().character;
    if (!cur || !isAwaitingTribulation(cur.level, cur.exp)) return;
    const level = cur.level + 1;
    get().updateCharacter((c) => ({
      ...c,
      level,
      exp: 0,
      expToNext: getExpToNextForLevel(level),
      tribulationFails: 0,
      unspentStatPoints: (c.unspentStatPoints ?? 0) + 5 + TRIBULATION_BONUS_STAT_POINTS,
      skillPoints: (c.skillPoints ?? 0) + 1,
    }));
    sfx.playLevelUp();
    get().pushToast('Độ kiếp thành công', `Đột phá ${getRealmName(level)}. Nhận thêm ${TRIBULATION_BONUS_STAT_POINTS} điểm chỉ số.`, 'system');
  },

  failTribulation: () => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || !derived) return;
    const fails = (cur.tribulationFails ?? 0) + 1;
    get().updateCharacter((c) => ({
      ...c,
      hp: Math.max(1, Math.round(derived.maxHp * 0.25)),
      exp: Math.floor(Math.min(c.exp, getExpToNextForLevel(c.level)) * (1 - TRIBULATION_FAIL_EXP_LOSS)),
      tribulationFails: fails,
    }));
    get().pushToast(
      'Độ kiếp thất bại',
      `Mất ${Math.round(TRIBULATION_FAIL_EXP_LOSS * 100)}% thanh EXP. Nhờ ngộ ra thiên kiếp, lần sau kiếp yếu đi ${Math.round(getTribulationInsight(fails) * 100)}%.`,
      'warn'
    );
  },

  claimJourneyStage: (stageId) => {
    const cur = get().character;
    const stage = JOURNEY_STAGES[stageId - 1];
    if (!cur || !stage || (cur.journeyClears ?? []).includes(stageId)) return;
    const chest = createStaticItem(`chest_${getJourneyChestRank(stage.tier.index)}`, 1);
    get().addItemToInventory(chest);
    get().updateCharacter((c) => ({
      ...c,
      journeyClears: [...(c.journeyClears ?? []), stageId],
      unspentStatPoints: (c.unspentStatPoints ?? 0) + JOURNEY_STAGE_STAT_POINTS,
    }));
    sfx.playLevelUp();
    get().pushToast(
      `Hạ trùm trấn giới, chặng ${stageId}/${JOURNEY_STAGES.length}`,
      `+${JOURNEY_STAGE_STAT_POINTS} điểm chỉ số và [${chest.name}]`,
      'system'
    );
  },

  allocateStat: (stat, amount) => {
    const cur = get().character;
    if (!cur || (cur.unspentStatPoints ?? 0) <= 0) return;
    const spend = Math.min(Math.max(1, Math.floor(amount)), cur.unspentStatPoints);
    sfx.playCardReveal();
    get().updateCharacter((c) => ({
      ...c,
      unspentStatPoints: c.unspentStatPoints - spend,
      allocatedStats: {
        ...(c.allocatedStats ?? createEmptyStats(0)),
        [stat]: (c.allocatedStats?.[stat] ?? 0) + spend,
      },
    }));
    get().completeTutorialStep('tut_move_ui');
  },

  resetAllocatedStats: () => {
    const cur = get().character;
    if (!cur) return;
    const allocated = cur.allocatedStats ?? createEmptyStats(0);
    const totalSpent = Object.values(allocated).reduce((s, v) => s + (v ?? 0), 0);
    if (totalSpent <= 0) return;
    if (!get().spendGold(100, 'Tẩy Điểm Thuộc Tính')) return;
    sfx.playSystemDing();
    get().updateCharacter((c) => ({
      ...c,
      allocatedStats: createEmptyStats(0),
      unspentStatPoints: (c.unspentStatPoints ?? 0) + totalSpent,
    }));
    get().pushToast('Tẩy Điểm Thành Công', `Đã hoàn trả +${totalSpent} điểm thuộc tính tự do!`, 'system');
  },

  gainSkillMastery: (skillId, amount) => {
    const cur = get().character;
    if (!cur) return;
    const def = SKILL_MAP[skillId];
    const existing = cur.skillMastery?.[skillId] ?? {
      skillId,
      rank: def ? toRankTier(def.rarity) : 'F',
      mastery: 0,
      maxMastery: RANK_META[def ? toRankTier(def.rarity) : 'F'].masteryReq,
      uses: 0,
    };
    if (existing.rank === 'SSS') {
      get().updateCharacter((c) => ({
        ...c,
        skillMastery: {
          ...(c.skillMastery ?? {}),
          [skillId]: { ...existing, uses: existing.uses + 1 },
        },
      }));
      return;
    }

    const nextMastery = Math.min(existing.maxMastery, existing.mastery + amount);
    const justMaxed = existing.mastery < existing.maxMastery && nextMastery >= existing.maxMastery;

    get().updateCharacter((c) => ({
      ...c,
      skillMastery: {
        ...(c.skillMastery ?? {}),
        [skillId]: {
          ...existing,
          mastery: nextMastery,
          uses: existing.uses + 1,
        },
      },
    }));

    if (justMaxed && def) {
      sfx.playSystemDing();
      get().pushToast(
        `Thuần Thục Đạt 100%!`,
        `[${def.name}] sẵn sàng Tiến Hóa lên bậc ${getNextRank(existing.rank)}! Mở [I] → Kỹ Năng.`,
        'system'
      );
    }
  },

  learnSkillFromMentor: (skillId, costGold) => {
    const cur = get().character;
    const def = SKILL_MAP[skillId];
    if (!cur || !def || cur.unlockedSkills.includes(skillId)) return;
    const prox = canAccessWorldService('mentor', get().nearbyInteraction, get().adminGodMode);
    if (!prox.allowed) {
      get().pushToast('🔒 Cần Lại Gần Sư Phụ!', prox.reason ?? 'Tìm NPC Sư Phụ [F] để học chiêu mới.', 'warn');
      return;
    }
    const defRank = toRankTier(def.rarity);
    const req = getSkillLearnRequirement(defRank);
    if (cur.level < req.minLevel && !get().adminGodMode) {
      get().pushToast('Chưa đủ cấp độ', `Kỹ năng hạng ${defRank} yêu cầu tối thiểu Lv.${req.minLevel}.`, 'warn');
      return;
    }
    const finalCost = getStrictCraftFee(Math.max(costGold, req.gold));
    if (!get().spendGold(finalCost, `Học chiêu ${def.name}`)) return;
    get().unlockSkill(skillId);
    sfx.playLevelUp();
    get().pushToast('Đã Học Chiêu Mới', `Thông qua [${prox.sourceLabel}] lĩnh ngộ [${def.name}]!`, 'system');
  },

  trainSkillWithStone: (skillId) => {
    const cur = get().character;
    if (!cur) return;
    const prox = canAccessWorldService('mentor', get().nearbyInteraction, get().adminGodMode);
    if (!prox.allowed) {
      get().pushToast('🔒 Cần Lại Gần Sư Phụ!', prox.reason ?? 'Tìm NPC Sư Phụ [F] để tu luyện kỹ năng.', 'warn');
      return;
    }
    const prog = cur.skillMastery?.[skillId];
    if (!prog || prog.rank === 'SSS' || prog.mastery >= prog.maxMastery) return;
    if (!get().consumeTemplateFromInventory('mat_ngo_dao', 1)) {
      get().pushToast('Thiếu Đá Ngộ Đạo', 'Nhận Đá Ngộ Đạo từ Rương Báu hoặc Dungeon!', 'warn');
      return;
    }
    sfx.playCast();
    get().gainSkillMastery(skillId, 45);
  },

  evolveSkill: (skillId) => {
    const cur = get().character;
    const def = SKILL_MAP[skillId];
    if (!cur || !def) return;
    const prox = canAccessWorldService('mentor', get().nearbyInteraction, get().adminGodMode);
    if (!prox.allowed) {
      get().pushToast('🔒 Cần Lại Gần Sư Phụ!', prox.reason ?? 'Tìm NPC Sư Phụ [F] để tiến hóa kỹ năng.', 'warn');
      return;
    }
    const prog = cur.skillMastery?.[skillId];
    if (!prog || prog.rank === 'SSS') return;
    const nextRank = getNextRank(prog.rank);
    if (!nextRank) return;

    if (prog.mastery < prog.maxMastery) {
      get().pushToast('Chưa đủ Thuần Thục', `Cần ${prog.maxMastery} thuần thục để tiến hóa!`, 'warn');
      return;
    }

    const meta = RANK_META[prog.rank];
    if (meta.evolveStones > 0 && get().countTemplateInInventory('mat_ngo_dao') < meta.evolveStones) {
      get().pushToast('Thiếu Đá Ngộ Đạo', `Cần ${meta.evolveStones} Đá Ngộ Đạo để lên cấp ${nextRank}.`, 'warn');
      return;
    }
    if (!get().spendGold(meta.evolveGold, `Tiến hóa ${def.name} → ${nextRank}`)) return;
    if (meta.evolveStones > 0) {
      get().consumeTemplateFromInventory('mat_ngo_dao', meta.evolveStones);
    }

    sfx.playLevelUp();
    get().updateCharacter((c) => ({
      ...c,
      skillMastery: {
        ...(c.skillMastery ?? {}),
        [skillId]: {
          skillId,
          rank: nextRank,
          mastery: 0,
          maxMastery: RANK_META[nextRank].masteryReq,
          uses: prog.uses,
        },
      },
    }));
    get().pushToast(
      `TIẾN HÓA KỸ NĂNG → CẤP ${nextRank}!`,
      `[${def.name}] mạnh hơn (${Math.round(RANK_META[nextRank].skillDmgMult * 100)}% DMG, CD x${RANK_META[nextRank].skillCdMult})!`,
      'system'
    );
  },

  openChest: (uid, openAll = false) => {
    const cur = get().character;
    if (!cur) return;
    const item = cur.inventory.find((i) => i.uid === uid && i.category === 'chest');
    if (!item) return;

    const chestRank = item.effect?.chestRank ?? item.rank ?? toRankTier(item.rarity);
    const count = openAll ? item.quantity : 1;
    get().removeItemFromInventory(uid, count);

    let totalGold = 0;
    const allItems: ItemInstance[] = [];
    let unlockedSkillName: string | undefined;
    const permAccum: Partial<Record<StatKey, number>> = {};

    for (let i = 0; i < count; i++) {
      const latestChar = get().character ?? cur;
      const res = openTreasureChest(
        chestRank,
        latestChar.level,
        latestChar.baseStats.luk + (latestChar.allocatedStats?.luk ?? 0),
        latestChar.unlockedSkills
      );
      totalGold += res.gold;
      for (const loot of res.items) {
        get().addItemToInventory(loot);
        allItems.push(loot);
      }
      if (res.skillId && !get().character?.unlockedSkills.includes(res.skillId)) {
        get().unlockSkill(res.skillId);
        unlockedSkillName = SKILL_MAP[res.skillId]?.name ?? res.skillId;
      }
      if (res.permStat) {
        for (const [k, v] of Object.entries(res.permStat)) {
          permAccum[k as StatKey] = (permAccum[k as StatKey] ?? 0) + (v ?? 0);
        }
      }
    }

    const grantedGold = totalGold > 0 ? get().grantGold(scaleStrictGoldReward(totalGold, 'chest'), `Mở ${item.name}`) : 0;
    const permParts = Object.entries(permAccum).map(([k, v]) => `+${v} ${STAT_META[k as StatKey].short}`);

    if (permParts.length > 0) {
      get().updateCharacter((c) => {
        const perm = { ...c.permBonusStats };
        for (const [k, v] of Object.entries(permAccum)) {
          perm[k as StatKey] = (perm[k as StatKey] ?? 0) + (v ?? 0);
        }
        return { ...c, permBonusStats: perm };
      });
    }

    sfx.playLevelUp();
    set({
      chestReveal: {
        chestName: count > 1 ? `${item.name} x${count}` : item.name,
        rank: chestRank,
        gold: grantedGold,
        items: allItems,
        skillName: unlockedSkillName,
        permStatText: permParts.length > 0 ? permParts.join(', ') : undefined,
      },
    });
  },

  clearChestReveal: () => set({ chestReveal: null }),

  sellJunkItems: () => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || !derived) return;
    const junk = cur.inventory.filter((i) => {
      if (i.category !== 'equipment') return false;
      const r = i.rank ?? toRankTier(i.rarity);
      return r === 'F' || r === 'D';
    });
    if (junk.length === 0) {
      get().pushToast('Túi Sạch Sẽ', 'Không có trang bị cấp F/D dư thừa để bán.', 'warn');
      return;
    }
    let totalGold = 0;
    const junkIds = new Set(junk.map((j) => j.uid));
    for (const j of junk) {
      totalGold += Math.max(1, Math.round(j.basePrice * ECONOMY_CONFIG.JUNK_SELL_RATIO * derived.tradeSellMult));
    }
    get().updateCharacter((c) => ({
      ...c,
      inventory: c.inventory.filter((i) => !junkIds.has(i.uid)),
    }));
    const finalGold = get().grantGold(totalGold, 'Bán rác F/D');
    sfx.playTrade();
    get().pushToast('Bán Rác Thành Công', `Đã bán ${junk.length} trang bị F/D (+${finalGold} LT).`, 'loot');
  },

  togglePetActive: (uid) => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || !derived) return;
    const pet = cur.pets.find((p) => p.uid === uid);
    if (!pet) return;
    const activeCount = cur.pets.filter((p) => p.active).length;
    if (!pet.active && activeCount >= derived.maxActivePets) {
      get().pushToast(
        'Đầy ô xuất chiến',
        `Hiện chỉ xuất chiến tối đa ${derived.maxActivePets} Linh Thú cùng lúc!`,
        'warn'
      );
      return;
    }
    get().updateCharacter((c) => ({
      ...c,
      pets: c.pets.map((p) => (p.uid === uid ? { ...p, active: !p.active } : p)),
    }));
  },

  feedPet: (uid, foodItemUid) => {
    const cur = get().character;
    if (!cur) return;
    const pet = cur.pets.find((p) => p.uid === uid);
    if (!pet) return;

    const foodItem = foodItemUid
      ? cur.inventory.find((i) => i.uid === foodItemUid)
      : cur.inventory.find((i) => Boolean(getItemPetFoodStats(i)));
    const foodStats = foodItem ? getItemPetFoodStats(foodItem) : null;
    if (!foodItem || !foodStats) {
      get().pushToast(
        'Không có thức ăn cho Linh Thú!',
        'Hãy mua Lương Khô Linh Thú (18 LT), săn Thịt yêu thú, câu Cá hoặc trồng Linh thảo.',
        'warn'
      );
      return;
    }

    if (!get().removeItemFromInventory(foodItem.uid, 1)) return;
    const fedRes = applyFeedPet(pet, foodStats);
    sfx.playHarvest();
    get().updateCharacter((c) => ({
      ...c,
      pets: c.pets.map((p) => (p.uid === uid ? fedRes.pet : p)),
    }));
    get().pushToast(
      fedRes.leveled ? `${pet.name} lên cấp Lv.${fedRes.pet.level}!` : `Đã cho ${pet.name} ăn`,
      `Dùng 1 ${foodItem.name} (+${foodStats.hungerGain} No, +${foodStats.expGain} EXP)`,
      fedRes.leveled ? 'system' : 'loot'
    );
  },

  drainActivePetsHunger: (turns = 1) => {
    const cur = get().character;
    if (!cur || !cur.pets.some((p) => p.active)) return;
    get().updateCharacter((c) => ({
      ...c,
      pets: c.pets.map((p) => (p.active ? drainPetHunger(p, turns) : p)),
    }));
  },

  evolvePetByUid: (uid) => {
    const cur = get().character;
    if (!cur) return;
    const pet = cur.pets.find((p) => p.uid === uid);
    if (!pet) return;
    if (pet.rarity === 'mythic') {
      get().pushToast('Đã đạt cực hạn', `${pet.name} đã đạt phẩm chất Hồng Mông!`, 'warn');
      return;
    }
    const costGold = cur.systemId === 'beast_tamer' ? 120 : 220;
    const costCores = cur.systemId === 'beast_tamer' ? 2 : 3;
    if (get().countTemplateInInventory('mat_quai_hach') < costCores) {
      get().pushToast('Thiếu Yêu Đan Tinh Hạch', `Cần ${costCores} Yêu Đan Tinh Hạch để tiến hóa.`, 'warn');
      return;
    }
    if (!get().spendGold(costGold, 'Tiến hóa Linh Thú')) return;
    get().consumeTemplateFromInventory('mat_quai_hach', costCores);
    sfx.playLevelUp();
    get().updateCharacter((c) => ({
      ...c,
      pets: c.pets.map((p) => (p.uid === uid ? evolvePet(p) : p)),
      systemState: {
        ...c.systemState,
        beastMutations: (c.systemState.beastMutations ?? 0) + 1,
      },
    }));
    get().pushToast('Tiến Hóa Thành Công!', `${pet.name} đã đột phá huyết mạch lên bậc mới!`, 'system');
  },

  renamePet: (uid, name) => {
    const cleaned = name.trim().slice(0, 20);
    if (!cleaned) return;
    get().updateCharacter((c) => ({
      ...c,
      pets: c.pets.map((p) => (p.uid === uid ? { ...p, name: cleaned } : p)),
    }));
  },

  tickFarmPlots: () => {
    const cur = get().character;
    if (!cur) return;
    const now = Date.now();
    let changed = false;
    const nextPlots = cur.farm.plots.map((pl) => {
      if (pl.seedId && !pl.ready) {
        if (!pl.watered) {
          // Hardcore farming: unwatered crops pause growing completely!
          changed = true;
          return { ...pl, plantedAt: pl.plantedAt + 1000 };
        }
        if (now >= pl.plantedAt + pl.growDurationMs) {
          changed = true;
          return { ...pl, ready: true };
        }
      }
      return pl;
    });
    if (changed) {
      get().updateCharacter((c) => ({
        ...c,
        farm: { ...c.farm, plots: nextPlots },
      }));
    }
  },

  plantSeed: (plotIndex, seedId) => {
    const cur = get().character;
    const derived = get().derived;
    const seed = SEED_MAP[seedId];
    if (!cur || !derived || !seed) return;
    const plot = cur.farm.plots[plotIndex];
    if (!plot || !plot.unlocked || plot.seedId) return;

    const hasSeedInBag = get().countTemplateInInventory(seedId) > 0;
    const hasHoe = get().countTemplateInInventory('tool_farm_hoe') > 0;
    const suit = evaluatePlantingSuitability({
      seedId,
      plotIndex,
      currentZone: cur.currentZone,
      hasSeedInBag,
      hasHoe,
    });
    if (!suit.allowed) {
      get().pushToast('Không thể gieo trồng', suit.reason, 'warn');
      return;
    }

    if (!get().consumeTemplateFromInventory(seedId, 1)) {
      get().pushToast('Hết hạt giống', `Bạn không có ${seed.name}. Mua thêm tại Chợ!`, 'warn');
      return;
    }

    const weatherBoost = cur.farm.weather === 'Linh Khí Bạo Phát' ? 0.65 : cur.farm.weather === 'Linh Vũ' ? 0.8 : 1;
    const growMs = Math.max(
      10000,
      Math.round((seed.growSec * 2500 * weatherBoost) / (derived.farmSpeedMult * suit.speedMult))
    );
    const mutated = Math.random() < 0.08 + derived.mutationBonus + suit.mutationBonus;

    sfx.playHarvest();
    get().updateCharacter((c) => ({
      ...c,
      farm: {
        ...c.farm,
        plots: c.farm.plots.map((p) =>
          p.index === plotIndex
            ? {
                ...p,
                seedId,
                plantedAt: Date.now(),
                growDurationMs: growMs,
                watered: cur.farm.weather === 'Linh Vũ',
                fertilized: false,
                mutated,
                ready: false,
              }
            : p
        ),
      },
    }));
    get().completeTutorialStep('tut_farm_fish');
  },

  waterPlot: (plotIndex) => {
    const cur = get().character;
    if (!cur) return;
    const plot = cur.farm.plots[plotIndex];
    if (!plot || !plot.seedId || plot.watered || plot.ready) return;
    sfx.playCast();
    get().updateCharacter((c) => ({
      ...c,
      farm: {
        ...c.farm,
        plots: c.farm.plots.map((p) =>
          p.index === plotIndex
            ? { ...p, watered: true, growDurationMs: Math.max(3000, Math.round(p.growDurationMs * 0.72)) }
            : p
        ),
      },
    }));
  },

  fertilizePlot: (plotIndex) => {
    const cur = get().character;
    if (!cur) return;
    const plot = cur.farm.plots[plotIndex];
    if (!plot || !plot.seedId || plot.fertilized) return;
    if (!get().spendGold(FERTILIZER_FEE, 'Bón Linh Phấn')) return;
    sfx.playHarvest();
    get().updateCharacter((c) => ({
      ...c,
      farm: {
        ...c.farm,
        plots: c.farm.plots.map((p) =>
          p.index === plotIndex
            ? {
                ...p,
                fertilized: true,
                mutated: p.mutated || Math.random() < 0.45,
                growDurationMs: Math.max(2500, Math.round(p.growDurationMs * 0.8)),
              }
            : p
        ),
      },
    }));
  },

  harvestPlot: (plotIndex) => {
    const cur = get().character;
    if (!cur) return;
    const plot = cur.farm.plots[plotIndex];
    if (!plot || !plot.seedId) return;
    const isDone = plot.ready || Date.now() >= plot.plantedAt + plot.growDurationMs;
    if (!isDone) return;

    const seed = SEED_MAP[plot.seedId];
    if (!seed) return;

    let critMult = rollHundredCritMultiplier(cur.systemId);
    let usedCheatCrit = false;
    if ((cur.systemState.cheatHundredCritCharges ?? 0) > 0) {
      critMult = Math.max(critMult, 10);
      usedCheatCrit = true;
    }
    const baseQty = (plot.mutated ? 3 : 1) + (cur.systemId === 'farm_god' ? 1 : 0);
    const totalQty = baseQty * Math.min(20, critMult);

    const cropItem = createStaticItem(seed.cropId, totalQty);
    get().addItemToInventory(cropItem);

    let woodQty = 0;
    if (seed.isTree && seed.woodDrop) {
      woodQty = seed.woodDrop * (plot.mutated ? 2 : 1);
      get().addItemToInventory(createStaticItem('mat_linh_moc', woodQty));
    }

    // Bonus seed or ticket chance
    if (Math.random() < 0.2) {
      get().addItemToInventory(createStaticItem(seed.id, 1));
    }
    if (plot.mutated && Math.random() < 0.25) {
      get().updateCharacter((c) => ({
        ...c,
        systemState: { ...c.systemState, gachaTickets: (c.systemState.gachaTickets ?? 0) + 1 },
      }));
    }

    get().updateCharacter((c) => ({
      ...c,
      exp: c.exp + scaleActivityExp(seed.isTree ? 22 : 14, c.level),
      systemState: {
        ...c.systemState,
        farmHarvestBonus: (c.systemState.farmHarvestBonus ?? 0) + 1,
        cheatHundredCritCharges: usedCheatCrit
          ? Math.max(0, (c.systemState.cheatHundredCritCharges ?? 0) - 1)
          : c.systemState.cheatHundredCritCharges,
      },
      farm: {
        ...c.farm,
        plots: c.farm.plots.map((p) =>
          p.index === plotIndex
            ? { ...p, seedId: null, plantedAt: 0, growDurationMs: 0, watered: false, fertilized: false, mutated: false, ready: false }
            : p
        ),
      },
    }));

    sfx.playHarvest();
    get().progressSystemMission('harvest', 1);
    get().progressGuildQuests('harvest_crop', 1);
    get().pushToast(
      critMult > 1 ? `Bách Bội Thu Hoạch x${critMult}!` : plot.mutated ? 'Thu Hoạch Đột Biến!' : 'Thu Hoạch Thành Công',
      `Nhận ${totalQty}x ${seed.cropName}${woodQty > 0 ? ` + ${woodQty}x Gỗ Linh Mộc` : ''}${plot.mutated ? ' (Cực Phẩm Đột Biến!)' : ''}`,
      'loot'
    );
  },

  plantAllEmptyPlots: (seedId) => {
    const cur = get().character;
    if (!cur) return;
    const hasHoe = get().countTemplateInInventory('tool_farm_hoe') > 0;
    if (!hasHoe) {
      get().pushToast('Thiếu Cuốc Linh Điền', 'Hãy mua Cuốc Linh Điền (55 LT) trước khi gieo trồng.', 'warn');
      return;
    }
    let planted = 0;
    let skippedUnsuitable = 0;
    for (const pl of cur.farm.plots) {
      if (!pl.unlocked || pl.seedId) continue;
      if (get().countTemplateInInventory(seedId) <= 0) break;
      const suit = evaluatePlantingSuitability({
        seedId,
        plotIndex: pl.index,
        currentZone: cur.currentZone,
        hasSeedInBag: true,
        hasHoe,
      });
      if (!suit.allowed) {
        skippedUnsuitable++;
        continue;
      }
      get().plantSeed(pl.index, seedId);
      planted++;
    }
    if (planted === 0) {
      get().pushToast(
        'Không thể gieo thêm',
        skippedUnsuitable > 0
          ? `Có ${skippedUnsuitable} ô trống không hợp loại đất của giống cây này.`
          : 'Cần ô đất trống đã mở khóa và đủ hạt giống trong túi.',
        'warn'
      );
    } else if (skippedUnsuitable > 0) {
      get().pushToast('Đã gieo chọn lọc', `Đã gieo ${planted} ô phù hợp, bỏ qua ${skippedUnsuitable} ô lệch loại đất.`, 'system');
    }
  },

  waterAllPlots: () => {
    const cur = get().character;
    if (!cur) return;
    for (const pl of cur.farm.plots) {
      if (pl.seedId && !pl.watered && !pl.ready) {
        get().waterPlot(pl.index);
      }
    }
  },

  harvestAllPlots: () => {
    const cur = get().character;
    if (!cur) return;
    const now = Date.now();
    for (const pl of cur.farm.plots) {
      if (pl.seedId && (pl.ready || now >= pl.plantedAt + pl.growDurationMs)) {
        get().harvestPlot(pl.index);
      }
    }
  },

  unlockFarmPlot: (plotIndex) => {
    const cur = get().character;
    if (!cur) return;
    const plot = cur.farm.plots[plotIndex];
    if (!plot || plot.unlocked) return;
    const fee = getFarmPlotUnlockFee(plotIndex);
    const soilName = SOIL_META[evaluatePlantingSuitability({ seedId: 'seed_linh_thao', plotIndex, currentZone: cur.currentZone, hasSeedInBag: true, hasHoe: true }).soilKind].label;
    if (!get().spendGold(fee, `Mở khóa ô #${plotIndex + 1} (${soilName})`)) return;
    sfx.playForge();
    get().updateCharacter((c) => ({
      ...c,
      farm: {
        ...c.farm,
        plots: c.farm.plots.map((p) => (p.index === plotIndex ? { ...p, unlocked: true } : p)),
      },
    }));
  },

  craftRecipe: (recipeId, catalystUid) => {
    const cur = get().character;
    const derived = get().derived;
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!cur || !derived || !recipe) return;

    for (const ing of recipe.ingredients) {
      if (get().countTemplateInInventory(ing.templateId) < ing.count) {
        get().pushToast('Thiếu nguyên liệu', `Cần ${ing.count}x ${ing.name}`, 'warn');
        return;
      }
    }

    let catalystTemplateId: string | undefined;
    if (catalystUid) {
      const catItem = cur.inventory.find((i) => i.uid === catalystUid);
      if (catItem) catalystTemplateId = catItem.templateId;
    }

    if (!get().spendGold(getStrictCraftFee(recipe.goldCost), recipe.name)) return;
    for (const ing of recipe.ingredients) {
      get().consumeTemplateFromInventory(ing.templateId, ing.count);
    }
    if (catalystUid) {
      get().removeItemFromInventory(catalystUid, 1);
    }

    const tierBoost =
      (cur.systemId === 'forge_god' ? 2 : 0) +
      (cur.talents.includes('tay_vang_ren_do') || cur.talents.includes('co_quan_dai_su') ? 1 : 0);

    const critMult = rollHundredCritMultiplier(cur.systemId);

    if (recipe.outputCategory === 'equipment') {
      const rarity = rollRarity(cur.baseStats.luk + cur.permBonusStats.luk, tierBoost);
      const gear = generateRandomEquipment({
        level: cur.level,
        slot: recipe.outputSlot,
        rarity,
        luk: cur.baseStats.luk,
        catalystTemplateId,
      });
      get().addItemToInventory(gear);
      get().progressSystemMission('craft', 1);
      sfx.playForge();
      get().pushToast('Rèn Đồ Thành Công!', `Chế tạo được [${gear.name}]!`, 'loot');
      return;
    }

    const qtyBase = recipe.outputTemplateId === 'pot_hp_small' || recipe.outputTemplateId === 'pot_mp_small' ? 3 : 1;
    const finalQty = qtyBase * Math.min(15, critMult);
    const crafted = createStaticItem(recipe.outputTemplateId, finalQty);
    get().addItemToInventory(crafted);
    get().progressSystemMission('craft', 1);
    get().progressGuildQuests('craft_item', 1);

    // Thực Thần Hệ Thống first-time dish bonus!
    if (recipe.station === 'cooking' && cur.systemId === 'gourmet' && !cur.systemState.cookedRecipes.includes(recipe.id)) {
      get().updateCharacter((c) => ({
        ...c,
        permBonusStats: { ...c.permBonusStats, vit: (c.permBonusStats.vit ?? 0) + 3, atk: (c.permBonusStats.atk ?? 0) + 2 },
        systemState: { ...c.systemState, cookedRecipes: [...c.systemState.cookedRecipes, recipe.id] },
      }));
      get().pushToast('Đinh! Thực Thần Lần Đầu Nấu!', `Mở khóa món ${recipe.name}: +3 VIT, +2 ATK, +6% MaxHP!`, 'system');
    } else {
      get().pushToast(
        critMult > 1 ? `Bách Bội Chế Tạo x${critMult}!` : 'Chế Tạo Thành Công!',
        `Nhận ${finalQty}x ${crafted.name}`,
        'loot'
      );
    }
    sfx.playForge();
  },

  forgeCustomWeapon: (style, tier, catalystUid) => {
    const cur = get().character;
    if (!cur) return null;
    const isAdminBypass = get().authUser?.role === 'admin' && get().adminBypassGates;
    if (tier === 'masterwork' && !isAdminBypass) {
      const hasProf = cur.unlockedProfessions?.includes('blacksmith');
      const chk = checkProfessionRequirement(cur, 'blacksmith');
      if (!hasProf && !chk.ok) {
        const missStr = chk.missing.map((m) => `${STAT_META[m.stat].short} ${m.current}/${m.required}`).join(', ');
        get().pushToast(
          '⚒️ Đúc Thần Binh Cần Nghề Thợ Rèn!',
          `Cần chỉ số gốc: ${missStr}. Mở [I] → Danh Hiệu & Nghề để nhậm chức!`,
          'warn'
        );
        return null;
      }
    }

    const reqWood = tier === 'masterwork' ? 7 : 4;
    const reqIron = tier === 'masterwork' ? 8 : 4;
    const reqCore = tier === 'masterwork' ? 6 : 2;
    const goldCost = tier === 'masterwork' ? 480 : 160;

    if (
      get().countTemplateInInventory('mat_linh_moc') < reqWood ||
      get().countTemplateInInventory('mat_huyen_thiet') < reqIron ||
      get().countTemplateInInventory('mat_quai_hach') < reqCore
    ) {
      get().pushToast(
        'Thiếu nguyên liệu rèn',
        `Cần ${reqWood} Gỗ Linh Mộc, ${reqIron} Huyền Thiết & ${reqCore} Yêu Đan Tinh Hạch.`,
        'warn'
      );
      return null;
    }

    let catalystTemplateId: string | undefined;
    if (catalystUid) {
      catalystTemplateId = cur.inventory.find((i) => i.uid === catalystUid)?.templateId;
    }

    if (!get().spendGold(getStrictCraftFee(goldCost), tier === 'masterwork' ? 'Đúc Thần Binh' : 'Rèn Vũ Khí')) return null;
    get().consumeTemplateFromInventory('mat_linh_moc', reqWood);
    get().consumeTemplateFromInventory('mat_huyen_thiet', reqIron);
    get().consumeTemplateFromInventory('mat_quai_hach', reqCore);
    if (catalystUid) get().removeItemFromInventory(catalystUid, 1);

    const lukTotal = cur.baseStats.luk + (cur.allocatedStats?.luk ?? 0) + (cur.permBonusStats?.luk ?? 0);
    const tierBoost =
      (tier === 'masterwork' ? 1 : 0) +
      (cur.systemId === 'forge_god' ? 1 : 0) +
      (cur.talents.includes('tay_vang_ren_do') || cur.talents.includes('co_quan_dai_su') ? 1 : 0);
    const minRank: RankTier = tier === 'masterwork' ? 'B' : 'D';
    const rank = rollRankTier(lukTotal + 8, tierBoost, minRank);

    const forged = generateRandomEquipment({
      level: Math.max(cur.level, tier === 'masterwork' ? cur.level + 2 : cur.level),
      slot: 'weapon',
      weaponStyle: style,
      rank,
      luk: lukTotal,
      catalystTemplateId,
    });

    get().addItemToInventory(forged);
    get().progressSystemMission('craft', 1);
    get().progressGuildQuests('craft_item', 1);
    sfx.playLevelUp();
    get().pushToast(`Đúc Vũ Khí [${rank}] Thành Công!`, `Nhận [${forged.name}]!`, 'loot');
    return forged;
  },

  setFishingLocation: (info) => set({ fishingLocation: info }),

  consumeFishingFailResources: (mode, baitId, lureId) => {
    const cur = get().character;
    if (!cur) return;
    if (mode === 'bait') {
      if (baitId) get().consumeTemplateFromInventory(baitId, 1);
      return;
    }
    if (!lureId) return;
    const lureDef = LURE_MAP[lureId];
    if (!lureDef || get().countTemplateInInventory(lureId) < 1) return;
    const prevDur = cur.fishing?.lureDurability?.[lureId] ?? lureDef.maxDurability;
    const nextDur = prevDur - 3;
    if (nextDur <= 0) {
      get().consumeTemplateFromInventory(lureId, 1);
      const stillHave = get().countTemplateInInventory(lureId) > 0;
      get().updateCharacter((c) => {
        const nextMap = { ...(c.fishing?.lureDurability ?? {}) };
        if (stillHave) nextMap[lureId] = lureDef.maxDurability;
        else delete nextMap[lureId];
        return { ...c, fishing: { ...(c.fishing ?? { rodRank: 'F', totalCatches: 0, caughtSpecies: [] }), lureDurability: nextMap } };
      });
      get().pushToast('Đứt dây — Mồi Lure hỏng!', `${lureDef.name} đã vỡ khi bị cá giật mạnh.`, 'warn');
    } else {
      get().updateCharacter((c) => ({
        ...c,
        fishing: {
          ...(c.fishing ?? { rodRank: 'F', totalCatches: 0, caughtSpecies: [] }),
          lureDurability: { ...(c.fishing?.lureDurability ?? {}), [lureId]: nextDur },
        },
      }));
    }
  },

  completeFishingCatch: ({ spotId, mode, baitId, lureId, manualBonus }) => {
    const cur = get().character;
    if (!cur) return null;

    const spot = FISHING_SPOTS.find((s) => s.id === spotId) ?? FISHING_SPOTS[0];
    const hasRod = get().countTemplateInInventory('tool_fishing_rod') > 0 || (cur.fishing?.rodRank && cur.fishing.rodRank !== 'F');
    const loc = getFishingLocationForZone(cur.currentZone);
    const baitCount = baitId ? get().countTemplateInInventory(baitId) : 0;
    const lureCount = lureId ? get().countTemplateInInventory(lureId) : 0;

    const check = validateFishingCast({
      hasRod: Boolean(hasRod),
      mode,
      baitCount,
      lureCount,
      location: loc,
      spotId,
      charLevel: cur.level,
      spotMinLevel: spot.minLevel,
      quickMode: !manualBonus,
    });
    if (!check.ok) {
      get().pushToast('Không thể câu cá', check.reason ?? 'Chưa đủ điều kiện thả cần.', 'warn');
      return null;
    }

    const staminaCost = manualBonus ? 10 : 15;
    if (cur.stamina < staminaCost) {
      get().pushToast('Hết thể lực câu cá', `Cần ${staminaCost} thể lực để quăng cần.`, 'warn');
      return null;
    }

    if (!manualBonus) {
      const autoSt = getDailyAutoFishStatus(cur.fishing);
      if (autoSt.remaining <= 0) {
        get().pushToast(
          'Hết lượt tự động câu hôm nay',
          `Đã đạt giới hạn ${autoSt.limit} lượt/ngày. Dùng Câu Tay để câu không giới hạn!`,
          'warn'
        );
        return null;
      }
      get().updateCharacter((c) => ({
        ...c,
        fishing: {
          ...(c.fishing ?? { rodRank: 'F', totalCatches: 0, caughtSpecies: [] }),
          dailyAutoDate: autoSt.dayKey,
          dailyAutoCount: autoSt.used + 1,
        },
      }));
    }

    get().updateCharacter((c) => ({
      ...c,
      stamina: Math.max(0, c.stamina - staminaCost),
    }));

    // Consume bait strictly in bait mode OR wear lure durability in lure mode
    let lureRemaining: number | undefined;
    if (mode === 'bait') {
      if (!baitId || !get().consumeTemplateFromInventory(baitId, 1)) {
        get().pushToast('Hết mồi tươi!', 'Hãy mua thêm mồi hoặc chuyển sang Câu Lure.', 'warn');
        return null;
      }
    } else if (lureId) {
      const lureDef = LURE_MAP[lureId];
      if (!lureDef) return null;
      const prevDur = cur.fishing?.lureDurability?.[lureId] ?? lureDef.maxDurability;
      const nextDur = prevDur - 1;
      if (nextDur <= 0) {
        get().consumeTemplateFromInventory(lureId, 1);
        const stillHave = get().countTemplateInInventory(lureId) > 0;
        get().updateCharacter((c) => {
          const nextMap = { ...(c.fishing?.lureDurability ?? {}) };
          if (stillHave) nextMap[lureId] = lureDef.maxDurability;
          else delete nextMap[lureId];
          return { ...c, fishing: { ...(c.fishing ?? { rodRank: 'F', totalCatches: 0, caughtSpecies: [] }), lureDurability: nextMap } };
        });
        lureRemaining = stillHave ? lureDef.maxDurability : 0;
        get().pushToast('Mồi Lure đã mòn hết', `${lureDef.name} đã hỏng sau nhiều lượt câu.`, 'warn');
      } else {
        lureRemaining = nextDur;
        get().updateCharacter((c) => ({
          ...c,
          fishing: {
            ...(c.fishing ?? { rodRank: 'F', totalCatches: 0, caughtSpecies: [] }),
            lureDurability: { ...(c.fishing?.lureDurability ?? {}), [lureId]: nextDur },
          },
        }));
      }
    }

    if (!manualBonus && Math.random() > 0.7) {
      sfx.playHit();
      get().pushToast('Cá đớp mồi rồi sổng mất!', 'Tự động câu đạt 70% tỷ lệ — dùng Câu Tay để dễ trúng hơn.', 'warn');
      return null;
    }

    const rodRank: RankTier = cur.fishing?.rodRank ?? 'F';
    const lukTotal = cur.baseStats.luk + (cur.allocatedStats?.luk ?? 0) + (cur.permBonusStats?.luk ?? 0);
    const caught = rollFishingCatch({
      spotId,
      rodRank,
      baitId: mode === 'bait' ? baitId : null,
      lureId: mode === 'lure' ? lureId : null,
      luk: lukTotal,
      manualBonus,
    });

    const usedCritCheat = (cur.systemState.cheatHundredCritCharges ?? 0) > 0;
    if (usedCritCheat) {
      caught.fishItem.quantity = 5;
    }

    get().addItemToInventory(caught.fishItem);
    const bonuses: string[] = usedCritCheat ? ['HACK x5 Cá'] : [];
    if (caught.bonusMaterialId) {
      const mat = createStaticItem(caught.bonusMaterialId, 1);
      get().addItemToInventory(mat);
      bonuses.push(mat.name);
    }
    if (caught.bonusChestRank) {
      const ch = createStaticItem(`chest_${caught.bonusChestRank}`, 1);
      get().addItemToInventory(ch);
      bonuses.push(ch.name);
    }

    get().updateCharacter((c) => {
      const prev = c.fishing ?? { rodRank: 'F' as RankTier, totalCatches: 0, caughtSpecies: [] };
      const isNewRecord = !prev.biggestFishKg || caught.weightKg > prev.biggestFishKg;
      const caughtSpecies = prev.caughtSpecies.includes(caught.species.id)
        ? prev.caughtSpecies
        : [...prev.caughtSpecies, caught.species.id];
      return {
        ...c,
        exp: c.exp + scaleActivityExp((16 + caught.species.rank.length * 6) * (usedCritCheat ? 5 : 1), c.level),
        fishing: {
          ...prev,
          rodRank: prev.rodRank,
          totalCatches: prev.totalCatches + 1,
          biggestFishName: isNewRecord ? caught.species.name : prev.biggestFishName,
          biggestFishKg: isNewRecord ? caught.weightKg : prev.biggestFishKg,
          caughtSpecies,
        },
        systemState: usedCritCheat
          ? { ...c.systemState, cheatHundredCritCharges: Math.max(0, (c.systemState.cheatHundredCritCharges ?? 0) - 1) }
          : c.systemState,
      };
    });

    sfx.playCaptureSuccess();
    get().progressGuildQuests('catch_fish', 1);
    get().completeTutorialStep('tut_farm_fish');
    const officialPrice = getSystemOfficialPrice(caught.fishItem);
    const bonusText = bonuses.length > 0 ? `+ ${bonuses.join(', ')}` : undefined;
    get().pushToast(
      `Câu trúng [${caught.species.rank}] ${caught.fishItem.name}`,
      `Giá niêm yết: ${officialPrice} LT${bonusText ? ` · ${bonusText}` : ''}`,
      'loot'
    );

    return {
      fishItem: caught.fishItem,
      fishName: caught.fishItem.name,
      rank: caught.species.rank,
      weightKg: caught.weightKg,
      officialPrice,
      bonusText,
      lureRemaining,
    };
  },

  upgradeFishingRod: () => {
    const cur = get().character;
    if (!cur) return;
    if (get().countTemplateInInventory('tool_fishing_rod') < 1 && (cur.fishing?.rodRank ?? 'F') === 'F') {
      get().pushToast('Chưa có Cần Câu Trúc', 'Hãy mua Cần Câu Trúc (65 LT) trước khi nâng cấp.', 'warn');
      return;
    }
    const curRank: RankTier = cur.fishing?.rodRank ?? 'F';
    const nextRod = getNextFishingRod(curRank);
    if (!nextRod) {
      get().pushToast('Cần Câu Cực Hạn', 'Bạn đã sở hữu Cần Câu Khương Tử Nha SSS!', 'system');
      return;
    }
    for (const reqMat of nextRod.upgradeMaterials) {
      if (get().countTemplateInInventory(reqMat.templateId) < reqMat.count) {
        get().pushToast('Thiếu nguyên liệu nâng cấp cần', `Cần ${reqMat.count}x ${reqMat.name}`, 'warn');
        return;
      }
    }
    if (!get().spendGold(getStrictCraftFee(nextRod.upgradeGold), `Nâng cấp ${nextRod.name}`)) return;
    for (const reqMat of nextRod.upgradeMaterials) {
      get().consumeTemplateFromInventory(reqMat.templateId, reqMat.count);
    }

    const rodInfo = getRodForRank(nextRod.rank);
    get().updateCharacter((c) => ({
      ...c,
      fishing: {
        ...(c.fishing ?? { totalCatches: 0, caughtSpecies: [] }),
        rodRank: rodInfo.rank,
      },
    }));
    sfx.playLevelUp();
    get().pushToast(`Nâng Cần Câu → [${rodInfo.rank}]!`, `${rodInfo.name} (+${rodInfo.luckBonus} May Mắn)`, 'system');
  },

  brewAlchemyRecipe: (recipeId) => {
    const cur = get().character;
    if (!cur) return null;
    const rec = ALCHEMY_RECIPE_MAP[recipeId];
    if (!rec) return null;
    const isAdminBypass = get().authUser?.role === 'admin' && get().adminBypassGates;
    if (rec.minAlchemyLevel >= 2 && !isAdminBypass) {
      const hasProf = cur.unlockedProfessions?.includes('alchemist');
      const chk = checkProfessionRequirement(cur, 'alchemist');
      if (!hasProf && !chk.ok) {
        const missStr = chk.missing.map((m) => `${STAT_META[m.stat].short} ${m.current}/${m.required}`).join(', ');
        get().pushToast(
          '⚗️ Đan Phương Cao Cần Nghề Dược Sư!',
          `Yêu cầu chỉ số gốc: ${missStr}. Mở [I] → Danh Hiệu & Nghề để nhậm chức!`,
          'warn'
        );
        return null;
      }
    }

    const curProf = cur.profession ?? createInitialProfessionState();
    if (curProf.alchemyLevel < rec.minAlchemyLevel) {
      get().pushToast('Chưa đủ cấp nghề Dược Sư', `Cần Dược Sư Lv.${rec.minAlchemyLevel}!`, 'warn');
      return null;
    }
    for (const ing of rec.ingredients) {
      if (get().countTemplateInInventory(ing.templateId) < ing.count) {
        get().pushToast('Thiếu nguyên liệu luyện dược', `Cần ${ing.count}x ${ing.name}`, 'warn');
        return null;
      }
    }
    if (!get().spendGold(getStrictCraftFee(rec.goldCost), `Điều chế ${rec.name}`)) return null;
    for (const ing of rec.ingredients) {
      get().consumeTemplateFromInventory(ing.templateId, ing.count);
    }

    const intTotal = cur.baseStats.int + (cur.allocatedStats?.int ?? 0) + (cur.permBonusStats?.int ?? 0);
    const lukTotal = cur.baseStats.luk + (cur.allocatedStats?.luk ?? 0) + (cur.permBonusStats?.luk ?? 0);
    const quality = rollAlchemyQuality(curProf.alchemyLevel, intTotal, lukTotal);
    const totalQty = rec.baseQty + quality.bonusQty;

    const crafted = createStaticItem(rec.outputTemplateId, totalQty);
    if (quality.mult !== 1) {
      crafted.name = `${crafted.name} [${quality.label}]`;
      crafted.effect = {
        ...(crafted.effect ?? {}),
        healHp: crafted.effect?.healHp ? Math.round(crafted.effect.healHp * quality.mult) : undefined,
        healMp: crafted.effect?.healMp ? Math.round(crafted.effect.healMp * quality.mult) : undefined,
        restoreHunger: crafted.effect?.restoreHunger ? Math.min(100, Math.round(crafted.effect.restoreHunger * quality.mult)) : undefined,
        restoreThirst: crafted.effect?.restoreThirst ? Math.min(100, Math.round(crafted.effect.restoreThirst * quality.mult)) : undefined,
        qualityLabel: quality.label,
      };
    }
    get().addItemToInventory(crafted);

    const profRes = grantAlchemyExp(curProf, rec.expGain, rec.branch === 'pill');
    get().updateCharacter((c) => ({
      ...c,
      profession: profRes.next,
    }));
    get().progressSystemMission('craft', 1);
    get().progressStory('brew_alchemy', 1);
    get().progressGuildQuests('brew_alchemy', 1);
    get().completeTutorialStep('tut_survival_alchemy');
    if (profRes.next.totalBrewed >= 5) {
      get().triggerHiddenQuest('hq_alchemy_maniac');
    }

    sfx.playHarvest();
    if (profRes.leveledUp) {
      sfx.playLevelUp();
      get().pushToast(
        `THĂNG CẤP NGHỀ DƯỢC SƯ Lv.${profRes.next.alchemyLevel}!`,
        `Đạt bậc [${profRes.next.alchemyRank}] • Phẩm chất luyện đan cao hơn!`,
        'system'
      );
    } else {
      get().pushToast(
        `Luyện Thành ${totalQty}x ${rec.name}!`,
        `Phẩm chất: ${quality.label} (+${rec.expGain} EXP Dược Sư)`,
        'loot'
      );
    }

    return {
      itemName: crafted.name,
      qty: totalQty,
      qualityLabel: quality.label,
      qualityColor: quality.color,
      alchemyLevel: profRes.next.alchemyLevel,
      leveledUp: profRes.leveledUp,
    };
  },

  buyWorldMap: (mapItemId) => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || !derived) return;
    const def = WORLD_MAP_BY_ID[mapItemId];
    if (!def) return;

    if (def.zone !== 'treasure' && def.zone !== 'all' && cur.unlockedMaps?.includes(def.zone)) {
      get().pushToast('Đã Tích Hợp', `${def.name} đã có trong Hệ Thống rồi!`, 'system');
      return;
    }

    const mktProx = canAccessWorldService('market', get().nearbyInteraction, get().adminGodMode);
    if (!mktProx.allowed) {
      get().pushToast('🔒 Cần Gặp Thương Hội!', mktProx.reason ?? 'Hãy tới NPC Thương Hội [F] để mua Bản Đồ.', 'warn');
      return;
    }
    const finalPrice = getNpcBuyPrice(def.price, derived.tradeBuyMult);
    if (!get().spendGold(finalPrice, `Mua ${def.name}`)) return;

    if (def.zone === 'treasure') {
      const z = cur.currentZone;
      const zoneDef = ZONES[z];
      const tx = Math.round(350 + Math.random() * (Math.max(900, zoneDef.width) - 700));
      const ty = Math.round(320 + Math.random() * (Math.max(800, zoneDef.height) - 640));
      get().updateCharacter((c) => ({
        ...c,
        activeTreasureMarker: { zone: z, x: tx, y: ty, label: 'Kho Báu Cổ Đại' },
      }));
      sfx.playSystemDing();
      get().pushToast('🧭 Đã Kích Hoạt Tàng Bảo Đồ!', `Dấu ❌ Kho Báu đã hiện tại ${zoneDef.name}!`, 'system');
      return;
    }

    const zonesToAdd = def.zone === 'all' ? OPEN_WORLD_ZONE_IDS : [def.zone];
    get().updateCharacter((c) => ({
      ...c,
      unlockedMaps: Array.from(new Set([...(c.unlockedMaps ?? []), ...zonesToAdd])),
    }));
    get().progressStory('buy_map', 1);
    get().completeTutorialStep('tut_market_map');
    if ((get().character?.unlockedMaps?.length ?? 0) >= 3) {
      get().triggerHiddenQuest('hq_cartographer');
    }
    sfx.playSystemDing();
    get().pushToast('🗺️ Đã Tích Hợp Bản Đồ!', `${def.name} đã mở khóa toàn bộ đường mòn & thành trì trên Minimap!`, 'system');
  },

  progressStory: (type, amount = 1, realm) => {
    const cur = get().character;
    if (!cur?.story) return;
    const res = advanceStoryProgress(cur.story, type, amount, realm);
    if (res.next === cur.story) return;
    get().updateCharacter((c) => ({ ...c, story: res.next }));
    if (res.chapterJustCompletedTitle) {
      sfx.playSystemDing();
      get().pushToast(
        `📖 Hoàn Thành ${res.chapterJustCompletedTitle}!`,
        `Mở [H] → Cốt Truyện Riêng để chọn nhánh phần thưởng!`,
        'system'
      );
    }
  },

  claimStoryChoice: (chapterIndex, choiceId) => {
    const cur = get().character;
    if (!cur?.story) return;
    const ch = cur.story.chapters[chapterIndex];
    if (!ch || !ch.completed || ch.chosenOptionId) return;
    const choice = ch.choices.find((opt) => opt.id === choiceId);
    if (!choice) return;

    if (choice.rewardGold) {
      get().grantGold(scaleStrictGoldReward(choice.rewardGold, 'quest'), ch.title);
    }
    if (choice.rewardItemId) {
      get().addItemToInventory(createStaticItem(choice.rewardItemId, 1));
    }

    get().updateCharacter((c) => {
      if (!c.story) return c;
      const perm = { ...c.permBonusStats };
      if (choice.rewardPermStat) {
        for (const [k, v] of Object.entries(choice.rewardPermStat)) {
          perm[k as StatKey] = (perm[k as StatKey] ?? 0) + (v ?? 0);
        }
      }
      const nextMaps =
        choice.rewardMapZone && !c.unlockedMaps?.includes(choice.rewardMapZone)
          ? [...(c.unlockedMaps ?? []), choice.rewardMapZone]
          : c.unlockedMaps ?? [];
      const chapters = c.story.chapters.map((item, idx) =>
        idx === chapterIndex ? { ...item, chosenOptionId: choice.id } : item
      );
      const nextIdx = Math.min(chapters.length - 1, chapterIndex + 1);
      return {
        ...c,
        permBonusStats: perm,
        unlockedMaps: nextMaps,
        story: {
          ...c.story,
          title: choice.titleGrant ?? c.story.title,
          currentChapter: chapterIndex < chapters.length - 1 ? nextIdx : c.story.currentChapter,
          chapters,
          journal: [...c.story.journal, `★ [${ch.title}] Chọn "${choice.label}" → ${choice.rewardSummary}`],
        },
      };
    });
    sfx.playLevelUp();
    get().pushToast('📖 Cốt Truyện Tiến Triển!', `${choice.label}: ${choice.rewardSummary}`, 'system');
  },

  sellToSystemFixed: (uid, qty = 1) => {
    const cur = get().character;
    if (!cur) return;
    const item = cur.inventory.find((i) => i.uid === uid);
    if (!item) return;
    const sellQty = Math.min(item.quantity, Math.max(1, qty));
    const unitPrice = getSystemOfficialPrice(item);
    const { net, tax } = getSystemSellAfterTax(unitPrice * sellQty);
    if (get().removeItemFromInventory(uid, sellQty)) {
      const gained = get().grantGold(net, `Bán Niêm Yết ${item.name}`);
      get().completeTutorialStep('tut_market_map');
      sfx.playTrade();
      get().pushToast('Bán Hệ Thống (Giá Niêm Yết)', `+${gained.toLocaleString()} LT cho ${sellQty}x ${item.name} (-${tax} LT thuế 15%)`, 'loot');
    }
  },

  sellAllByCategoryToSystem: (category) => {
    const cur = get().character;
    if (!cur) return;
    const matches = cur.inventory.filter((i) => i.category === category);
    if (matches.length === 0) {
      get().pushToast('Không có hàng', category === 'fish' ? 'Túi chưa có cá để bán.' : 'Túi chưa có nông sản/quả.', 'warn');
      return;
    }
    let totalGold = 0;
    let totalCount = 0;
    for (const it of matches) {
      totalGold += getSystemOfficialPrice(it) * it.quantity;
      totalCount += it.quantity;
    }
    get().updateCharacter((c) => ({
      ...c,
      inventory: c.inventory.filter((i) => i.category !== category),
    }));
    const taxed = getSystemSellAfterTax(totalGold);
    const gained = get().grantGold(taxed.net, 'Bán Sỉ Hệ Thống');
    sfx.playTrade();
    get().pushToast(
      `Bán Hết ${category === 'fish' ? 'Cá' : 'Nông Sản'} (Giá Niêm Yết)!`,
      `Đã bán ${totalCount} món → +${gained.toLocaleString()} LT (-${taxed.tax} LT thuế 15%)`,
      'loot'
    );
  },

  sellToBlackMarket: (uid, qty, mult) => {
    const cur = get().character;
    if (!cur) return null;
    const item = cur.inventory.find((i) => i.uid === uid);
    if (!item) return null;
    const sellQty = Math.min(item.quantity, Math.max(1, qty));
    const isHot = mult > 1.05;
    const unitPrice = getBlackMarketSellUnitPrice(item, isHot, isHot ? mult : 1.0);
    const net = Math.max(1, unitPrice * sellQty);

    if (!get().removeItemFromInventory(uid, sellQty)) return null;

    const goldEarned = get().grantGold(net, 'Bán Chợ Đen (0% thuế)');
    sfx.playTrade();
    get().pushToast(
      `Bán Chợ Đen (0% chênh lệch)`,
      `Bán ${sellQty}x ${item.name} → +${goldEarned.toLocaleString()} LT`,
      'loot'
    );
    get().triggerHiddenQuest('hq_black_market_smuggler');

    return {
      caught: false,
      goldEarned,
      roll: 20,
      needed: 0,
      fine: 0,
      itemName: item.name,
    };
  },

  buyBlackMarketOffer: (offer) => {
    const cur = get().character;
    if (!cur) return;
    if (!get().spendGold(offer.price, `Mua lậu ${offer.name}`)) return;

    if (offer.kind === 'weapon' && offer.item) {
      const cloned: ItemInstance = {
        ...offer.item,
        uid: `bm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      };
      get().addItemToInventory(cloned);
    } else if (offer.templateId) {
      get().addItemToInventory(createStaticItem(offer.templateId, 1));
    }
    sfx.playSystemDing();
    get().pushToast('🕵️ Mua Hàng Lậu Thành Công!', `Đã nhận [${offer.name}] (-${offer.price} LT)`, 'loot');
  },

  enhanceEquipment: (uid) => {
    const cur = get().character;
    if (!cur) return;
    const item = cur.inventory.find((i) => i.uid === uid) || Object.values(cur.equipment).find((i) => i?.uid === uid);
    if (!item || item.category !== 'equipment') return;
    const curEnh = item.enhanceLevel ?? 0;
    if (curEnh >= 15) {
      get().pushToast('Cực Hạn +15', 'Trang bị đã đạt cường hóa tối đa +15!', 'warn');
      return;
    }

    const needEssence = 2 + Math.floor(curEnh * 0.75);
    const needGold = getStrictCraftFee(120 + curEnh * 95);
    const hasEssence = cur.systemState.enhanceEssence ?? 0;
    const hasCraftCheat = (cur.systemState.cheatGuaranteedCraftCharges ?? 0) > 0;
    if (!hasCraftCheat && hasEssence < needEssence) {
      get().pushToast('Thiếu Tinh Hoa Cường Hóa', `Cần ${needEssence} Tinh Hoa (rớt từ quái hoặc rã đồ).`, 'warn');
      return;
    }
    if (!get().spendGold(needGold, `Cường hóa +${curEnh + 1}`)) return;

    const successRate = hasCraftCheat
      ? 1.0
      : Math.max(0.18, 0.8 - curEnh * 0.065 + (cur.systemId === 'enhance' ? 0.14 : 0));
    const success = hasCraftCheat || Math.random() < successRate;
    const downgrade = !success && curEnh >= 4;
    const nextEnh = success ? curEnh + 1 : downgrade ? curEnh - 1 : curEnh;

    get().updateCharacter((c) => {
      const nextEq = { ...c.equipment };
      if (item.slot && nextEq[item.slot]?.uid === uid && (success || downgrade)) {
        nextEq[item.slot] = { ...nextEq[item.slot]!, enhanceLevel: nextEnh };
      }
      const nextInv = c.inventory.map((it) =>
        it.uid === uid && (success || downgrade) ? { ...it, enhanceLevel: nextEnh } : it
      );
      return {
        ...c,
        equipment: nextEq,
        inventory: nextInv,
        systemState: {
          ...c.systemState,
          enhanceEssence: hasCraftCheat
            ? c.systemState.enhanceEssence
            : Math.max(0, (c.systemState.enhanceEssence ?? 0) - needEssence),
          cheatGuaranteedCraftCharges: hasCraftCheat
            ? Math.max(0, (c.systemState.cheatGuaranteedCraftCharges ?? 0) - 1)
            : c.systemState.cheatGuaranteedCraftCharges,
        },
      };
    });

    if (success) {
      sfx.playLevelUp();
      get().pushToast(
        hasCraftCheat ? '⚡ HACK CƯỜNG HÓA 100%!' : 'Cường Hóa Thành Công!',
        `${item.name} đã lên +${nextEnh}!`,
        'system'
      );
    } else {
      sfx.playHit();
      get().pushToast(
        downgrade ? 'Cường Hóa Xịt & Rớt Cấp!' : 'Cường Hóa Xịt!',
        downgrade
          ? `${item.name} tụt xuống +${nextEnh}! Hãy dùng Hack Cường Hóa 100% để chống rớt.`
          : 'Tốn Tinh Hoa & Linh Thạch (từ +4 trở lên có nguy cơ rớt cấp).',
        'warn'
      );
    }
  },

  fuseEquipment: (uid1, uid2) => {
    const cur = get().character;
    if (!cur || uid1 === uid2) return;
    const i1 = cur.inventory.find((i) => i.uid === uid1);
    const i2 = cur.inventory.find((i) => i.uid === uid2);
    if (!i1 || !i2 || i1.category !== 'equipment' || i2.category !== 'equipment') return;
    if (!get().spendGold(getStrictCraftFee(260), 'Dung hợp trang bị')) return;

    get().removeItemFromInventory(uid1, 1);
    get().removeItemFromInventory(uid2, 1);

    const r1 = RARITY_ORDER.indexOf(i1.rarity);
    const r2 = RARITY_ORDER.indexOf(i2.rarity);
    const nextIdx = Math.min(RARITY_ORDER.length - 1, Math.max(r1, r2) + 1);
    const merged = generateRandomEquipment({
      level: cur.level + 1,
      slot: i1.slot,
      rarity: RARITY_ORDER[nextIdx],
      luk: cur.baseStats.luk + 10,
    });
    merged.affixes = [...(merged.affixes ?? []), ...(i1.affixes ?? []).slice(0, 1)];
    get().addItemToInventory(merged);
    sfx.playLevelUp();
    get().pushToast('Dung Hợp Thần Binh!', `Hợp nhất thành [${merged.name}]!`, 'system');
  },

  travelToZone: (zone, floor, opts) => {
    const cur = get().character;
    if (!cur) return;
    const isAdminBypass = Boolean(get().adminBypassGates && get().authUser?.role === 'admin');
    const god = get().adminGodMode;
    const access = checkZoneAccess(cur, zone, isAdminBypass);
    if (!access.allowed) {
      sfx.playHit();
      get().pushToast(access.gate?.gateTitle ?? 'Cổng Vùng Bị Phong Ấn!', access.reason, 'warn');
      return;
    }
    const zMin = ZONES[zone]?.minLevel ?? 1;
    if (!isAdminBypass && !god && cur.level < zMin) {
      sfx.playHit();
      get().pushToast('Chưa đủ cấp độ', `${ZONES[zone].name} yêu cầu tối thiểu Lv.${zMin} (hiện Lv.${cur.level}).`, 'warn');
      return;
    }
    const nextFloor = floor ?? (zone === 'rift' ? Math.max(1, cur.riftFloor) : 1);
    const baseFee = getTeleportFee(zone, nextFloor, ZONES[zone]?.baseThreat ?? 1);
    const fee =
      opts?.free || (opts?.fromPortal && zone === 'hub') ? 0 : opts?.fromPortal ? Math.round(baseFee * 0.4) : baseFee;
    if (fee > 0 && !god && !get().spendGold(fee, `Truyền tống tới ${ZONES[zone].name}`)) return;
    const mods = zone === 'rift' ? rollRiftModifiers(nextFloor) : [];
    set({
      riftModifiers: mods,
      zoneVisit: get().zoneVisit + 1,
      activeDungeon: zone === 'dungeon' ? get().activeDungeon : null,
      activeModal: null,
      fishingLocation: getFishingLocationForZone(zone),
    });
    get().updateCharacter((c) => ({
      ...c,
      currentZone: zone,
      riftFloor: nextFloor,
      bestRiftFloor: zone === 'rift' ? Math.max(c.bestRiftFloor, nextFloor) : c.bestRiftFloor,
    }));
    wsClient.send({ type: 'hub:move', zone, x: 500, y: 500, professions: cur.unlockedProfessions ?? [] });
    sfx.playDash();
    get().pushToast(
      ZONES[zone].name,
      zone === 'rift' ? `Tầng ${nextFloor} — ${mods.map((m) => m.name).join(' + ')}` : ZONES[zone].subtitle,
      'system'
    );
  },

  rerollOpenWorldSpawn: () => {
    const cur = get().character;
    if (!cur) return;
    if (!ZONES[cur.currentZone]?.isOpenWorld) {
      get().travelToZone('open_world');
      return;
    }
    set({
      worldSeed: get().worldSeed % 2147483647 + 1,
      activeModal: null,
    });
    sfx.playDash();
    try { localStorage.setItem('atlas:'+cur.id,String(get().worldSeed)); }
    catch { get().pushToast('Bản đồ tạm thời','Trình duyệt không cho lưu mã bản đồ.','warn'); }
    get().pushToast('Thế giới mới', 'Đã đổi địa hình, thành trì và bãi săn. Mã '+get().worldSeed, 'system');
  },

  enterDungeon: (rank) => {
    const cur = get().character;
    const dDef = DUNGEON_MAP[rank];
    if (!cur || !dDef) return;
    if (cur.level < dDef.minLevel) {
      get().pushToast('Chưa đủ cấp độ', `Dungeon Cấp ${rank} yêu cầu Cấp ${dDef.minLevel}!`, 'warn');
      return;
    }
    if (!get().adminGodMode) {
      if (!get().spendGold(getDungeonEntryFee(rank), `Vé vào Dungeon ${rank}`)) return;
    }

    const mods = [
      { name: 'Thường', hp: 1, atk: 1, gold: 1 },
      { name: 'Huyết Chiến (+20% ATK, x1.4 Vàng)', hp: 1, atk: 1.2, gold: 1.4 },
      { name: 'Kho Báu (x1.7 Vàng)', hp: 1.1, atk: 1, gold: 1.7 },
      { name: 'Bất Diệt (+30% HP, x1.5 Vàng)', hp: 1.3, atk: 1, gold: 1.5 },
    ];
    const mod = mods[Math.floor(Math.random() * mods.length)];

    set({
      activeModal: null,
      activeDungeon: {
        runId: Date.now(),
        rank,
        name: dDef.name,
        wave: 1,
        totalWaves: dDef.waves,
        cleared: false,
        chestClaimed: false,
        modifierName: mod.name,
        enemyHpMult: dDef.enemyHpMult * mod.hp,
        enemyAtkMult: dDef.enemyAtkMult * mod.atk,
        goldMult: mod.gold,
      },
    });
    get().updateCharacter((c) => ({ ...c, currentZone: 'dungeon' }));
    sfx.playSystemDing();
    get().pushToast(`DUNGEON CẤP ${rank}: ${dDef.name}`, `Biến số: ${mod.name} • Ải 1/${dDef.waves}`, 'system');
  },

  advanceDungeonWave: () => {
    const d = get().activeDungeon;
    if (!d || d.wave >= d.totalWaves) return;
    set({ activeDungeon: { ...d, wave: d.wave + 1 } });
  },

  claimDungeonBossChest: () => {
    const cur = get().character;
    const d = get().activeDungeon;
    if (!cur || !d || d.chestClaimed) return;
    const dDef = DUNGEON_MAP[d.rank];
    if (!dDef) return;

    const goldAmt = scaleStrictGoldReward(Math.round(dDef.rewardGold * d.goldMult), 'dungeon');
    const finalGold = get().grantGold(goldAmt, `Hoàn thành Dungeon ${d.rank}`);

    const mainChest = createStaticItem(`chest_${dDef.chestRank}`, 1);
    const stoneDrop = createStaticItem('mat_ngo_dao', d.rank === 'SSS' ? 3 : d.rank === 'S' || d.rank === 'A' ? 2 : 1);
    get().addItemToInventory(mainChest);
    get().addItemToInventory(stoneDrop);

    let bonusChestName = '';
    if (Math.random() < 0.45) {
      const bonus = createStaticItem(`chest_${dDef.bonusChestRank}`, 1);
      get().addItemToInventory(bonus);
      bonusChestName = ` + [${bonus.name}]`;
    }

    get().updateCharacter((c) => {
      const { level, exp, expToNext, gainedLevels } = applyExpGain(c.level, c.exp, c.expToNext, scaleActivityExp(dDef.rewardExp, c.level));
      return {
        ...c,
        level,
        exp,
        expToNext,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5 + (dDef.statPointBonus ?? 0),
        skillPoints: (c.skillPoints ?? 0) + gainedLevels,
        dungeonClears: {
          ...(c.dungeonClears ?? {}),
          [d.rank]: (c.dungeonClears?.[d.rank] ?? 0) + 1,
        },
      };
    });

    set({ activeDungeon: { ...d, cleared: true, chestClaimed: true } });
    get().progressSystemMission('dungeon', 1);
    get().progressGuildQuests('clear_dungeon', 1);
    sfx.playLevelUp();
    get().pushToast(
      `CHINH PHỤC DUNGEON ${d.rank}!`,
      `+${finalGold} LT, +[${mainChest.name}]${bonusChestName}, +${stoneDrop.quantity} Đá Ngộ Đạo${dDef.statPointBonus ? `, +${dDef.statPointBonus} Điểm Tự Do!` : '!'}`,
      'system'
    );
  },

  // === 24 SYSTEMS ACTIONS ===
  performSignIn: () => {
    const cur = get().character;
    if (!cur) return;
    const now = Date.now();
    const zoneKey = cur.currentZone === 'rift' ? `rift_${cur.riftFloor}` : cur.currentZone;
    const isNewZone = !cur.systemState.signedZones.includes(zoneKey);
    const cdLeft = Math.max(0, 45_000 - (now - cur.systemState.lastSignInAt));
    if (!isNewZone && cdLeft > 0) {
      get().pushToast('Chưa tới giờ Điểm Danh', `Chờ ${Math.ceil(cdLeft / 1000)}s hoặc sang Map/Tầng Bí Cảnh mới!`, 'warn');
      return;
    }

    const keys: StatKey[] = ['atk', 'def', 'int', 'agi', 'vit', 'luk', 'spi', 'cha'];
    const stat = keys[Math.floor(Math.random() * keys.length)];
    const val = isNewZone ? 4 : 2;
    const gold = isNewZone ? 70 : 35;
    const gear = isNewZone
      ? generateRandomEquipment({ level: cur.level, rarity: rollRarity(cur.baseStats.luk, 1) })
      : null;

    if (gear) get().addItemToInventory(gear);
    get().updateCharacter((c) => ({
      ...c,
      gold: c.gold + gold,
      permBonusStats: { ...c.permBonusStats, [stat]: (c.permBonusStats[stat] ?? 0) + val },
      systemState: {
        ...c.systemState,
        lastSignInAt: now,
        signInCount: (c.systemState.signInCount ?? 0) + 1,
        signedZones: isNewZone ? [...c.systemState.signedZones, zoneKey] : c.systemState.signedZones,
        gachaTickets: (c.systemState.gachaTickets ?? 0) + (isNewZone ? 1 : 0),
      },
    }));
    sfx.playSystemDing();
    get().pushToast(
      isNewZone ? `Đinh! Điểm Danh Khu Mới [${zoneKey}]!` : 'Đinh! Điểm Danh Thành Công!',
      `+${val} ${stat.toUpperCase()} vĩnh viễn, +${gold} Linh Thạch${gear ? `, +[${gear.name}]` : ''}`,
      'system'
    );
  },

  devourItem: (uid) => {
    const cur = get().character;
    if (!cur) return;
    const item = cur.inventory.find((i) => i.uid === uid);
    if (!item) return;
    get().removeItemFromInventory(uid, 1);
    const rIdx = RARITY_ORDER.indexOf(item.rarity);
    const gain = 1 + Math.floor(rIdx / 2);
    const keys: StatKey[] = ['atk', 'def', 'int', 'vit', 'spi'];
    const st = keys[Math.floor(Math.random() * keys.length)];
    get().updateCharacter((c) => ({
      ...c,
      permBonusStats: { ...c.permBonusStats, [st]: (c.permBonusStats[st] ?? 0) + gain },
      systemState: {
        ...c.systemState,
        devourCount: (c.systemState.devourCount ?? 0) + 1,
        enhanceEssence: (c.systemState.enhanceEssence ?? 0) + (item.category === 'equipment' ? 1 : 0),
      },
    }));
    sfx.playCast();
    get().pushToast('Đinh! Thôn Phệ Vật Phẩm!', `Nuốt [${item.name}] → +${gain} ${st.toUpperCase()} vĩnh viễn!`, 'system');
  },

  devourMonsterSouls: () => {
    const cur = get().character;
    if (!cur || (cur.systemState.devourEssence ?? 0) < 3) {
      get().pushToast('Chưa đủ Tinh Hồn', 'Hạ quái để thu thập ít nhất 3 Tinh Hồn Thôn Phệ!', 'warn');
      return;
    }
    const spend = cur.systemState.devourEssence;
    const gain = Math.max(1, Math.floor(spend / 3));
    const keys: StatKey[] = ['atk', 'def', 'int', 'agi', 'vit', 'spi'];
    const st = keys[Math.floor(Math.random() * keys.length)];
    get().updateCharacter((c) => ({
      ...c,
      permBonusStats: { ...c.permBonusStats, [st]: (c.permBonusStats[st] ?? 0) + gain },
      systemState: {
        ...c.systemState,
        devourEssence: 0,
        devourCount: (c.systemState.devourCount ?? 0) + spend,
      },
    }));
    sfx.playLevelUp();
    get().pushToast('Đinh! Luyện Hóa Tinh Hồn!', `Thôn phệ ${spend} Tinh Hồn → +${gain} ${st.toUpperCase()} vĩnh viễn!`, 'system');
  },

  spinSystemGacha: (times) => {
    const cur = get().character;
    if (!cur) return;
    if ((cur.systemState.gachaTickets ?? 0) < times) {
      get().pushToast('Thiếu Vé Quay', `Cần ${times} Vé Quay Vạn Giới!`, 'warn');
      return;
    }

    const summary: string[] = [];
    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        gachaTickets: c.systemState.gachaTickets - times,
        gachaSpins: (c.systemState.gachaSpins ?? 0) + times,
      },
    }));

    for (let i = 0; i < times; i++) {
      const r = Math.random();
      if (r < 0.28) {
        const gear = generateRandomEquipment({ level: cur.level + 1, rarity: rollRarity(cur.baseStats.luk + 15, 1) });
        get().addItemToInventory(gear);
        summary.push(gear.name);
      } else if (r < 0.5) {
        const locked = SKILLS.filter((s) => !get().character?.unlockedSkills.includes(s.id));
        if (locked.length > 0) {
          const sk = locked[Math.floor(Math.random() * locked.length)];
          get().unlockSkill(sk.id);
          summary.push(`Bí Kíp: ${sk.name}`);
        } else {
          const gold = 180;
          get().grantGold(gold, 'Gacha bù');
          summary.push(`+${gold} Linh Thạch`);
        }
      } else if (r < 0.72) {
        const elixir = createStaticItem(Math.random() < 0.25 ? 'pot_tay_tuy' : 'pot_dai_hoan', 1);
        get().addItemToInventory(elixir);
        summary.push(elixir.name);
      } else {
        const gold = 120 + Math.floor(Math.random() * 240);
        get().grantGold(gold, 'Gacha');
        summary.push(`+${gold} Linh Thạch`);
      }
    }
    sfx.playLevelUp();
    get().pushToast(`Đinh! Gacha ${times} Lần!`, summary.slice(0, 3).join(' • ') + (summary.length > 3 ? ` (+${summary.length - 3} món)` : ''), 'system');
  },

  breakthroughIdle: () => {
    const cur = get().character;
    if (!cur || (cur.systemState.idlePoints ?? 0) < 30) {
      get().pushToast('Chưa đủ Điểm Treo Máy', 'Cần tối thiểu 30 Điểm Tu Vi Treo Máy.', 'warn');
      return;
    }
    const pts = cur.systemState.idlePoints;
    const expGain = scaleActivityExp(pts * 0.6, cur.level);
    const statGain = Math.max(1, Math.min(20, Math.floor(pts / 30)));
    get().updateCharacter((c) => {
      const { level, exp, expToNext, gainedLevels } = applyExpGain(c.level, c.exp, c.expToNext, expGain);
      return {
        ...c,
        level,
        exp,
        expToNext,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5,
        skillPoints: (c.skillPoints ?? 0) + gainedLevels,
        permBonusStats: {
          ...c.permBonusStats,
          atk: (c.permBonusStats.atk ?? 0) + statGain,
          int: (c.permBonusStats.int ?? 0) + statGain,
          vit: (c.permBonusStats.vit ?? 0) + statGain,
        },
        systemState: { ...c.systemState, idlePoints: 0 },
      };
    });
    sfx.playLevelUp();
    get().pushToast('Nhất Kiện Đột Phá!', `+${expGain} EXP & +${statGain} ATK/INT/VIT vĩnh viễn!`, 'system');
  },

  triggerLifeSim: () => {
    const cur = get().character;
    if (!cur) return;
    if (!get().spendGold(80, 'Mô Phỏng Nhân Sinh 10 Năm')) return;
    const sim = runLifeSimulation();
    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        lifeSimCount: (c.systemState.lifeSimCount ?? 0) + 1,
        pendingLifeSim: sim,
      },
    }));
    sfx.playSystemDing();
  },

  claimLifeSimReward: (rewardId) => {
    const cur = get().character;
    const sim = cur?.systemState.pendingLifeSim;
    if (!cur || !sim) return;
    const chosen = sim.rewards.find((r) => r.id === rewardId);
    if (!chosen) return;

    if (chosen.gold) get().grantGold(chosen.gold, 'Di sản Mô Phỏng');
    if (chosen.itemRarity) {
      const gear = generateRandomEquipment({ level: cur.level + 1, rarity: chosen.itemRarity, luk: cur.baseStats.luk });
      get().addItemToInventory(gear);
    }

    get().updateCharacter((c) => {
      const perm = { ...c.permBonusStats };
      if (chosen.statGain) {
        for (const [k, v] of Object.entries(chosen.statGain)) {
          perm[k as StatKey] = (perm[k as StatKey] ?? 0) + (v ?? 0);
        }
      }
      return {
        ...c,
        exp: c.exp + scaleActivityExp(chosen.exp ?? 0, c.level),
        permBonusStats: perm,
        systemState: { ...c.systemState, pendingLifeSim: null },
      };
    });
    sfx.playCardReveal();
    get().pushToast('Đã kế thừa từ Mô Phỏng!', chosen.title, 'system');
  },

  chooseGodOption: (optionId) => {
    const cur = get().character;
    const choice = cur?.systemState.pendingGodChoice;
    if (!cur || !choice) return;
    const opt = choice.options.find((o) => o.id === optionId);
    if (!opt) return;
    if (opt.rewardGold) get().grantGold(opt.rewardGold, 'Thần Cấp Lựa Chọn');
    get().updateCharacter((c) => {
      const perm = { ...c.permBonusStats };
      if (opt.rewardStat) {
        for (const [k, v] of Object.entries(opt.rewardStat)) {
          perm[k as StatKey] = (perm[k as StatKey] ?? 0) + (v ?? 0);
        }
      }
      return {
        ...c,
        exp: c.exp + scaleActivityExp(opt.rewardExp ?? 0, c.level),
        permBonusStats: perm,
        systemState: {
          ...c.systemState,
          gachaTickets: (c.systemState.gachaTickets ?? 0) + (opt.rewardTicket ?? 0),
          pendingGodChoice: null,
        },
      };
    });
    sfx.playSystemDing();
    get().pushToast('Đã hoàn thành Lựa Chọn!', opt.desc, 'system');
  },

  triggerNewGodChoice: () => {
    get().updateCharacter((c) => ({
      ...c,
      systemState: { ...c.systemState, pendingGodChoice: generateGodChoice() },
    }));
    sfx.playSystemDing();
  },

  rollFateDice: () => {
    const cur = get().character;
    if (!cur) return;
    const roll = 1 + Math.floor(Math.random() * 6);
    const now = Date.now();
    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        lastDiceRoll: roll,
        diceBuffUntil: now + (roll === 6 ? 12000 : 25000),
      },
    }));
    if (roll === 6) sfx.playSupremeCoin();
    else sfx.playCoinFlip();
    get().pushToast(
      `Xúc Xắc Vận Mệnh: ${roll} Nút!`,
      roll === 6
        ? 'TRẠNG THÁI THẦN THÁNH 12s (+50% toàn chỉ số & +50% Bạo Kích)!'
        : roll >= 4
          ? '+25% ATK & INT trong 25 giây!'
          : 'Hiệu ứng nhẹ — thử tung lại để tìm 6 nút!',
      'system'
    );
  },

  rerollStatCoinSystem: (stat) => {
    const cur = get().character;
    if (!cur) return;
    const roll = rollStatWithCoins(stat);
    get().updateCharacter((c) => ({
      ...c,
      baseStats: { ...c.baseStats, [stat]: Math.max(c.baseStats[stat], roll.total) },
      coinRolls: c.coinRolls.map((r) => (r.stat === stat ? roll : r)),
    }));
    sfx.playSupremeCoin();
    get().pushToast('Đổ Lại Đồng Xu!', `${stat.toUpperCase()} tung lại được ${roll.total} điểm!`, 'system');
  },

  raiseUndeadFromSouls: () => {
    const cur = get().character;
    if (!cur || (cur.systemState.undeadSouls ?? 0) < 1) return;
    sfx.playCast();
    get().pushToast('Vong Linh Đã Sẵn Sàng', 'Các Chiến Binh Xương tự động theo bảo vệ bạn ngoài map!', 'system');
  },

  claimChatGroupEnvelope: (entryId) => {
    const cur = get().character;
    if (!cur) return;
    const entry = cur.systemState.chatGroupFeed.find((e) => e.id === entryId);
    if (!entry?.redEnvelope || entry.redEnvelope.claimed) return;
    const env = entry.redEnvelope;

    get().grantGold(env.gold, 'Lì Xì Chat Group');
    get().updateCharacter((c) => {
      const perm = { ...c.permBonusStats };
      if (env.statKey && env.statVal) {
        perm[env.statKey] = (perm[env.statKey] ?? 0) + env.statVal;
      }
      return {
        ...c,
        permBonusStats: perm,
        systemState: {
          ...c.systemState,
          gachaTickets: (c.systemState.gachaTickets ?? 0) + (env.ticket ?? 0),
          chatGroupFeed: c.systemState.chatGroupFeed.map((item) =>
            item.id === entryId && item.redEnvelope
              ? { ...item, redEnvelope: { ...item.redEnvelope, claimed: true } }
              : item
          ),
        },
      };
    });
    sfx.playSystemDing();
    get().pushToast(
      'Giật Lì Xì Thành Công!',
      `+${env.gold} Linh Thạch${env.ticket ? `, +${env.ticket} Vé Gacha` : ''}${env.statKey ? `, +${env.statVal} ${env.statKey.toUpperCase()}` : ''}`,
      'system'
    );
  },

  refreshChatGroup: () => {
    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        chatGroupFeed: [generateChatGroupEntry(true), ...c.systemState.chatGroupFeed].slice(0, 12),
      },
    }));
    sfx.playSystemDing();
  },

  pickMutationOption: (mutId) => {
    const cur = get().character;
    const pending = cur?.systemState.pendingMutations;
    if (!cur || !pending) return;
    const chosen = pending.find((m) => m.id === mutId);
    if (!chosen) return;

    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        mutations: [...c.systemState.mutations, { id: chosen.id, name: chosen.name, effectKey: chosen.effectKey, value: chosen.value }],
        pendingMutations: null,
        mutationCharge: 0,
      },
    }));
    sfx.playLevelUp();
    get().pushToast('Đột Biến Thành Công!', `Đã dung hợp [${chosen.name}]: ${chosen.desc}`, 'system');
  },

  setActiveFormation: (mode) => {
    get().updateCharacter((c) => ({
      ...c,
      systemState: { ...c.systemState, activeFormation: mode },
    }));
    sfx.playCast();
  },

  buySecretShopItem: (idx) => {
    const cur = get().character;
    if (!cur) return;
    const key = `${cur.systemState.secretShopSeed}_${idx}`;
    if (cur.systemState.secretShopBoughtIds.includes(key)) return;
    const prices = [90, 160, 240];
    const price = prices[idx] ?? 150;
    if (!get().spendGold(price, 'Cửa Hàng Bí Mật Gian Thương')) return;

    if (idx === 0) get().addItemToInventory(createStaticItem('pot_dai_hoan', 2));
    else if (idx === 1) get().addItemToInventory(createStaticItem('orb_epic', 2));
    else get().addItemToInventory(generateRandomEquipment({ level: cur.level + 2, rarity: 'legendary', luk: 25 }));

    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        secretShopBoughtIds: [...c.systemState.secretShopBoughtIds, key],
      },
    }));
    sfx.playTrade();
  },

  buyVillainSkill: (skillId, cost) => {
    const cur = get().character;
    if (!cur) return;
    if ((cur.systemState.grievancePoints ?? 0) < cost) {
      get().pushToast('Thiếu Điểm Oán Niệm', `Cần ${cost} Oán Niệm.`, 'warn');
      return;
    }
    get().unlockSkill(skillId);
    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        grievancePoints: c.systemState.grievancePoints - cost,
      },
    }));
    sfx.playSystemDing();
    get().pushToast('Lĩnh Ngộ Cấm Thuật!', 'Đã mở khóa kỹ năng mới từ Kho Oán Niệm.', 'system');
  },

  upgradeTurretSystem: () => {
    const cur = get().character;
    if (!cur) return;
    const cost = 100 + (cur.systemState.turretLevel ?? 1) * 70;
    if (!get().spendGold(cost, 'Nâng cấp Tháp Pháo Hắc Khoa Kỹ')) return;
    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        turretLevel: (c.systemState.turretLevel ?? 1) + 1,
      },
    }));
    sfx.playForge();
  },

  progressSystemMission: (type, amount = 1) => {
    const cur = get().character;
    if (!cur) return;
    const def = SYSTEM_MAP[cur.systemId];
    if (!def || def.missionType !== type) return;
    const prev = cur.systemState.missionProgress ?? 0;
    if (prev >= def.missionTarget) return;
    const next = Math.min(def.missionTarget, prev + amount);
    get().updateCharacter((c) => ({
      ...c,
      systemState: { ...c.systemState, missionProgress: next },
    }));
    if (prev < def.missionTarget && next >= def.missionTarget) {
      sfx.playSystemDing();
      get().pushToast('Nhiệm Vụ Hệ Thống Hoàn Thành!', `Mở [H] để nhận Điểm Hệ Thống nâng cấp giảm Debuff!`, 'system');
    }
  },

  claimSystemMission: () => {
    const cur = get().character;
    if (!cur) return;
    const def = SYSTEM_MAP[cur.systemId];
    const prog = cur.systemState.missionProgress ?? 0;
    if (!def || prog < def.missionTarget) return;

    const doneCount = (cur.systemState.missionCompletedCount ?? 0) + 1;
    get().grantGold(140, 'Nhiệm Vụ Hệ Thống');
    get().addItemToInventory(createStaticItem('mat_ngo_dao', 1));
    if (doneCount % 2 === 0) {
      get().addItemToInventory(createStaticItem('chest_C', 1));
    }

    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        missionProgress: 0,
        missionCompletedCount: doneCount,
        systemPoints: (c.systemState.systemPoints ?? 0) + 25,
      },
    }));
    sfx.playLevelUp();
    get().pushToast('Hoàn Thành Nhiệm Vụ!', `+25 Điểm Hệ Thống, +140 LT, +1 Đá Ngộ Đạo${doneCount % 2 === 0 ? ' + Rương C!' : '!'}`, 'system');
  },

  upgradeSystemVersion: () => {
    const cur = get().character;
    if (!cur) return;
    const ver = cur.systemState.systemVersion ?? 1;
    if (ver >= 5) {
      get().pushToast('Hệ Thống Đạt v5.0', 'Toàn bộ Debuff đã được hóa giải 100%!', 'system');
      return;
    }
    const needSysPts = 40 * ver;
    const needGold = 180 * ver;
    const needStones = ver;
    if ((cur.systemState.systemPoints ?? 0) < needSysPts) {
      get().pushToast('Thiếu Điểm Hệ Thống', `Cần ${needSysPts} Điểm (làm Nhiệm Vụ Hệ Thống).`, 'warn');
      return;
    }
    if (get().countTemplateInInventory('mat_ngo_dao') < needStones) {
      get().pushToast('Thiếu Đá Ngộ Đạo', `Cần ${needStones} Đá Ngộ Đạo.`, 'warn');
      return;
    }
    if (!get().spendGold(needGold, `Nâng cấp Hệ Thống v${ver + 1}.0`)) return;
    get().consumeTemplateFromInventory('mat_ngo_dao', needStones);

    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        systemVersion: ver + 1,
        systemPoints: (c.systemState.systemPoints ?? 0) - needSysPts,
      },
    }));
    sfx.playLevelUp();
    get().pushToast(
      `HỆ THỐNG THĂNG CẤP v${ver + 1}.0!`,
      ver + 1 >= 5 ? 'Toàn bộ Debuff đã bị xóa bỏ hoàn toàn!' : `Đã giảm thêm 25% toàn bộ Debuff Hệ Thống!`,
      'system'
    );
  },

  borrowHellDebt: () => {
    const cur = get().character;
    if (!cur) return;
    sfx.playSystemDing();
    get().updateCharacter((c) => ({
      ...c,
      gold: c.gold + 400,
      buffs: [
        ...c.buffs.filter((b) => b.id !== 'hell_debt_buff'),
        { id: 'hell_debt_buff', name: 'Nợ Máu Bạo Phát', atkBonus: 35, critBonus: 0.15, expiresAt: Date.now() + 45000 },
      ],
      systemState: { ...c.systemState, debtBalance: (c.systemState.debtBalance ?? 0) + 500 },
    }));
    get().pushToast('Vay Nóng Âm Phủ!', '+400 LT & +35 ATK (45s). Nợ hiện tại tăng +500!', 'system');
  },

  repayHellDebt: () => {
    const cur = get().character;
    const debt = cur?.systemState.debtBalance ?? 0;
    if (!cur || debt <= 0) return;
    const pay = Math.min(debt, 500);
    if (!get().spendGold(pay, 'Trả Nợ Âm Phủ')) return;
    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        debtBalance: Math.max(0, (c.systemState.debtBalance ?? 0) - pay),
        systemPoints: (c.systemState.systemPoints ?? 0) + 20,
      },
    }));
    sfx.playTrade();
    get().pushToast('Trả Nợ Thành Công!', '+20 Điểm Hệ Thống!', 'system');
  },

  claimLivestreamDonate: () => {
    const cur = get().character;
    const viewers = cur?.systemState.viewers ?? 0;
    if (!cur || viewers < 10) {
      get().pushToast('Chưa đủ Người Xem', 'Hạ quái để kéo thêm người xem (tối thiểu 10)!', 'warn');
      return;
    }
    const earned = viewers * 3;
    get().grantGold(earned, 'Rút Donate Livestream');
    get().updateCharacter((c) => ({
      ...c,
      systemState: { ...c.systemState, viewers: 0, systemPoints: (c.systemState.systemPoints ?? 0) + 8 },
    }));
    sfx.playTrade();
    get().pushToast('Bão Donate!', `Quy đổi ${viewers} người xem → +${earned} LT & +8 Điểm Hệ Thống!`, 'loot');
  },

  claimWorldCreatorYield: () => {
    const cur = get().character;
    if (!cur) return;
    const now = Date.now();
    const cdLeft = Math.max(0, 45000 - (now - (cur.systemState.lastWorldYieldAt ?? 0)));
    if (cdLeft > 0) {
      get().pushToast('Tiểu Thế Giới đang tích tụ', `Chờ ${Math.ceil(cdLeft / 1000)}s nữa!`, 'warn');
      return;
    }
    get().grantGold(240, 'Sản Lượng Tiểu Thế Giới');
    get().addItemToInventory(createStaticItem('mat_ngo_dao', 1));
    get().addItemToInventory(createStaticItem('chest_B', 1));
    get().updateCharacter((c) => ({
      ...c,
      systemState: { ...c.systemState, lastWorldYieldAt: now },
    }));
    sfx.playLevelUp();
    get().pushToast('Thu Hoạch Tiểu Thế Giới!', '+240 LT, +1 Đá Ngộ Đạo & +1 Rương Cấp B!', 'system');
  },

  useStudyInsight: () => {
    const cur = get().character;
    if (!cur || cur.mp < 30) {
      get().pushToast('Thiếu MP', 'Cần 30 MP để Giải Đề Tăng Thuần Thục!', 'warn');
      return;
    }
    get().updateCharacter((c) => ({ ...c, mp: c.mp - 30 }));
    for (const sid of cur.equippedSkills) {
      get().gainSkillMastery(sid, 25);
    }
    sfx.playSystemDing();
    get().pushToast('Học Bá Đốn Ngộ!', '+25 Thuần Thục cho cả 4 kỹ năng Q/E/R/F!', 'system');
  },

  scavengeScrap: () => {
    const cur = get().character;
    if (!cur) return;
    if (!get().spendGold(40, 'Tái chế phế liệu')) return;
    const mats = ['mat_huyen_thiet', 'mat_quai_hach', 'mat_hoa_tinh', 'mat_ngo_dao', 'chest_D'];
    const picked = mats[Math.floor(Math.random() * mats.length)];
    const it = createStaticItem(picked, 1);
    get().addItemToInventory(it);
    sfx.playForge();
    get().pushToast('Tái Chế Thành Công!', `Thu được [${it.name}]!`, 'loot');
  },

  // === ONLINE / MARKET / PVP ===
  setNpcMarket: (m) => set({ npcMarket: m }),
  setBlackMarket: (bm) => set({ blackMarket: bm }),
  setOnlinePlayers: (p) => set({ onlinePlayers: p }),
  addChatMessage: (m) =>
    set((s) => ({
      worldChat: [...s.worldChat.slice(-45), m],
    })),
  setUnclaimedMailCount: (n) => set({ unclaimedMailCount: n }),
  setPvpQueued: (q) => set({ pvpQueued: q }),
  setIncomingInvite: (inv) => set({ incomingInvite: inv }),

  startShadowPvp: (opp) => {
    const cur = get().character;
    if (!cur) return;
    const oppDerived = computeDerivedStats(opp.state);
    set({
      activeModal: null,
      pvpResultBanner: null,
      activePvp: {
        mode: 'shadow',
        opponentName: opp.name,
        opponentSystemId: opp.systemId,
        opponentLevel: opp.level,
        opponentMaxHp: oppDerived.maxHp,
        opponentHp: oppDerived.maxHp,
        opponentPowerScore: opp.powerScore,
        opponentCloakColor: opp.state.avatar.cloakColor,
        opponentRating: opp.pvpRating,
        shadowState: opp.state,
      },
    });
    get().updateCharacter((c) => ({ ...c, currentZone: 'pvp_arena' }));
    sfx.playSystemDing();
  },

  startLivePvp: (session) => {
    set({
      activeModal: null,
      pvpQueued: false,
      incomingInvite: null,
      pvpResultBanner: null,
      activePvp: session,
    });
    get().updateCharacter((c) => ({ ...c, currentZone: 'pvp_arena' }));
    sfx.playSystemDing();
  },

  updateActivePvpRemote: (patch) =>
    set((s) => (s.activePvp ? { activePvp: { ...s.activePvp, ...patch } } : {})),

  endPvpSession: (won, text, newGold, newRating) => {
    set((s) => {
      const char = s.character;
      if (!char) return { activePvp: null, pvpResultBanner: { won, text } };
      const updatedChar: CharacterState = {
        ...char,
        gold: newGold ?? char.gold,
        pvpRating: newRating ?? char.pvpRating,
        currentZone: 'hub',
        hp: s.derived?.maxHp ?? char.hp,
        mp: s.derived?.maxMp ?? char.mp,
      };
      return {
        character: updatedChar,
        activePvp: null,
        pvpResultBanner: { won, text },
      };
    });
    if (won) sfx.playLevelUp();
    else sfx.playHit();
  },

  clearPvpResultBanner: () => set({ pvpResultBanner: null }),
  setAutosavePaused: (p) => set({ autosavePaused: p }),

  saveNow: async () => {
    const { character, autosavePaused } = get();
    if (!character || autosavePaused) return;
    const stamped: CharacterState = {
      ...character,
      systemState: {
        ...character.systemState,
        lastActiveAt: Date.now(),
      },
    };
    try {
      await api.saveCharacter(stamped.id, stamped);
    } catch {
      // ignore transient network error
    }
  },

  dismissOfflineSleepReport: () => set({ offlineSleepReport: null }),

  claimOfflineSleepReward: () => {
    const report = get().offlineSleepReport;
    const cur = get().character;
    const derived = get().derived;
    if (!report || !cur) {
      set({ offlineSleepReport: null });
      return;
    }

    const now = Date.now();
    get().updateCharacter((c) => {
      const { level, exp, expToNext, gainedLevels } = applyExpGain(c.level, c.exp, c.expToNext, report.expGain);
      const nextPerm = { ...c.permBonusStats };
      for (const [k, v] of Object.entries(report.statGains)) {
        nextPerm[k as StatKey] = (nextPerm[k as StatKey] ?? 0) + (v ?? 0);
      }
      return {
        ...c,
        level,
        exp,
        expToNext,
        gold: c.gold + report.goldGain,
        hp: derived?.maxHp ?? c.hp,
        mp: derived?.maxMp ?? c.mp,
        stamina: derived?.maxStamina ?? c.stamina,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5,
        skillPoints: (c.skillPoints ?? 0) + gainedLevels,
        permBonusStats: nextPerm,
        survival: c.survival
          ? { ...c.survival, hunger: Math.min(100, c.survival.hunger + 35), thirst: Math.min(100, c.survival.thirst + 35) }
          : undefined,
        systemState: {
          ...c.systemState,
          idlePoints: (c.systemState.idlePoints ?? 0) + report.idlePointsGain,
          isSleeping: false,
          lastActiveAt: now,
          totalSleepSec: (c.systemState.totalSleepSec ?? 0) + report.elapsedSec,
        },
      };
    });

    set({ offlineSleepReport: null });
    sfx.playLevelUp();
    get().pushToast(
      report.isSleepCheatSystem ? '🛌 Tỉnh Dậy Sau Giấc Ngủ Hack Cấp!' : '☀️ Đã Nghỉ Ngơi Hồi Phục!',
      `+${report.expGain.toLocaleString()} EXP, +${report.goldGain.toLocaleString()} LT${report.levelsEstimated > 0 ? ` (+${report.levelsEstimated} Cấp!)` : ''}`,
      'system'
    );
  },

  dismissDaySummaryReport: () => set({ daySummaryReport: null }),

  advanceToNextDay: (reason, isOutdoors = false) => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || cur.isDead || !derived) return;

    const now = Date.now();
    const curSurv = ensureCalendarSurvival(cur.survival);
    const nextCal = advanceCalendarDay(curSurv);
    const nextWeather = rollWeatherForSeason(nextCal.season);
    const seasonMeta = SEASON_META[nextCal.season];

    const isGodMode = Boolean(get().adminGodMode && get().authUser?.role === 'admin');
    const cheat = getSystemCheatConfig(cur.systemId, cur.level);
    const isSleepCheat = cheat.archetype === 'sleep_level';
    const isPassout = reason === 'passout' && !isGodMode && !isSleepCheat;

    const rescueFeeGold = isPassout && isOutdoors ? Math.min(1000, Math.floor(cur.gold * 0.1)) : 0;
    const returnedToHub = isPassout && isOutdoors && cur.currentZone !== 'hub';
    const hpRestoredPct = isPassout ? 60 : 100;
    const staminaRestoredPct = isPassout ? 50 : 100;

    let sleepCheatExp = 0;
    let sleepCheatGold = 0;
    if (isSleepCheat && reason !== 'afk_sleep') {
      sleepCheatExp = Math.round(cheat.sleepExpPerMin * 5);
      sleepCheatGold = Math.max(10, Math.round(cheat.sleepGoldPerMin * 1.2 * getIdleGoldScale(cur.level)));
    }

    let cropsMatured = 0;
    let cropsAutoWatered = 0;
    const overnightBonusMs = Math.round(120_000 * seasonMeta.farmGrowthMult);
    const nextPlots = cur.farm.plots.map((pl) => {
      if (!pl.seedId) return pl;
      if (pl.ready) return pl;
      let nextPlantedAt = pl.plantedAt;
      let ready: boolean = pl.ready;
      if (pl.watered) {
        nextPlantedAt = pl.plantedAt - overnightBonusMs;
        if (now >= nextPlantedAt + pl.growDurationMs) {
          ready = true;
          cropsMatured += 1;
        }
      }
      const nextWatered = !ready && nextWeather === 'Linh Vũ';
      if (nextWatered) cropsAutoWatered += 1;
      return {
        ...pl,
        plantedAt: nextPlantedAt,
        ready,
        watered: ready ? false : nextWatered,
      };
    });

    const prevLabel = formatCalendarDate(curSurv.dayOfSeason, curSurv.season, curSurv.year);
    const nextLabel = formatCalendarDate(nextCal.dayOfSeason, nextCal.season, nextCal.year);

    get().updateCharacter((c) => {
      const lv =
        sleepCheatExp > 0
          ? applyExpGain(c.level, c.exp, c.expToNext, sleepCheatExp)
          : { level: c.level, exp: c.exp, expToNext: c.expToNext, gainedLevels: 0 };
      const targetHp = Math.max(1, Math.round((derived.maxHp * hpRestoredPct) / 100));
      const targetMp = Math.max(1, Math.round((derived.maxMp * hpRestoredPct) / 100));
      const targetStamina = Math.max(1, Math.round((derived.maxStamina * staminaRestoredPct) / 100));
      return {
        ...c,
        level: lv.level,
        exp: lv.exp,
        expToNext: lv.expToNext,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + lv.gainedLevels * 5,
        skillPoints: (c.skillPoints ?? 0) + lv.gainedLevels,
        gold: Math.max(0, c.gold - rescueFeeGold + sleepCheatGold),
        hp: isPassout ? Math.min(derived.maxHp, Math.max(c.hp, targetHp)) : derived.maxHp,
        mp: isPassout ? Math.min(derived.maxMp, Math.max(c.mp, targetMp)) : derived.maxMp,
        stamina: isPassout ? Math.min(derived.maxStamina, Math.max(c.stamina, targetStamina)) : derived.maxStamina,
        currentZone: returnedToHub ? 'hub' : c.currentZone,
        survival: {
          ...curSurv,
          worldTimeMinutes: STARDEW_DAY_START_MIN,
          dayOfSeason: nextCal.dayOfSeason,
          season: nextCal.season,
          year: nextCal.year,
          totalDaysElapsed: nextCal.totalDaysElapsed,
          ailments: [],
          hunger: isPassout ? Math.max(curSurv.hunger, 65) : 100,
          thirst: isPassout ? Math.max(curSurv.thirst, 65) : 100,
          bodyTemp: 37 + seasonMeta.tempBias,
          fatigue: isPassout ? Math.max(25, Math.min(70, curSurv.fatigue * 0.55)) : 0,
          pain: isPassout ? Math.max(0, curSurv.pain - 20) : Math.max(0, curSurv.pain - 45),
          infectionLevel: isPassout ? curSurv.infectionLevel : Math.max(0, curSurv.infectionLevel - 15),
        },
        farm: {
          ...c.farm,
          weather: nextWeather,
          weatherChangedAt: now,
          plots: nextPlots,
        },
        systemState: {
          ...c.systemState,
          isSleeping: reason === 'afk_sleep' ? true : false,
          lastActiveAt: now,
        },
      };
    });

    if (reason === 'afk_sleep') {
      get().pushToast(
        `☀️ Bình Minh ${nextLabel}`,
        `Thời tiết hôm nay: ${nextWeather}${cropsMatured > 0 ? ` · ${cropsMatured} cây chín` : ''}`,
        'system'
      );
      get().saveNow();
      return;
    }

    if (isPassout) {
      sfx.playHit();
    } else {
      get().completeTutorialStep('tut_rest_graduate');
      sfx.playDawnChime();
      sfx.playHarvest();
    }

    set({
      activeModal: null,
      daySummaryReport: {
        reason: isPassout ? 'passout' : 'sleep',
        prevLabel,
        nextLabel,
        seasonChanged: nextCal.seasonChanged,
        yearChanged: nextCal.yearChanged,
        nextSeason: nextCal.season,
        nextWeather,
        hpRestoredPct,
        staminaRestoredPct,
        rescueFeeGold,
        returnedToHub,
        cropsMatured,
        cropsAutoWatered,
        sleepCheatExp,
        sleepCheatGold,
      },
    });
    get().saveNow();
  },

  sleepUntilNextMorning: (inSafeZone) => {
    const cur = get().character;
    if (!cur || cur.isDead) return;
    const curSurv = ensureCalendarSurvival(cur.survival);
    const isGodMode = Boolean(get().adminGodMode && get().authUser?.role === 'admin');
    if (!inSafeZone && curSurv.worldTimeMinutes < STARDEW_SUNSET_START_MIN && !isGodMode) {
      get().pushToast(
        '☀️ Chưa Tới Giờ Nghỉ Đêm',
        'Ở ngoài hoang dã bạn có thể dựng trại ngủ qua đêm từ 18:00 trở đi, hoặc về Thành Trì để nghỉ bất cứ lúc nào.',
        'warn'
      );
      return;
    }
    get().advanceToNextDay('sleep', !inSafeZone);
  },

  toggleSleepMode: (force) => {
    const cur = get().character;
    if (!cur || cur.isDead) return;
    const prev = Boolean(cur.systemState?.isSleeping);
    const next = typeof force === 'boolean' ? force : !prev;
    if (prev === next) return;
    const now = Date.now();
    get().updateCharacter((c) => ({
      ...c,
      systemState: {
        ...c.systemState,
        isSleeping: next,
        sleepStartedAt: next ? now : c.systemState.sleepStartedAt,
        lastActiveAt: now,
      },
    }));
    const cheat = getSystemCheatConfig(cur.systemId, cur.level);
    if (next) {
      sfx.playSystemDing();
      get().pushToast(
        cheat.archetype === 'sleep_level' ? '🛌 Bật Chế Độ Nằm Ngủ Lên Cấp!' : '🛌 Bật Chế Độ Nghỉ Ngơi!',
        cheat.archetype === 'sleep_level'
          ? `Đang tự in ~${cheat.sleepExpPerMin} EXP/phút & hồi Sinh Tồn. (Tắt game đi ngủ vẫn nhận EXP thật!)`
          : 'Ngừng tụt đói/khát & hồi HP/MP/Thể Lực nhanh chóng.',
        'system'
      );
    } else if (typeof force !== 'boolean') {
      get().pushToast('☀️ Đã Thức Dậy', 'Tiếp tục hành tẩu Vạn Giới.', 'system');
    }
  },

  triggerSystemCheatAction: () => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || !derived || cur.isDead) return;
    const now = Date.now();
    const cheat = getSystemCheatConfig(cur.systemId, cur.level);
    const cdLeft = Math.max(0, (cur.systemState.cheatCooldownUntil ?? 0) - now);
    if (cdLeft > 0) {
      get().pushToast('⏳ Cheat Đang Hồi Chiêu', `Chờ ${Math.ceil(cdLeft / 1000)}s nữa để kích hoạt [${cheat.cheatBadge}].`, 'warn');
      return;
    }

    const cdEnd = now + cheat.activeCheatCooldownSec * 1000;
    const applyExp = (c: CharacterState, expGain: number) => applyExpGain(c.level, c.exp, c.expToNext, expGain);

    switch (cheat.archetype) {
      case 'sleep_level': {
        const expBurst = Math.round(cheat.sleepExpPerMin * 5);
        const goldBurst = scaleStrictGoldReward(Math.max(25, Math.round(cheat.sleepGoldPerMin * 2 * getIdleGoldScale(cur.level))), 'cheat');
        const statPool: StatKey[] = ['atk', 'int', 'vit', 'agi', 'spi'];
        const picked = statPool[Math.floor(Math.random() * statPool.length)];
        get().updateCharacter((c) => {
          const lv = applyExp(c, expBurst);
          return {
            ...c,
            level: lv.level,
            exp: lv.exp,
            expToNext: lv.expToNext,
            gold: c.gold + goldBurst,
            hp: Math.min(derived.maxHp, c.hp + Math.round(derived.maxHp * 0.4)),
            mp: Math.min(derived.maxMp, c.mp + Math.round(derived.maxMp * 0.4)),
            stamina: derived.maxStamina,
            unspentStatPoints: (c.unspentStatPoints ?? 0) + lv.gainedLevels * 5,
            skillPoints: (c.skillPoints ?? 0) + lv.gainedLevels,
            permBonusStats: { ...c.permBonusStats, [picked]: (c.permBonusStats[picked] ?? 0) + 1 },
            systemState: {
              ...c.systemState,
              cheatCooldownUntil: cdEnd,
              totalSleepSec: (c.systemState.totalSleepSec ?? 0) + 900,
              idlePoints: (c.systemState.idlePoints ?? 0) + 45,
            },
          };
        });
        get().pushToast('🛌 HACK NGỦ TRƯA TỨC THÌ!', `+${expBurst} EXP, +${goldBurst} LT, +1 ${picked.toUpperCase()} vĩnh viễn & hồi đầy Thể Lực!`, 'system');
        break;
      }
      case 'hundred_crit': {
        get().addItemToInventory(createStaticItem('ticket_gacha', 1));
        get().updateCharacter((c) => ({
          ...c,
          systemState: {
            ...c.systemState,
            cheatCooldownUntil: cdEnd,
            cheatHundredCritCharges: (c.systemState.cheatHundredCritCharges ?? 0) + 3,
          },
        }));
        get().pushToast('💥 BẬT HACK BÁCH BỘI x10–x50!', '+3 lượt Nhân Hệ Số Phần Thưởng + 1 Vé Quay Vạn Giới!', 'system');
        break;
      }
      case 'money_cheat': {
        if (cur.gold >= 250) {
          const spend = 250;
          const expGain = Math.round(getStandardKillExp(cur.level) * 15);
          get().updateCharacter((c) => {
            const lv = applyExp(c, expGain);
            return {
              ...c,
              gold: c.gold - spend + (c.systemId === 'tycoon' ? 60 : 0),
              level: lv.level,
              exp: lv.exp,
              expToNext: lv.expToNext,
              unspentStatPoints: (c.unspentStatPoints ?? 0) + lv.gainedLevels * 5,
              skillPoints: (c.skillPoints ?? 0) + lv.gainedLevels,
              permBonusStats: {
                ...c.permBonusStats,
                atk: (c.permBonusStats.atk ?? 0) + 1,
                int: (c.permBonusStats.int ?? 0) + 1,
                vit: (c.permBonusStats.vit ?? 0) + 1,
              },
              systemState: { ...c.systemState, cheatCooldownUntil: cdEnd, totalGoldSpent: (c.systemState.totalGoldSpent ?? 0) + spend },
            };
          });
          get().pushToast('💎 PAY-TO-WIN THÀNH CÔNG!', `Nạp 250 LT → +${expGain} EXP & +1 ATK/INT/VIT vĩnh viễn!`, 'system');
        } else if (cur.gold >= 80) {
          get().pushToast('💎 Chưa Đủ 250 LT', `Cần 250 LT để mua sức mạnh (hiện có ${cur.gold} LT). Cứu trợ chỉ cấp khi dưới 80 LT.`, 'warn');
          return;
        } else {
          get().updateCharacter((c) => ({
            ...c,
            gold: c.gold + 65,
            systemState: { ...c.systemState, cheatCooldownUntil: cdEnd },
          }));
          get().pushToast('💸 CỨU TRỢ KHẨN CẤP!', 'Túi dưới 80 LT → Hệ Thống cấp +65 Linh Thạch sinh tồn.', 'system');
        }
        break;
      }
      case 'signin_cheat': {
        get().addItemToInventory(createStaticItem('food_ration', 2));
        get().addItemToInventory(createStaticItem('water_flask', 2));
        get().addItemToInventory(createStaticItem('pot_hp_small', 1));
        const keys: StatKey[] = ['atk', 'def', 'int', 'vit', 'luk'];
        const st = keys[Math.floor(Math.random() * keys.length)];
        const goldGift = 35 + cur.level * 5;
        get().updateCharacter((c) => ({
          ...c,
          gold: c.gold + goldGift,
          permBonusStats: { ...c.permBonusStats, [st]: (c.permBonusStats[st] ?? 0) + 2 },
          systemState: { ...c.systemState, cheatCooldownUntil: cdEnd },
        }));
        get().pushToast('📍 ĐIỂM DANH LẬU ĐỒ!', `+${goldGift} LT, +2 ${st.toUpperCase()} vĩnh viễn, +2 Lương Khô, +2 Bình Nước & Thuốc!`, 'system');
        break;
      }
      case 'devour_cheat': {
        get().updateCharacter((c) => ({
          ...c,
          hp: Math.min(derived.maxHp, c.hp + Math.round(derived.maxHp * 0.45)),
          permBonusStats: {
            ...c.permBonusStats,
            atk: (c.permBonusStats.atk ?? 0) + 1,
            vit: (c.permBonusStats.vit ?? 0) + 1,
            int: (c.permBonusStats.int ?? 0) + 1,
          },
          survival: c.survival ? { ...c.survival, hunger: 100, thirst: 100 } : undefined,
          systemState: { ...c.systemState, cheatCooldownUntil: cdEnd, devourCount: (c.systemState.devourCount ?? 0) + 1 },
        }));
        get().pushToast('🩸 THÔN PHỆ LINH KHÍ!', '+1 ATK/VIT/INT vĩnh viễn, đầy 100% No/Khát & hồi 45% Máu!', 'system');
        break;
      }
      case 'craft_cheat': {
        const nowTick = Date.now();
        get().updateCharacter((c) => ({
          ...c,
          farm: {
            ...c.farm,
            plots: c.farm.plots.map((pl) =>
              pl.seedId ? { ...pl, watered: true, ready: true, plantedAt: nowTick - pl.growDurationMs - 100 } : pl
            ),
          },
          systemState: {
            ...c.systemState,
            cheatCooldownUntil: cdEnd,
            enhanceEssence: (c.systemState.enhanceEssence ?? 0) + 2,
            cheatGuaranteedCraftCharges: (c.systemState.cheatGuaranteedCraftCharges ?? 0) + 3,
          },
        }));
        get().pushToast('⚒️ HACK 100% RÈN & NÔNG TRẠI!', '+3 lượt Cường Hóa 100% thành công, +2 Tinh Hoa & ép chín toàn bộ ruộng!', 'system');
        break;
      }
      case 'time_sim_cheat': {
        const simExp = Math.round(getStandardKillExp(cur.level) * 12);
        get().updateCharacter((c) => {
          const lv = applyExp(c, simExp);
          return {
            ...c,
            level: lv.level,
            exp: lv.exp,
            expToNext: lv.expToNext,
            hp: Math.min(derived.maxHp, c.hp + Math.round(derived.maxHp * 0.8)),
            mp: Math.min(derived.maxMp, c.mp + Math.round(derived.maxMp * 0.8)),
            stamina: derived.maxStamina,
            unspentStatPoints: (c.unspentStatPoints ?? 0) + lv.gainedLevels * 5,
            skillPoints: (c.skillPoints ?? 0) + lv.gainedLevels,
            survival: {
              ...ensureCalendarSurvival(c.survival),
              ailments: [],
              worldTimeMinutes: STARDEW_DAY_START_MIN,
              hunger: Math.max(c.survival?.hunger ?? 100, 85),
              thirst: Math.max(c.survival?.thirst ?? 100, 85),
            },
            systemState: { ...c.systemState, cheatCooldownUntil: cdEnd, lifeSimCount: (c.systemState.lifeSimCount ?? 0) + 1 },
          };
        });
        window.dispatchEvent(new CustomEvent('vg:reset-skill-cds'));
        get().pushToast('⏳ BẺ CONG LUẬT LỆ!', 'Biến đêm thành ngày (06:00 SA), xóa sạch hồi chiêu + bệnh tật, hồi 80% HP/MP!', 'system');
        break;
      }
      case 'execute_cheat': {
        get().addItemToInventory(createStaticItem('orb_rare', 1));
        get().updateCharacter((c) => ({
          ...c,
          systemState: {
            ...c.systemState,
            cheatCooldownUntil: cdEnd,
            cheatExecuteCharges: (c.systemState.cheatExecuteCharges ?? 0) + 2,
          },
        }));
        get().pushToast('⚔️ NẠP HACK NHẤT ĐAO & BẮT 100%!', '+2 phát Xuyên Giáp 600% (hoặc ném cầu bắt 100%) + 1 Khốn Yêu Cầu!', 'system');
        break;
      }
      case 'survival_cheat':
      default: {
        get().addItemToInventory(createStaticItem('food_ration', 1));
        get().addItemToInventory(createStaticItem('water_flask', 1));
        get().updateCharacter((c) => ({
          ...c,
          gold: c.gold + 45,
          hp: derived.maxHp,
          mp: derived.maxMp,
          stamina: derived.maxStamina,
          survival: c.survival ? { ...c.survival, hunger: 100, thirst: 100, ailments: [] } : undefined,
          systemState: {
            ...c.systemState,
            cheatCooldownUntil: cdEnd,
            cheatNoHungerUntil: now + 180_000,
          },
        }));
        get().pushToast('🛡️ BẬT HACK BẤT TỬ SINH TỒN 3 PHÚT!', 'Khóa 0 tụt No/Khát, miễn độc 180s, hồi đầy 100% HP/MP/Thể Lực!', 'system');
        break;
      }
    }
    sfx.playSystemDing();
  },

  unlockSkillTreeNode: (nodeId) => {
    const cur = get().character;
    const node = SKILL_TREE_NODE_MAP[nodeId];
    if (!cur || !node) return;
    const prox = canAccessWorldService('mentor', get().nearbyInteraction, get().adminGodMode);
    if (!prox.allowed) {
      get().pushToast('🔒 Cần Lại Gần Sư Phụ!', prox.reason ?? 'Tìm NPC Sư Phụ Võ Đạo [F] để lĩnh ngộ Cây Kỹ Năng.', 'warn');
      return;
    }
    const owned = new Set(cur.skillTreeNodes ?? []);
    if (owned.has(nodeId)) return;
    const reqMet = node.requires.every((r) => owned.has(r));
    if (!reqMet) {
      get().pushToast('Chưa mở nút tiên quyết', 'Hãy mở khóa nút tầng trước trong nhánh này!', 'warn');
      return;
    }
    const curSp = cur.skillPoints ?? 0;
    if (curSp < node.costSp) {
      get().pushToast('Thiếu Điểm Kỹ Năng (SP)', `Cần ${node.costSp} SP (hiện có ${curSp} SP). Lên cấp để nhận thêm!`, 'warn');
      return;
    }
    get().updateCharacter((c) => ({
      ...c,
      skillPoints: Math.max(0, (c.skillPoints ?? 0) - node.costSp),
      skillTreeNodes: [...(c.skillTreeNodes ?? []), nodeId],
    }));
    if (node.unlockSkillId) {
      get().unlockSkill(node.unlockSkillId);
    }
    get().completeTutorialStep('tut_guild_skilltree');
    if ((get().character?.skillTreeNodes?.length ?? 0) >= 5) {
      get().triggerHiddenQuest('hq_skill_master');
    }
    sfx.playLevelUp();
    get().pushToast('🌳 Lĩnh Ngộ Cây Kỹ Năng!', `${node.name}: ${node.desc}`, 'system');
  },

  resetSkillTree: () => {
    const cur = get().character;
    if (!cur || !(cur.skillTreeNodes?.length)) return;
    const prox = canAccessWorldService('mentor', get().nearbyInteraction, get().adminGodMode);
    if (!prox.allowed) {
      get().pushToast('🔒 Cần Lại Gần Sư Phụ!', prox.reason ?? 'Tìm NPC Sư Phụ Võ Đạo [F] để tẩy tủy Cây Kỹ Năng.', 'warn');
      return;
    }
    const refund = cur.skillTreeNodes.reduce((sum, nid) => sum + (SKILL_TREE_NODE_MAP[nid]?.costSp ?? 1), 0);
    get().updateCharacter((c) => ({
      ...c,
      skillPoints: (c.skillPoints ?? 0) + refund,
      skillTreeNodes: [],
    }));
    sfx.playSystemDing();
    get().pushToast('Tẩy Tủy Cây Kỹ Năng', `Đã hoàn trả +${refund} SP để nâng lại nhánh mới!`, 'system');
  },

  toggleAdminGodMode: () => {
    if (get().authUser?.role !== 'admin') return;
    const next = !get().adminGodMode;
    set({ adminGodMode: next });
    get().pushToast('Admin God Mode', next ? 'BẬT: Bất tử, hồi full HP/MP/No/Khát, CD 0.15s!' : 'TẮT God Mode.', 'system');
  },

  toggleAdminBypassGates: () => {
    if (get().authUser?.role !== 'admin') return;
    const next = !get().adminBypassGates;
    set({ adminBypassGates: next });
    get().pushToast('Admin Bypass Vùng', next ? 'BẬT: Tự do vào mọi vùng cấm không cần Lệnh Bài!' : 'TẮT Bypass cổng vùng.', 'system');
  },

  clearPendingTeleport: () => set({ pendingTeleportCoords: null }),

  adminSetStats: (patch) => {
    if (get().authUser?.role !== 'admin') return;
    get().updateCharacter((c) => {
      const nextBase = { ...c.baseStats };
      if (patch.baseStats) {
        for (const k of STAT_KEYS) {
          if (typeof patch.baseStats[k] === 'number' && Number.isFinite(patch.baseStats[k])) {
            nextBase[k] = Math.max(1, Math.min(99999, Math.round(patch.baseStats[k]!)));
          }
        }
      }
      const nextRace = patch.raceId && RACES[patch.raceId] ? patch.raceId : c.raceId;
      const nextSys = patch.systemId && SYSTEM_MAP[patch.systemId] ? patch.systemId : c.systemId;
      const nextLevel =
        typeof patch.level === 'number' ? Math.max(1, Math.min(MAX_LEVEL, Math.round(patch.level))) : c.level;
      return {
        ...c,
        level: nextLevel,
        exp: typeof patch.level === 'number' && nextLevel !== c.level ? 0 : c.exp,
        expToNext: typeof patch.level === 'number' && nextLevel !== c.level ? getExpToNextForLevel(nextLevel) : c.expToNext,
        gold: typeof patch.gold === 'number' ? Math.max(0, Math.round(patch.gold)) : c.gold,
        skillPoints: typeof patch.skillPoints === 'number' ? Math.max(0, Math.round(patch.skillPoints)) : c.skillPoints,
        unspentStatPoints:
          typeof patch.unspentStatPoints === 'number'
            ? Math.max(0, Math.round(patch.unspentStatPoints))
            : c.unspentStatPoints,
        baseStats: nextBase,
        raceId: nextRace,
        systemId: nextSys,
        systemState: nextSys !== c.systemId ? { ...c.systemState, systemId: nextSys } : c.systemState,
      };
    });
    sfx.playSystemDing();
    get().pushToast('Admin Cập Nhật', 'Đã áp dụng thông số nhân vật mới!', 'system');
  },

  adminUnlockAllSkillsAndTree: () => {
    if (get().authUser?.role !== 'admin') return;
    get().updateCharacter((c) => {
      const mastery = { ...c.skillMastery };
      for (const s of SKILLS) {
        mastery[s.id] = {
          skillId: s.id,
          rank: 'SSS',
          mastery: RANK_META.SSS.masteryReq,
          maxMastery: RANK_META.SSS.masteryReq,
          uses: Math.max(100, mastery[s.id]?.uses ?? 0),
        };
      }
      return {
        ...c,
        unlockedSkills: SKILLS.map((s) => s.id),
        skillMastery: mastery,
        skillTreeNodes: SKILL_TREE_NODES.map((n) => n.id),
        skillPoints: Math.max(20, c.skillPoints ?? 0),
      };
    });
    sfx.playLevelUp();
    get().pushToast('Admin Full Skills', `Đã mở khóa toàn bộ ${SKILLS.length} kỹ năng (SSS) & 25 nút Cây Kỹ Năng!`, 'system');
  },

  adminUnlockAllMaps: () => {
    if (get().authUser?.role !== 'admin') return;
    get().updateCharacter((c) => ({
      ...c,
      unlockedMaps: WORLD_MAP_ITEMS.filter((m) => m.zone !== 'treasure').map((m) => String(m.zone)),
    }));
    sfx.playLevelUp();
    get().pushToast('Admin Full Bản Đồ', 'Đã tích hợp toàn bộ Bản Đồ Thế Giới vào Hệ Thống!', 'system');
  },

  adminGiveAllPasses: () => {
    if (get().authUser?.role !== 'admin') return;
    for (const p of PASS_ITEMS) {
      get().addItemToInventory(createStaticItem(p.id, 1));
    }
    sfx.playLevelUp();
    get().pushToast('Admin Lệnh Bài', `Đã thêm đủ ${PASS_ITEMS.length} Lệnh Bài Nhập Cảnh vào túi đồ!`, 'loot');
  },

  adminSpawnItem: (templateId, qty) => {
    if (get().authUser?.role !== 'admin') return;
    const count = Math.max(1, Math.min(999, Math.round(qty || 1)));
    const item = createStaticItem(templateId, count);
    get().addItemToInventory(item);
    sfx.playHarvest();
    get().pushToast('Admin Spawn', `Đã tạo +${count} [${item.name}]`, 'loot');
  },

  adminSpawnMythicGear: () => {
    if (get().authUser?.role !== 'admin') return;
    const cur = get().character;
    if (!cur) return;
    const slots: EquipSlot[] = ['weapon', 'offhand', 'armor', 'helm', 'boots', 'accessory'];
    for (const slot of slots) {
      const gear = generateRandomEquipment({
        level: Math.max(cur.level, 50),
        slot,
        rank: 'SSS',
        luk: 150,
      });
      get().addItemToInventory(gear);
    }
    sfx.playLevelUp();
    get().pushToast('Admin Thần Trang SSS', 'Đã tạo full bộ 6 món Trang Bị Cấp SSS!', 'loot');
  },

  adminTeleport: (zone, x, y) => {
    if (get().authUser?.role !== 'admin') return;
    set({ adminBypassGates: true });
    get().travelToZone(zone);
    if (typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)) {
      set({ pendingTeleportCoords: { x, y } });
    }
  },

  adminFullRestore: () => {
    if (get().authUser?.role !== 'admin') return;
    const d = get().derived;
    if (!d) return;
    get().updateCharacter((c) => ({
      ...c,
      hp: d.maxHp,
      mp: d.maxMp,
      stamina: d.maxStamina,
      survival: {
        ...ensureCalendarSurvival(c.survival),
        hunger: 100,
        thirst: 100,
        ailments: [],
      },
    }));
    sfx.playHarvest();
    get().pushToast('Admin Hồi Phục', 'Đã hồi 100% HP/MP/Stamina/No/Khát & xóa hết debuff!', 'system');
  },

  setWorldEvent: (evt) => set({ worldEvent: evt }),

  showGlobalBanner: (title, message, tone = 'event') => {
    const expiresAt = Date.now() + 9000;
    set({ globalBanner: { title, message, tone, expiresAt } });
    window.setTimeout(() => {
      const cur = get().globalBanner;
      if (cur && cur.expiresAt <= Date.now()) {
        set({ globalBanner: null });
      }
    }, 9100);
  },

  clearGlobalBanner: () => set({ globalBanner: null }),

  registerAdventurerGuild: () => {
    const cur = get().character;
    if (!cur) return;
    const adv = cur.adventurer ?? createInitialAdventurerState();
    if (adv.registered) return;
    get().updateCharacter((c) => ({
      ...c,
      adventurer: {
        ...(c.adventurer ?? createInitialAdventurerState()),
        registered: true,
        registeredAt: Date.now(),
      },
    }));
    sfx.playSystemDing();
    get().completeTutorialStep('tut_guild_skilltree');
    get().pushToast('📜 Gia Nhập Công Hội Thành Công!', 'Bạn đã chính thức trở thành Mạo Hiểm Giả Hạng F!', 'system');
  },

  acceptGuildQuest: (questId) => {
    const cur = get().character;
    const qDef = GUILD_QUEST_MAP[questId];
    if (!cur || !qDef) return;
    const adv = cur.adventurer ?? createInitialAdventurerState();
    if (!adv.registered) {
      get().pushToast('Chưa đăng ký Công Hội', 'Hãy đăng ký làm Mạo Hiểm Giả trước khi nhận nhiệm vụ!', 'warn');
      return;
    }
    const { dailyKey, monthlyKey } = getPeriodKeys(Date.now());
    const dailyDone = adv.lastDailyKey === dailyKey ? adv.dailyCompletedIds : [];
    const monthlyDone = adv.lastMonthlyKey === monthlyKey ? adv.monthlyCompletedIds : [];
    const oneDone = adv.oneTimeCompletedIds ?? [];

    if (
      (qDef.frequency === 'daily' && dailyDone.includes(questId)) ||
      (qDef.frequency === 'monthly' && monthlyDone.includes(questId)) ||
      (qDef.frequency === 'one_time' && oneDone.includes(questId))
    ) {
      get().pushToast('Đã hoàn thành', 'Nhiệm vụ này đã nhận thưởng trong chu kỳ hiện tại!', 'warn');
      return;
    }

    const periodKey = qDef.frequency === 'daily' ? dailyKey : qDef.frequency === 'monthly' ? monthlyKey : 'once';
    const existing = (adv.activeQuests ?? []).find(
      (aq) => aq.questId === questId && aq.periodKey === periodKey && !aq.claimed
    );
    if (existing) {
      get().pushToast('Đang thực hiện', 'Bạn đã nhận nhiệm vụ này rồi!', 'warn');
      return;
    }

    get().updateCharacter((c) => {
      const prev = c.adventurer ?? createInitialAdventurerState();
      const cleaned = (prev.activeQuests ?? []).filter((aq) => {
        const d = GUILD_QUEST_MAP[aq.questId];
        if (!d) return false;
        if (d.frequency === 'daily') return aq.periodKey === dailyKey;
        if (d.frequency === 'monthly') return aq.periodKey === monthlyKey;
        return true;
      });
      return {
        ...c,
        adventurer: {
          ...prev,
          lastDailyKey: dailyKey,
          lastMonthlyKey: monthlyKey,
          dailyCompletedIds: dailyDone,
          monthlyCompletedIds: monthlyDone,
          activeQuests: [
            ...cleaned,
            { questId, progress: 0, completed: false, claimed: false, periodKey, acceptedAt: Date.now() },
          ],
        },
      };
    });
    sfx.playTrade();
    get().pushToast('Nhận Nhiệm Vụ!', `Đã nhận [${qDef.title}]`, 'system');
  },

  progressGuildQuests: (type, amount = 1, zone) => {
    const cur = get().character;
    if (!cur?.adventurer?.registered || !(cur.adventurer.activeQuests?.length)) return;
    let newlyDoneTitle: string | null = null;

    get().updateCharacter((c) => {
      const adv = c.adventurer;
      if (!adv) return c;
      const nextActive = adv.activeQuests.map((aq) => {
        if (aq.completed || aq.claimed) return aq;
        const qDef = GUILD_QUEST_MAP[aq.questId];
        if (!qDef || qDef.objectiveType !== type) return aq;
        if (qDef.targetZone && zone && qDef.targetZone !== zone) return aq;
        const nextProg = Math.min(qDef.target, aq.progress + amount);
        const completed = nextProg >= qDef.target;
        if (completed && !aq.completed) {
          newlyDoneTitle = qDef.title;
        }
        return { ...aq, progress: nextProg, completed };
      });
      return {
        ...c,
        adventurer: { ...adv, activeQuests: nextActive },
      };
    });

    if (newlyDoneTitle) {
      sfx.playSystemDing();
      get().pushToast('✅ Hoàn Thành Ủy Thác!', `[${newlyDoneTitle}] đã xong! Mở Công Hội [J] để nhận thưởng.`, 'system');
    }
  },

  claimGuildQuest: (questId) => {
    const cur = get().character;
    const qDef = GUILD_QUEST_MAP[questId];
    if (!cur?.adventurer || !qDef) return;
    const { dailyKey, monthlyKey } = getPeriodKeys(Date.now());
    const periodKey = qDef.frequency === 'daily' ? dailyKey : qDef.frequency === 'monthly' ? monthlyKey : 'once';
    const entry = cur.adventurer.activeQuests.find(
      (aq) => aq.questId === questId && aq.periodKey === periodKey && aq.completed && !aq.claimed
    );
    if (!entry) return;

    const prevPoints = cur.adventurer.points ?? 0;
    const nextPoints = prevPoints + qDef.rewardAdvPoints;
    const nextRank = computeAdventurerRank(nextPoints);
    const rankedUp = nextRank !== cur.adventurer.rank;

    const questGold = get().grantGold(scaleStrictGoldReward(qDef.rewardGold, 'quest'), `Thưởng NV ${qDef.title}`);
    for (const rw of qDef.rewardItemIds ?? []) {
      get().addItemToInventory(createStaticItem(rw.id, rw.qty));
    }

    get().updateCharacter((c) => {
      const adv = c.adventurer ?? createInitialAdventurerState();
      const { level, exp, expToNext, gainedLevels } = applyExpGain(c.level, c.exp, c.expToNext, scaleActivityExp(qDef.rewardExp, c.level));
      const dailyDone = adv.lastDailyKey === dailyKey ? [...adv.dailyCompletedIds] : [];
      const monthlyDone = adv.lastMonthlyKey === monthlyKey ? [...adv.monthlyCompletedIds] : [];
      const oneDone = [...(adv.oneTimeCompletedIds ?? [])];
      if (qDef.frequency === 'daily' && !dailyDone.includes(questId)) dailyDone.push(questId);
      if (qDef.frequency === 'monthly' && !monthlyDone.includes(questId)) monthlyDone.push(questId);
      if (qDef.frequency === 'one_time' && !oneDone.includes(questId)) oneDone.push(questId);

      return {
        ...c,
        level,
        exp,
        expToNext,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5,
        skillPoints: (c.skillPoints ?? 0) + gainedLevels,
        adventurer: {
          ...adv,
          points: nextPoints,
          rank: nextRank,
          completedCount: (adv.completedCount ?? 0) + 1,
          lastDailyKey: dailyKey,
          lastMonthlyKey: monthlyKey,
          dailyCompletedIds: dailyDone,
          monthlyCompletedIds: monthlyDone,
          oneTimeCompletedIds: oneDone,
          activeQuests: adv.activeQuests.filter((aq) => !(aq.questId === questId && aq.periodKey === periodKey)),
        },
      };
    });

    sfx.playLevelUp();
    get().pushToast(
      rankedUp ? `🎖️ THĂNG HẠNG MẠO HIỂM GIẢ [${nextRank}]!` : `🏆 Trả Nhiệm Vụ Thành Công!`,
      `+${questGold} LT, +${scaleActivityExp(qDef.rewardExp, cur.level)} EXP, +${qDef.rewardAdvPoints} Thành Tích!`,
      'loot'
    );
  },

  adminAddAdvPoints: (pts) => {
    if (get().authUser?.role !== 'admin') return;
    get().updateCharacter((c) => {
      const adv = c.adventurer ?? createInitialAdventurerState();
      const nextPoints = Math.max(0, (adv.points ?? 0) + pts);
      return {
        ...c,
        adventurer: {
          ...adv,
          registered: true,
          registeredAt: adv.registeredAt || Date.now(),
          points: nextPoints,
          rank: computeAdventurerRank(nextPoints),
        },
      };
    });
    sfx.playSystemDing();
    get().pushToast('Admin Công Hội', `Đã cộng +${pts} điểm thành tích Mạo Hiểm Giả!`, 'system');
  },

  adminGiveLifeArtifacts: () => {
    if (get().authUser?.role !== 'admin') return;
    for (const id of LIFE_ARTIFACT_IDS) {
      get().addItemToInventory(createStaticItem(id, 1));
    }
    sfx.playLevelUp();
    get().pushToast('Admin Bảo Vật Hộ Mệnh', 'Đã tặng đủ 6 Bảo Vật Cận Tử & Hồi Sinh vào túi đồ!', 'loot');
  },

  tryNearDeathOrRevive: (kind) => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || !derived) return { triggered: false, itemName: '', healHp: 0, invulnSec: 0 };

    const candidates = cur.inventory.filter((it) =>
      kind === 'ward'
        ? Boolean(it.effect?.nearDeathTriggerPct && it.quantity > 0)
        : Boolean(it.effect?.reviveHpPct && it.quantity > 0)
    );
    if (candidates.length === 0) {
      return { triggered: false, itemName: '', healHp: 0, invulnSec: 0 };
    }
    // Use strongest item first
    candidates.sort((a, b) => {
      const va = (a.effect?.reviveHpPct ?? a.effect?.nearDeathHealPct ?? 0);
      const vb = (b.effect?.reviveHpPct ?? b.effect?.nearDeathHealPct ?? 0);
      return vb - va;
    });
    const chosen = candidates[0];
    const healRatio = chosen.effect?.reviveHpPct ?? chosen.effect?.nearDeathHealPct ?? 0.5;
    const healHp = Math.max(30, Math.round(derived.maxHp * healRatio));
    const healMp = Math.round(derived.maxMp * 0.6);
    const invulnSec = chosen.effect?.invulnSec ?? 4.0;

    get().removeItemFromInventory(chosen.uid, 1);
    get().updateCharacter((c) => ({
      ...c,
      hp: Math.min(derived.maxHp, healHp),
      mp: Math.min(derived.maxMp, Math.max(c.mp, healMp)),
      revivesUsed: (c.revivesUsed ?? 0) + 1,
    }));
    sfx.playLevelUp();
    get().pushToast(
      kind === 'ward' ? `🧿 Bảo Vật Hộ Mệnh Kích Hoạt!` : `🔥 Bảo Vật Hồi Sinh Kích Hoạt!`,
      `[${chosen.name}] đã tiêu hao cứu mạng bạn (+${healHp} HP & Bất Tử ${invulnSec}s)!`,
      'system'
    );
    return { triggered: true, itemName: chosen.name, healHp, invulnSec };
  },

  markCharacterDead: (cause, x = 800, y = 600) => {
    const cur = get().character;
    if (!cur || cur.isDead) return;
    const dropGold = Math.min(500, Math.round(cur.gold * 0.2));
    const dropItem = cur.inventory[0] ?? null;
    get().updateCharacter((c) => ({
      ...c,
      hp: 0,
      isDead: true,
      diedAt: Date.now(),
      deathCause: cause,
    }));
    sfx.playHit();
    get().saveNow();
    api
      .createTombstone({
        charId: cur.id,
        charName: cur.name,
        level: cur.level,
        advRank: cur.adventurer?.rank ?? 'F',
        deathCause: cause,
        zone: cur.currentZone,
        x,
        y,
        gold: dropGold,
        lootItem: dropItem,
      })
      .then(() => {
        api.listTombstones().then((r) => {
          set({ worldTombstones: r.tombstones, legacyBonusPct: r.userLegacyBonusPct });
        });
      })
      .catch(() => {});
  },

  adminReviveCurrentCharacter: async () => {
    const cur = get().character;
    if (get().authUser?.role !== 'admin' || !cur) return;
    try {
      const res = await api.adminReviveCharacter(cur.id);
      get().setCharacter(res.character, get().unclaimedMailCount);
      sfx.playLevelUp();
      get().pushToast('Admin Hồi Sinh', `Đã hồi sinh nhân vật [${res.character.name}]!`, 'system');
    } catch (e) {
      get().pushToast('Lỗi Hồi Sinh', e instanceof Error ? e.message : 'Không thể hồi sinh.', 'warn');
    }
  },

  setWorldBoss: (boss) => set({ worldBoss: boss }),
  setWorldCities: (cities) => set({ worldCities: cities }),
  setWorldTombstones: (tombs) => set({ worldTombstones: tombs }),
  setLegacyBonusPct: (pct) => set({ legacyBonusPct: pct }),
  toggleHotkeysModal: () => set((s) => ({ showHotkeysModal: !s.showHotkeysModal })),

  openSkillTreeShortcut: () =>
    set((s) => ({
      inventoryDefaultTab: 'skill_tree',
      activeModal: s.activeModal === 'inventory' && s.inventoryDefaultTab === 'skill_tree' ? null : 'inventory',
    })),

  recallToHub: () => {
    if (get().activePvp) {
      get().pushToast('Không thể Hồi Thành', 'Đang trong Đấu Trường PvP!', 'warn');
      return;
    }
    const cur = get().character;
    if (!cur) return;
    if (cur.currentZone === 'hub') return;
    const fee = ECONOMY_CONFIG.RECALL_FEE;
    if (!get().adminGodMode) {
      if (cur.gold >= fee) {
        if (!get().spendGold(fee, 'Hồi Thành [X]')) return;
      } else {
        get().updateCharacter((c) => ({
          ...c,
          gold: 0,
          survival: c.survival
            ? { ...c.survival, hunger: Math.max(0, c.survival.hunger - 15), thirst: Math.max(0, c.survival.thirst - 15) }
            : c.survival,
        }));
        get().pushToast('⚠️ Hồi Thành Khẩn Cấp', `Không đủ ${fee} LT — hao kiệt thể lực (-15 No, -15 Khát).`, 'warn');
      }
    }
    get().travelToZone('hub', undefined, { fromPortal: true, free: true });
  },

  startCaravanMission: (tier, targetZone, targetName, targetX, targetY) => {
    const cur = get().character;
    if (!cur) return;
    if (get().caravan?.active) {
      get().pushToast('Đang có chuyến Áp Tiêu', 'Hãy hộ tống xe tiêu hiện tại tới đích trước!', 'warn');
      return;
    }
    const depositGold = tier === 'S' ? 400 : tier === 'A' ? 240 : tier === 'B' ? 140 : 70;
    const rewardGold = Math.round(depositGold * (tier === 'S' ? 2.8 : tier === 'A' ? 2.5 : tier === 'B' ? 2.2 : 2.0));
    const rewardAdvPoints = tier === 'S' ? 120 : tier === 'A' ? 75 : tier === 'B' ? 45 : 25;
    const cartMaxHp = tier === 'S' ? 1200 : tier === 'A' ? 850 : tier === 'B' ? 600 : 400;

    if (!get().spendGold(depositGold, `Đặt cọc Áp Tiêu Cấp ${tier}`)) return;
    set({
      caravan: {
        active: true,
        tier,
        fromName: ZONES[cur.currentZone]?.name ?? cur.currentZone,
        targetName,
        targetZone,
        targetX,
        targetY,
        depositGold,
        rewardGold,
        rewardAdvPoints,
        cartHp: cartMaxHp,
        cartMaxHp,
        startedAt: Date.now(),
      },
      activeModal: null,
    });
    sfx.playSystemDing();
    get().pushToast(
      `🚚 Khởi Hành Áp Tiêu Cấp ${tier}!`,
      `Hộ tống tới ${targetName} (${ZONES[targetZone]?.name}) để nhận +${rewardGold} LT & +${rewardAdvPoints} điểm Công Hội!`,
      'system'
    );
  },

  damageCaravanCart: (dmg) => {
    const car = get().caravan;
    if (!car?.active) return;
    const nextHp = car.cartHp - dmg;
    if (nextHp <= 0) {
      set({ caravan: null });
      sfx.playHit();
      get().pushToast('💥 Áp Tiêu Thất Bại!', 'Xe tiêu đã bị đạo tặc phá hủy giữa đường!', 'warn');
    } else {
      set({ caravan: { ...car, cartHp: nextHp } });
    }
  },

  completeCaravanMission: () => {
    const car = get().caravan;
    if (!car?.active) return;
    set({ caravan: null });
    const gainedGold = get().grantGold(scaleStrictGoldReward(car.rewardGold, 'quest'), `Hoàn thành Áp Tiêu Cấp ${car.tier}`);
    get().updateCharacter((c) => {
      if (!c.adventurer) return c;
      const pts = (c.adventurer.points ?? 0) + car.rewardAdvPoints;
      return {
        ...c,
        adventurer: { ...c.adventurer, points: pts },
      };
    });
    sfx.playLevelUp();
    get().pushToast(
      `🏆 Áp Tiêu Thành Công Tới ${car.targetName}!`,
      `Nhận +${gainedGold} LT & +${car.rewardAdvPoints} Điểm Thành Tích Công Hội!`,
      'loot'
    );
  },

  setRelicCarrier: (durationMs) => {
    set({ relicCarrierUntil: Date.now() + durationMs });
  },

  completeRelicSafeReturn: () => {
    if (get().relicCarrierUntil <= 0) return;
    set({ relicCarrierUntil: 0 });
    get().grantGold(300, 'Hộ tống Dị Bảo về Thành Trì An Toàn');
    sfx.playLevelUp();
    get().pushToast('🛡️ Khóa Dị Bảo An Toàn!', 'Đã đưa Dị Bảo về khu an toàn (+300 LT thưởng)!', 'system');
  },

  openProfessionsTab: () =>
    set({
      inventoryDefaultTab: 'titles_professions',
      activeModal: 'inventory',
    }),

  unlockProfession: (profId) => {
    const cur = get().character;
    const def = PROFESSION_MAP[profId];
    if (!cur || !def) return;
    if (cur.unlockedProfessions?.includes(profId)) {
      get().pushToast('Đã Mở Nghề', `Bạn đã nắm giữ nghề [${def.name}] rồi.`, 'system');
      return;
    }
    const isAdminBypass = (get().authUser?.role === 'admin' && get().adminBypassGates) || get().adminGodMode;
    const prox = canAccessWorldService('mentor', get().nearbyInteraction, isAdminBypass, profId);
    if (!prox.allowed) {
      get().pushToast('🔒 Cần Gặp Sư Phụ Hoặc Đồng Nghiệp!', prox.reason ?? 'Tìm NPC Sư Phụ [F] hoặc Người Chơi có nghề tương ứng!', 'warn');
      return;
    }
    const chk = checkProfessionRequirement(cur, profId);
    if (!chk.ok && !isAdminBypass) {
      const miss = chk.missing.map((m) => `${STAT_META[m.stat].short} ${m.current}/${m.required}`).join(', ');
      get().pushToast('Chưa Đủ Chỉ Số Cơ Bản!', `Nghề ${def.name} yêu cầu: ${miss}`, 'warn');
      return;
    }

    get().updateCharacter((c) => {
      const profs = Array.from(new Set([...(c.unlockedProfessions ?? []), profId]));
      const titles = def.titleGrantId
        ? Array.from(new Set([...(c.unlockedTitleIds ?? []), def.titleGrantId]))
        : c.unlockedTitleIds ?? [];
      return {
        ...c,
        unlockedProfessions: profs,
        unlockedTitleIds: titles,
        activeTitleId: c.activeTitleId ?? def.titleGrantId ?? null,
      };
    });
    const latestAfterProf = get().character;
    if (latestAfterProf) {
      wsClient.send({
        type: 'hub:move',
        zone: latestAfterProf.currentZone,
        x: 500,
        y: 500,
        professions: latestAfterProf.unlockedProfessions ?? [],
      });
    }
    get().completeTutorialStep('tut_stats_equip');
    sfx.playLevelUp();
    get().pushToast(
      `🎓 Nhậm Chức ${def.icon} ${def.name}!`,
      `${def.benefitSummary} (Mở khóa danh hiệu [${TITLE_MAP[def.titleGrantId]?.name ?? ''}])`,
      'system'
    );
  },

  equipTitle: (titleId) => {
    const cur = get().character;
    if (!cur) return;
    if (titleId && !(cur.unlockedTitleIds ?? []).includes(titleId)) {
      get().pushToast('Chưa sở hữu Danh Hiệu', 'Hãy mở khóa danh hiệu trước khi trang bị!', 'warn');
      return;
    }
    const tDef = titleId ? TITLE_MAP[titleId] : null;
    get().updateCharacter((c) => ({
      ...c,
      activeTitleId: titleId,
    }));
    sfx.playSystemDing();
    get().pushToast(
      tDef ? `🏅 Trang Bị Danh Hiệu [${tDef.name}]!` : 'Đã Tháo Danh Hiệu',
      tDef ? tDef.desc : 'Đã gỡ danh hiệu đang đeo.',
      'system'
    );
  },

  completeTutorialStep: (stepId) => {
    const cur = get().character;
    const q = TUTORIAL_QUEST_MAP[stepId];
    if (!cur || !q) return;
    const tut = cur.tutorial ?? createInitialTutorialState();
    if (tut.completedIds.includes(stepId)) return;

    get().updateCharacter((c) => {
      const t = c.tutorial ?? createInitialTutorialState();
      if (t.completedIds.includes(stepId)) return c;
      return {
        ...c,
        tutorial: {
          ...t,
          completedIds: [...t.completedIds, stepId],
        },
      };
    });
    sfx.playSystemDing();
    get().pushToast(
      `🎓 Xong Hướng Dẫn Bước ${q.step}!`,
      `[${q.title}] đã hoàn thành — bấm Nhận Thưởng trên HUD hoặc [J]!`,
      'system'
    );
  },

  claimTutorialReward: (stepId) => {
    const cur = get().character;
    const q = TUTORIAL_QUEST_MAP[stepId];
    if (!cur || !q) return;
    const tut = cur.tutorial ?? createInitialTutorialState();
    if (!tut.completedIds.includes(stepId) || tut.claimedIds.includes(stepId)) return;

    const tutGold = get().grantGold(scaleStrictGoldReward(q.rewardGold, 'quest'), `Thưởng Tân Thủ: ${q.title}`);
    if (q.rewardItemId) {
      get().addItemToInventory(createStaticItem(q.rewardItemId, 1));
    }

    get().updateCharacter((c) => {
      const t = c.tutorial ?? createInitialTutorialState();
      if (t.claimedIds.includes(stepId)) return c;
      const { level, exp, expToNext, gainedLevels } = applyExpGain(c.level, c.exp, c.expToNext, q.rewardExp);
      const nextTitles = q.rewardTitleId
        ? Array.from(new Set([...(c.unlockedTitleIds ?? []), q.rewardTitleId]))
        : c.unlockedTitleIds ?? [];
      return {
        ...c,
        level,
        exp,
        expToNext,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5,
        skillPoints: (c.skillPoints ?? 0) + gainedLevels + (q.rewardSkillPoints ?? 0),
        unlockedTitleIds: nextTitles,
        activeTitleId: c.activeTitleId ?? q.rewardTitleId ?? null,
        tutorial: {
          ...t,
          claimedIds: [...t.claimedIds, stepId],
        },
      };
    });
    sfx.playLevelUp();
    get().pushToast(
      `🎁 Đã Nhận Thưởng Bước ${q.step}!`,
      `+${tutGold} LT, +${q.rewardExp} EXP${q.rewardTitleId ? `, Danh hiệu [${TITLE_MAP[q.rewardTitleId]?.name}]` : ''}!`,
      'loot'
    );
  },

  dismissTutorialBanner: () => {
    const cur = get().character;
    if (!cur) return;
    get().updateCharacter((c) => ({
      ...c,
      tutorial: {
        ...(c.tutorial ?? createInitialTutorialState()),
        dismissed: !(c.tutorial?.dismissed ?? false),
      },
    }));
  },

  grantTutorialSupplies: () => {
    const cur = get().character;
    if (!cur || isTutorialFinished(cur.tutorial)) return;
    const needed: Array<[string, number]> = [
      ['bandage_cloth', 2],
      ['firewood_bundle', 1],
      ['raw_water_flask', 2],
      ['mat_yeu_thu_nhuc', 2],
      ['food_ration', 1],
      ['water_flask', 1],
    ];
    let added = 0;
    for (const [tid, minQty] of needed) {
      const owned = cur.inventory
        .filter((i) => i.templateId === tid)
        .reduce((s, i) => s + i.quantity, 0);
      if (owned < minQty) {
        get().addItemToInventory(createStaticItem(tid, minQty - owned));
        added += minQty - owned;
      }
    }
    if (added > 0) {
      sfx.playHarvest();
      get().pushToast('Tiếp Tế Tân Thủ', `Đã bổ sung ${added} vật phẩm sinh tồn cơ bản để hoàn thành hướng dẫn.`, 'loot');
    } else {
      get().pushToast('Đủ Vật Phẩm', 'Bạn đã có đủ đồ sinh tồn tân thủ trong túi [I].', 'system');
    }
  },

  triggerHiddenQuest: (hqId) => {
    const cur = get().character;
    const hq = HIDDEN_QUEST_MAP[hqId];
    if (!cur || !hq) return;
    const hs = cur.hiddenQuests ?? createInitialHiddenQuestState();
    if (hs.discoveredIds.includes(hqId)) return;

    get().updateCharacter((c) => {
      const curH = c.hiddenQuests ?? createInitialHiddenQuestState();
      if (curH.discoveredIds.includes(hqId)) return c;
      return {
        ...c,
        hiddenQuests: {
          ...curH,
          discoveredIds: [...curH.discoveredIds, hqId],
        },
      };
    });
    sfx.playLevelUp();
    get().pushToast(
      `🕵️ Khai Mở Nhiệm Vụ Ẩn!`,
      `[${hq.title}] — Mở Công Hội [J] → Nhiệm Vụ Ẩn để nhận danh hiệu hiếm!`,
      'system'
    );
  },

  claimHiddenQuestReward: (hqId) => {
    const cur = get().character;
    const hq = HIDDEN_QUEST_MAP[hqId];
    if (!cur || !hq) return;
    const hs = cur.hiddenQuests ?? createInitialHiddenQuestState();
    if (!hs.discoveredIds.includes(hqId) || hs.claimedIds.includes(hqId)) return;

    const hqGold = get().grantGold(scaleStrictGoldReward(hq.rewardGold, 'quest'), `NV Ẩn: ${hq.title}`);
    if (hq.rewardItemId) {
      get().addItemToInventory(createStaticItem(hq.rewardItemId, 1));
    }

    get().updateCharacter((c) => {
      const curH = c.hiddenQuests ?? createInitialHiddenQuestState();
      if (curH.claimedIds.includes(hqId)) return c;
      const { level, exp, expToNext, gainedLevels } = applyExpGain(c.level, c.exp, c.expToNext, hq.rewardExp);
      const nextTitles = Array.from(new Set([...(c.unlockedTitleIds ?? []), hq.rewardTitleId]));
      return {
        ...c,
        level,
        exp,
        expToNext,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5,
        skillPoints: (c.skillPoints ?? 0) + gainedLevels,
        unlockedTitleIds: nextTitles,
        activeTitleId: c.activeTitleId ?? hq.rewardTitleId,
        hiddenQuests: {
          ...curH,
          claimedIds: [...curH.claimedIds, hqId],
        },
      };
    });
    sfx.playLevelUp();
    const tDef = TITLE_MAP[hq.rewardTitleId];
    get().pushToast(
      `🏅 Mở Khóa Danh Hiệu Hiếm!`,
      `+${hqGold} LT, +${hq.rewardExp} EXP & Danh hiệu [${tDef?.name ?? hq.rewardTitleId}]!`,
      'loot'
    );
  },

  claimProgressionMilestone: (milestoneId) => {
    const cur = get().character;
    if (!cur) return false;
    const def = PROGRESSION_MILESTONE_MAP[milestoneId];
    if (!def) return false;
    const st = getMilestoneStatus(cur, milestoneId, false);
    if (st.claimed || !st.ready) return false;

    const gainedGold = def.rewardGold > 0 ? get().grantGold(def.rewardGold, `Tiến trình: ${def.title}`) : 0;
    for (const rw of def.rewardItems) {
      get().addItemToInventory(createStaticItem(rw.templateId, rw.count));
    }

    get().updateCharacter((c) => {
      const prevProg = c.progression ?? { unlockedFeatures: [], claimedMilestoneIds: [], discoveredFateIds: [] };
      const { level, exp, expToNext, gainedLevels } = applyExpGain(
        c.level,
        c.exp,
        c.expToNext || getExpToNextForLevel(c.level),
        def.rewardExp
      );
      return {
        ...c,
        level,
        exp,
        expToNext,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5,
        skillPoints: (c.skillPoints ?? 0) + gainedLevels,
        progression: {
          unlockedFeatures: Array.from(new Set([...prevProg.unlockedFeatures, def.featureId])),
          claimedMilestoneIds: Array.from(new Set([...prevProg.claimedMilestoneIds, def.id])),
          discoveredFateIds: prevProg.discoveredFateIds,
        },
      };
    });

    sfx.playLevelUp();
    get().pushToast(
      `Đã mở khóa: ${def.featureLabel}!`,
      `+${gainedGold} LT · +${def.rewardExp} EXP${def.rewardItems.length > 0 ? ` · +${def.rewardItems.map((i) => i.label).join(', ')}` : ''}`,
      'system'
    );
    get().showGlobalBanner('Hoàn thành Tiến trình', `Đã mở khóa ${def.featureLabel} (${def.title})!`, 'event');
    return true;
  },

  triggerSerendipityFate: (milestoneId) => {
    const cur = get().character;
    if (!cur) return false;
    const def = PROGRESSION_MILESTONE_MAP[milestoneId];
    if (!def) return false;

    const fateGold = def.rewardGold;
    const fateExp = def.rewardExp;
    if (fateGold > 0) get().grantGold(fateGold, `Cơ duyên: ${def.fateTitle}`);
    for (const rw of def.rewardItems) {
      get().addItemToInventory(createStaticItem(rw.templateId, rw.count));
    }

    get().updateCharacter((c) => {
      const prevProg = c.progression ?? { unlockedFeatures: [], claimedMilestoneIds: [], discoveredFateIds: [] };
      const { level, exp, expToNext, gainedLevels } = applyExpGain(
        c.level,
        c.exp,
        c.expToNext || getExpToNextForLevel(c.level),
        fateExp
      );
      return {
        ...c,
        level,
        exp,
        expToNext,
        unspentStatPoints: (c.unspentStatPoints ?? 0) + gainedLevels * 5,
        skillPoints: (c.skillPoints ?? 0) + gainedLevels,
        progression: {
          unlockedFeatures: Array.from(new Set([...prevProg.unlockedFeatures, def.featureId])),
          claimedMilestoneIds: Array.from(new Set([...prevProg.claimedMilestoneIds, def.id])),
          discoveredFateIds: Array.from(new Set([...prevProg.discoveredFateIds, def.fateId])),
        },
      };
    });

    sfx.playLevelUp();
    get().pushToast(
      `Cơ duyên: ${def.fateTitle}!`,
      `Đã mở khóa ${def.featureLabel} & nhận trọn thưởng (+${fateGold} LT, +${fateExp} EXP)`,
      'system'
    );
    get().showGlobalBanner('Cơ duyên kỳ ngộ!', `${def.fateTitle} — Mở khóa ${def.featureLabel}`, 'event');
    return true;
  },

  applyCombatWounds: (wounds) => {
    const cur = get().character;
    if (!cur) return;
    if (!wounds.fracture && wounds.bleedDelta <= 0 && wounds.infectionDelta <= 0 && wounds.painDelta <= 0) return;
    const prevSurv = ensureCalendarSurvival(cur.survival);
    const nextFracture = Boolean(prevSurv.fracture || wounds.fracture);
    const nextBleed = Math.min(100, Math.max(0, (prevSurv.bleedSeverity ?? 0) + wounds.bleedDelta));
    const nextInfect = Math.min(100, Math.max(0, (prevSurv.infectionLevel ?? 0) + wounds.infectionDelta));
    const nextPain = Math.min(100, Math.max(0, (prevSurv.painLevel ?? 0) + wounds.painDelta));
    get().updateCharacter((c) => ({
      ...c,
      survival: {
        ...ensureCalendarSurvival(c.survival),
        fracture: nextFracture,
        bleedSeverity: nextBleed,
        infectionLevel: nextInfect,
        painLevel: nextPain,
        bandagedUntil: wounds.bleedDelta > 0 ? 0 : ensureCalendarSurvival(c.survival).bandagedUntil,
      },
    }));
    const alerts: string[] = [];
    if (wounds.fracture && !prevSurv.fracture) alerts.push('Gãy chân (-30% Chạy)');
    if (wounds.bleedDelta > 0) alerts.push('Chảy máu');
    if (wounds.infectionDelta > 0) alerts.push('Nhiễm độc (-15% Trúng)');
    if (alerts.length > 0) {
      get().pushToast('Bị chấn thương!', `${alerts.join(' · ')} — Bấm Sơ cứu ở màn Chiến đấu.`, 'warn');
    }
  },

  treatPlayerInjuries: () => {
    const cur = get().character;
    if (!cur) return;
    const surv = ensureCalendarSurvival(cur.survival);
    const hasInjury = Boolean(
      surv.fracture || (surv.bleedSeverity ?? 0) > 0 || (surv.infectionLevel ?? 0) >= 15 || (surv.painLevel ?? 0) >= 20
    );
    if (!hasInjury) {
      get().pushToast('Cơ thể khỏe mạnh', 'Không có chấn thương cần sơ cứu.', 'system');
      return;
    }
    let usedText = 'Phí y quán 25 LT';
    if (get().consumeTemplateFromInventory('bandage_cloth', 1)) {
      usedText = 'Dùng 1 Vải Băng Sạch';
    } else if (get().consumeTemplateFromInventory('pot_detox', 1)) {
      usedText = 'Dùng 1 Giải Độc Đan';
    } else if (!get().spendGold(25, 'Sơ cứu chấn thương')) {
      return;
    }
    get().updateCharacter((c) => ({
      ...c,
      survival: {
        ...ensureCalendarSurvival(c.survival),
        fracture: false,
        bleedSeverity: 0,
        infectionLevel: 0,
        painLevel: 0,
        bandagedUntil: 0,
      },
    }));
    sfx.playSystemDing();
    get().pushToast('Đã sơ cứu toàn bộ', usedText, 'loot');
  },

  runAutoFarmStep: () => {
    const cur = get().character;
    if (!cur) return null;
    const now = Date.now();
    const ready = cur.farm.plots.find((p) => p.seedId && (p.ready || now >= p.plantedAt + p.growDurationMs));
    if (ready) {
      get().harvestPlot(ready.index);
      return `Thu hoạch ô #${ready.index + 1}`;
    }
    const dry = cur.farm.plots.find((p) => p.seedId && !p.watered && !p.ready);
    if (dry) {
      get().waterPlot(dry.index);
      return `Tưới ô #${dry.index + 1}`;
    }
    const seed = cur.inventory.find((i) => i.category === 'seed' && i.quantity > 0);
    const hasHoe = get().countTemplateInInventory('tool_farm_hoe') > 0;
    if (seed && hasHoe) {
      const empty = cur.farm.plots.find(
        (p) =>
          p.unlocked &&
          !p.seedId &&
          evaluatePlantingSuitability({
            seedId: seed.templateId,
            plotIndex: p.index,
            currentZone: cur.currentZone,
            hasSeedInBag: true,
            hasHoe: true,
          }).allowed
      );
      if (empty) {
        get().plantSeed(empty.index, seed.templateId);
        return `Gieo ${seed.name}`;
      }
    }
    return null;
  },

  runAutoCraftStep: () => {
    const cur = get().character;
    if (!cur) return null;
    const herb = get().countTemplateInInventory('mat_thao_duoc');
    if (herb >= 2) {
      get().consumeTemplateFromInventory('mat_thao_duoc', 2);
      get().addItemToInventory(createStaticItem('pot_hp_small', 1));
      sfx.playForge();
      return 'Chế tạo Hồi Huyết Đan';
    }
    return null;
  },

  runAutoTradeStep: () => {
    const cur = get().character;
    if (!cur) return null;
    const sellable = cur.inventory.find((i) => i.category === 'fish' || i.category === 'crop');
    if (!sellable) return null;
    const bm = get().blackMarket;
    const isHot = Boolean(bm?.wantedCategories.includes(sellable.category));
    const mult = isHot ? (bm?.hotMultiplier ?? 1.35) : 1.0;
    const res = get().sellToBlackMarket(sellable.uid, sellable.quantity, mult, 0);
    return res ? `Bán ${sellable.name} (+${res.goldEarned} LT)` : null;
  },

  setCoopPartner: (partner) => set({ coopPartner: partner }),
  setIncomingExpeditionInvite: (invite) => set({ incomingExpeditionInvite: invite }),
  setPendingJoinExpeditionId: (roomId) => set({ pendingJoinExpeditionId: roomId }),

  selectCombatClass: (classId) => {
    const cur = get().character;
    if (!cur) return;
    if (cur.classId === classId) return;
    const def = COMBAT_CLASS_MAP[classId];
    if (!def) return;
    const isFirstPick = !cur.classId;
    if (!isFirstPick && !get().spendGold(CLASS_CHANGE_FEE, `Đổi Class sang ${def.name}`)) return;
    get().updateCharacter((c) => ({ ...c, classId }));
    wsClient.send({
      type: 'hub:move',
      zone: cur.currentZone,
      x: 500,
      y: 500,
      professions: cur.unlockedProfessions ?? [],
      classId,
    });
    sfx.playLevelUp();
    get().pushToast(
      isFirstPick ? `Chọn Class: ${def.name}` : `Chuyển Class: ${def.name}`,
      def.partyAuraText,
      'system'
    );
  },

  applyExpeditionReward: (reward) => {
    const cur = get().character;
    if (!cur) return;
    const expRes = applyExpGain(cur.level, cur.exp, cur.expToNext || getExpToNextForLevel(cur.level), reward.exp);
    get().updateCharacter((c) => ({
      ...c,
      gold: c.gold + reward.gold,
      level: Math.min(MAX_LEVEL, expRes.level),
      exp: expRes.exp,
      expToNext: expRes.expToNext,
      unspentStatPoints: c.unspentStatPoints + expRes.gainedLevels * 5,
      skillPoints: (c.skillPoints ?? 0) + expRes.gainedLevels,
    }));
    const chestId = `chest_${reward.chestRank}`;
    try {
      get().addItemToInventory(createStaticItem(chestId, 1));
    } catch {
      // skip missing chest template
    }
    for (const bi of reward.bonusItems) {
      try {
        get().addItemToInventory(createStaticItem(bi.templateId, bi.count));
      } catch {
        // skip unknown drop
      }
    }
    sfx.playLevelUp();
    get().pushToast(
      `Thưởng ${reward.expeditionName}`,
      `+${reward.gold} LT · +${reward.exp} EXP · ${reward.synergyBonusText}`,
      'loot'
    );
  },

  restAtCitadelInn: (fee) => {
    const cur = get().character;
    const derived = get().derived;
    if (!cur || !derived) return false;
    if (fee > 0 && !get().spendGold(fee, 'Nghỉ ngơi Quán Trọ Thành Trì')) return false;
    get().updateCharacter((c) => ({
      ...c,
      hp: derived.maxHp,
      mp: derived.maxMp,
      stamina: derived.maxStamina,
    }));
    sfx.playSystemDing();
    get().completeTutorialStep('tut_treat_or_rest');
    get().pushToast('Nghỉ ngơi thành công', `Đã hồi đầy 100% HP/MP/TL tại Quán Trọ (-${fee} LT).`, 'system');
    return true;
  },
}));

// Keep SYSTEM_MAP & rollAllStatsWithCoins accessible if needed
export { SYSTEM_MAP, rollAllStatsWithCoins };

export const useShowFullDetails = (): boolean =>
  useGameStore((s) => s.shiftHeld || s.detailsPinned);
