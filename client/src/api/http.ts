import type {
  AuthUser,
  CaravanMissionState,
  CharacterAvatar,
  CharacterOriginId,
  CharacterState,
  CharacterStats,
  CharacterSummary,
  CityBuildingKey,
  CityMarketListing,
  CombatClassId,
  CoinStatRoll,
  ExpeditionAction,
  ExpeditionRoomSummary,
  GuildKind,
  GuildRoleKey,
  ItemInstance,
  MailboxEntry,
  MarketListing,
  PartyInfo,
  PetInstance,
  PlayerCityInfo,
  PlayerGuildInfo,
  PvpOpponentPreview,
  RaceId,
  RankTier,
  SharedWorldBoss,
  SystemId,
  WorldRelicEvent,
  WorldTombstone,
  ZoneId,
} from '../../../shared/types';

export interface NpcMarketResponse {
  updatedAt: number;
  nextRefreshAt: number;
  rumor: string;
  priceMultipliers: Record<string, number>;
  featuredTemplateIds: string[];
}

export interface BlackMarketOffer {
  id: string;
  kind: 'static' | 'weapon';
  templateId?: string;
  item?: ItemInstance;
  name: string;
  icon: string;
  rank: string;
  price: number;
  desc: string;
}

export interface BlackMarketResponse {
  updatedAt: number;
  nextRefreshAt: number;
  wantedCategories: ItemInstance['category'][];
  wantedHint: string;
  hotMultiplier: number;
  baseMultiplier: number;
  riskChance: number;
  contrabandOffers: BlackMarketOffer[];
}

export const AUTH_TOKEN_STORAGE_KEY = 'vangioi_auth_token';

export function getStoredAuthToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

const DEFAULT_REQ_TIMEOUT_MS = 12000;

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getStoredAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), DEFAULT_REQ_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers,
      signal: init?.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new HttpError(408, 'Kết nối quá thời gian (12 giây). Vui lòng thử lại.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new HttpError(res.status, (data as { error?: string }).error || `Lỗi máy chủ (HTTP ${res.status})`);
  }
  return data as T;
}

export const api = {
  register: (username: string, password: string) =>
    req<{ token: string; user: AuthUser; maxCharacters: number }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  login: (username: string, password: string) =>
    req<{ token: string; user: AuthUser; maxCharacters: number }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  logout: () =>
    req<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getMe: () => req<{ user: AuthUser; maxCharacters: number }>('/api/auth/me'),

  listCharacters: () => req<CharacterSummary[]>('/api/characters'),

  checkName: (name: string) =>
    req<{ available: boolean; reason?: string; cleaned?: string }>(
      `/api/characters/check-name?name=${encodeURIComponent(name)}`
    ),

  createCharacter: (payload: {
    name: string;
    avatar: CharacterAvatar;
    coinRolls: CoinStatRoll[];
    manualBaseStats?: Partial<CharacterStats>;
    talents: string[];
    systemId: SystemId;
    originId?: CharacterOriginId;
    raceId?: RaceId;
    gender?: import('../../../shared/types').CharacterGender;
    age?: number;
    backgroundId?: string;
  }) =>
    req<CharacterState>('/api/characters', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteCharacter: (id: string) =>
    req<{ ok: boolean; deletedId: string }>(`/api/characters/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  loadCharacter: (id: string) =>
    req<{ character: CharacterState; unclaimedMailCount: number }>(`/api/characters/${encodeURIComponent(id)}`),

  saveCharacter: (id: string, state: CharacterState) =>
    req<{ ok: boolean; powerScore: number; gold: number }>(`/api/characters/${encodeURIComponent(id)}/state`, {
      method: 'PUT',
      body: JSON.stringify(state),
    }),

  getNpcMarket: (refresh = false) =>
    req<NpcMarketResponse>(`/api/market/npc${refresh ? '?refresh=1' : ''}`),

  getBlackMarket: (refresh = false) =>
    req<BlackMarketResponse>(`/api/market/black-market${refresh ? '?refresh=1' : ''}`),

  getListings: (type?: 'item' | 'pet', q?: string) => {
    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (q) params.set('q', q);
    const qs = params.toString();
    return req<MarketListing[]>(`/api/market/listings${qs ? `?${qs}` : ''}`);
  },

  createListing: (payload: {
    sellerId: string;
    listingType: 'item' | 'pet';
    payload: ItemInstance | PetInstance;
    price: number;
  }) =>
    req<{ id: string; title: string; price: number; listingFee: number; sellerGold: number }>('/api/market/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  buyListing: (listingId: string, buyerId: string) =>
    req<{ ok: boolean; gold: number; listingType: 'item' | 'pet'; item: ItemInstance | null; pet: PetInstance | null }>(
      `/api/market/listings/${encodeURIComponent(listingId)}/buy`,
      {
        method: 'POST',
        body: JSON.stringify({ buyerId }),
      }
    ),

  cancelListing: (listingId: string, sellerId: string) =>
    req<{ ok: boolean; listingType: 'item' | 'pet'; item: ItemInstance | null; pet: PetInstance | null }>(
      `/api/market/listings/${encodeURIComponent(listingId)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ sellerId }),
      }
    ),

  getMailbox: (charId: string) =>
    req<MailboxEntry[]>(`/api/market/mailbox/${encodeURIComponent(charId)}`),

  claimMailbox: (charId: string) =>
    req<{ claimedCount: number; goldAdded: number; gold: number; items: ItemInstance[]; pets: PetInstance[] }>(
      `/api/market/mailbox/${encodeURIComponent(charId)}/claim`,
      { method: 'POST' }
    ),

  getLeaderboard: () =>
    req<
      Array<{
        id: string;
        name: string;
        systemId: SystemId;
        level: number;
        powerScore: number;
        pvpRating: number;
        pvpWins: number;
        pvpLosses: number;
      }>
    >('/api/leaderboard'),

  getPvpOpponents: (excludeId: string, level: number) =>
    req<{ shadows: PvpOpponentPreview[]; bots: PvpOpponentPreview[] }>(
      `/api/pvp/opponents?excludeId=${encodeURIComponent(excludeId)}&level=${level}`
    ),

  reportShadowPvp: (charId: string, won: boolean, opponentRating: number) =>
    req<{
      pvpRating: number;
      ratingDelta: number;
      goldReward: number;
      gold: number;
      pvpWins: number;
      pvpLosses: number;
    }>('/api/pvp/report-shadow', {
      method: 'POST',
      body: JSON.stringify({ charId, won, opponentRating }),
    }),

  adminReviveCharacter: (charId: string) =>
    req<{ ok: boolean; character: CharacterState }>(
      `/api/characters/${encodeURIComponent(charId)}/admin-revive`,
      { method: 'POST' }
    ),

  // Daily World Relic Events
  getCurrentWorldEvent: () =>
    req<{ current: WorldRelicEvent; history: WorldRelicEvent[] }>('/api/world-events/current'),

  claimWorldEvent: (eventId: string, charId: string) =>
    req<{ ok: boolean; event: WorldRelicEvent; item: ItemInstance }>('/api/world-events/claim', {
      method: 'POST',
      body: JSON.stringify({ eventId, charId }),
    }),

  adminTriggerWorldEvent: () =>
    req<{ ok: boolean; event: WorldRelicEvent }>('/api/world-events/admin/trigger', {
      method: 'POST',
    }),

  // Guilds / Sects
  listGuilds: () => req<PlayerGuildInfo[]>('/api/social/guilds'),

  createGuild: (payload: {
    charId: string;
    name: string;
    kind: GuildKind;
    motto?: string;
    homeZone?: ZoneId;
    leaderTitle?: string;
  }) =>
    req<{ guild: PlayerGuildInfo; newGold: number }>('/api/social/guilds', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  joinGuild: (guildId: string, charId: string) =>
    req<{ guild: PlayerGuildInfo }>(`/api/social/guilds/${encodeURIComponent(guildId)}/join`, {
      method: 'POST',
      body: JSON.stringify({ charId }),
    }),

  leaveGuild: (guildId: string, charId: string) =>
    req<{ disbanded: boolean; guild?: PlayerGuildInfo }>(
      `/api/social/guilds/${encodeURIComponent(guildId)}/leave`,
      {
        method: 'POST',
        body: JSON.stringify({ charId }),
      }
    ),

  assignGuildRole: (
    guildId: string,
    payload: { actorCharId: string; targetCharId: string; roleKey: GuildRoleKey; customTitle: string }
  ) =>
    req<{ guild: PlayerGuildInfo }>(`/api/social/guilds/${encodeURIComponent(guildId)}/role`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  donateGuild: (guildId: string, charId: string, amount: number) =>
    req<{ guild: PlayerGuildInfo; newGold: number }>(
      `/api/social/guilds/${encodeURIComponent(guildId)}/donate`,
      {
        method: 'POST',
        body: JSON.stringify({ charId, amount }),
      }
    ),

  // Player & Autonomous Cities + City Markets
  listCities: () => req<PlayerCityInfo[]>('/api/social/cities'),

  createCity: (payload: {
    charId: string;
    name: string;
    zone: ZoneId;
    marketName?: string;
    guildId?: string;
  }) =>
    req<{ city: PlayerCityInfo; newGold: number }>('/api/social/cities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  upgradeCityBuilding: (cityId: string, charId: string, building: CityBuildingKey) =>
    req<{ city: PlayerCityInfo; newGold: number }>(
      `/api/social/cities/${encodeURIComponent(cityId)}/upgrade`,
      {
        method: 'POST',
        body: JSON.stringify({ charId, building }),
      }
    ),

  configCity: (
    cityId: string,
    payload: { charId: string; taxRate?: number; marketName?: string; roles?: Record<string, string> }
  ) =>
    req<{ city: PlayerCityInfo }>(`/api/social/cities/${encodeURIComponent(cityId)}/config`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCityMarket: (cityId: string) =>
    req<CityMarketListing[]>(`/api/social/cities/${encodeURIComponent(cityId)}/market`),

  listCityMarketItem: (cityId: string, charId: string, item: ItemInstance, price: number) =>
    req<CityMarketListing>(`/api/social/cities/${encodeURIComponent(cityId)}/market/list`, {
      method: 'POST',
      body: JSON.stringify({ charId, item, price }),
    }),

  buyCityMarketItem: (cityId: string, listingId: string, buyerCharId: string) =>
    req<{ ok: boolean; item: ItemInstance; newGold: number; taxGold: number }>(
      `/api/social/cities/${encodeURIComponent(cityId)}/market/buy`,
      {
        method: 'POST',
        body: JSON.stringify({ listingId, buyerCharId }),
      }
    ),

  takeoverCity: (cityId: string, charId: string, guildId?: string) =>
    req<{ city: PlayerCityInfo; newGold: number }>(
      `/api/social/cities/${encodeURIComponent(cityId)}/takeover`,
      {
        method: 'POST',
        body: JSON.stringify({ charId, guildId }),
      }
    ),

  // Shared Server World Boss
  getCurrentWorldBoss: () => req<SharedWorldBoss>('/api/world-boss/current'),

  hitWorldBoss: (charId: string, damage: number) =>
    req<{ boss: SharedWorldBoss; defeated: boolean; rewardText: string }>('/api/world-boss/hit', {
      method: 'POST',
      body: JSON.stringify({ charId, damage }),
    }),

  adminSpawnWorldBoss: () => req<SharedWorldBoss>('/api/world-boss/admin/spawn', { method: 'POST' }),

  // World Tombstones & Legacy
  listTombstones: () =>
    req<{ tombstones: WorldTombstone[]; userLegacyBonusPct: number }>('/api/social/tombstones'),

  leaveHeirloom: (charId: string, itemUid: string) =>
    req<{ itemName: string }>('/api/social/heirloom', {
      method: 'POST',
      body: JSON.stringify({ charId, itemUid }),
    }),

  createTombstone: (payload: {
    charId: string;
    charName: string;
    level: number;
    advRank: RankTier;
    deathCause: string;
    zone: ZoneId;
    x: number;
    y: number;
    gold: number;
    lootItem?: ItemInstance | null;
  }) =>
    req<{ id: string; zone: ZoneId; x: number; y: number }>('/api/social/tombstones', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  lootTombstone: (tombId: string, charId: string) =>
    req<{ ok: boolean; goldGain: number; item: ItemInstance | null; tombName: string }>(
      `/api/social/tombstones/${encodeURIComponent(tombId)}/loot`,
      {
        method: 'POST',
        body: JSON.stringify({ charId }),
      }
    ),

  payTombstoneRespects: (tombId: string) =>
    req<{ ok: boolean; respectsCount: number }>(
      `/api/social/tombstones/${encodeURIComponent(tombId)}/respects`,
      { method: 'POST' }
    ),

  // Parties
  listParties: () => req<PartyInfo[]>('/api/social/parties'),

  createParty: (payload: { charId: string; name?: string; level: number; powerScore: number }) =>
    req<PartyInfo>('/api/social/parties', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  joinParty: (partyId: string, payload: { charId: string; level: number; powerScore: number }) =>
    req<PartyInfo>(`/api/social/parties/${encodeURIComponent(partyId)}/join`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  leaveParty: (partyId: string, charId: string) =>
    req<{ disbanded: boolean }>(`/api/social/parties/${encodeURIComponent(partyId)}/leave`, {
      method: 'POST',
      body: JSON.stringify({ charId }),
    }),

  // Full Multi-Category Leaderboard
  getFullLeaderboard: () =>
    req<{
      power: Array<{ id: string; name: string; systemId: SystemId; level: number; powerScore: number; pvpRating: number }>;
      adventurers: Array<{ id: string; name: string; level: number; points: number; rank: string; completed: number }>;
      guilds: Array<{ id: string; name: string; kind: string; leaderName: string; level: number; treasuryGold: number }>;
      cities: Array<{ id: string; name: string; zone: ZoneId; isAutonomous: boolean; ownerName: string; level: number; treasuryGold: number; taxRate: number }>;
      fallen: Array<{ id: string; charName: string; level: number; advRank: string; deathCause: string; zone: ZoneId; respectsCount: number; createdAt: number }>;
    }>('/api/leaderboard/full'),

  // Co-op Expeditions
  listExpeditions: () => req<{ rooms: ExpeditionRoomSummary[] }>('/api/expeditions'),

  createExpedition: (payload: { charId: string; expeditionId: string; classId?: CombatClassId | null }) =>
    req<{ room: ExpeditionRoomSummary }>('/api/expeditions/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  joinExpedition: (roomId: string, payload: { charId: string; classId?: CombatClassId | null }) =>
    req<{ room: ExpeditionRoomSummary }>(`/api/expeditions/${encodeURIComponent(roomId)}/join`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  inviteExpedition: (roomId: string, payload: { charId: string; targetCharId: string }) =>
    req<{ ok: boolean }>(`/api/expeditions/${encodeURIComponent(roomId)}/invite`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addExpeditionAlly: (roomId: string, payload: { charId: string; presetId: string }) =>
    req<{ room: ExpeditionRoomSummary }>(`/api/expeditions/${encodeURIComponent(roomId)}/add-ally`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startExpedition: (roomId: string, charId: string) =>
    req<{ room: ExpeditionRoomSummary }>(`/api/expeditions/${encodeURIComponent(roomId)}/start`, {
      method: 'POST',
      body: JSON.stringify({ charId }),
    }),

  actExpedition: (roomId: string, payload: { charId: string; action: ExpeditionAction }) =>
    req<{ room: ExpeditionRoomSummary }>(`/api/expeditions/${encodeURIComponent(roomId)}/action`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  claimExpeditionReward: (roomId: string, charId: string) =>
    req<{
      reward: {
        gold: number;
        exp: number;
        chestRank: RankTier;
        bonusItems: Array<{ templateId: string; count: number; name: string }>;
        expeditionName: string;
        synergyBonusText: string;
      };
      room: ExpeditionRoomSummary;
    }>(`/api/expeditions/${encodeURIComponent(roomId)}/claim`, {
      method: 'POST',
      body: JSON.stringify({ charId }),
    }),

  leaveExpedition: (roomId: string, charId: string) =>
    req<{ ok: boolean; disbanded?: boolean; room?: ExpeditionRoomSummary }>(
      `/api/expeditions/${encodeURIComponent(roomId)}/leave`,
      {
        method: 'POST',
        body: JSON.stringify({ charId }),
      }
    ),
};
