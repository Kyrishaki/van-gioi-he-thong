import type { RankTier, ZoneId } from './types';

export const ECONOMY_CONFIG = {
  STARTER_BASE_GOLD: 25,
  MONSTER_GOLD_MULT: 0.42,
  QUEST_GOLD_MULT: 0.55,
  DUNGEON_GOLD_MULT: 0.5,
  CHEST_GOLD_MULT: 0.45,
  CHEAT_GOLD_MULT: 0.45,
  NPC_BUY_MARKUP: 1.45,
  NPC_SELL_RATIO: 0.35,
  JUNK_SELL_RATIO: 0.25,
  SYSTEM_OFFICIAL_TAX_RATE: 0.15,
  AUCTION_LISTING_FEE_RATE: 0.05,
  AUCTION_SALES_TAX_RATE: 0.15,
  BLACK_MARKET_PATROL_FINE_RATE: 0.55,
  CRAFT_FEE_MULT: 1.55,
  TYCOON_CASHBACK_MIN: 0.12,
  TYCOON_CASHBACK_MAX: 0.32,
  RECALL_FEE: 30,
} as const;

export const FERTILIZER_FEE = 30;

export const CURRENCY_RATES = {
  HA_PER_TRUNG: 1_000,
  TRUNG_PER_THUONG: 100,
  HA_PER_THUONG: 100_000,
} as const;

export function splitSpiritStones(amount: number): {
  thuong: number;
  trung: number;
  ha: number;
  totalHa: number;
} {
  const totalHa = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  const thuong = Math.floor(totalHa / CURRENCY_RATES.HA_PER_THUONG);
  const rem = totalHa % CURRENCY_RATES.HA_PER_THUONG;
  const trung = Math.floor(rem / CURRENCY_RATES.HA_PER_TRUNG);
  const ha = rem % CURRENCY_RATES.HA_PER_TRUNG;
  return { thuong, trung, ha, totalHa };
}

export function getFarmPlotUnlockFee(plotIndex: number): number {
  if (plotIndex === 0) return 80;
  if (plotIndex === 1) return 120;
  if (plotIndex < 6) return 150;
  if (plotIndex < 8) return 180;
  if (plotIndex < 12) return 320;
  return 550;
}

export const DUNGEON_ENTRY_FEES: Record<RankTier, number> = {
  F: 30,
  D: 60,
  C: 110,
  B: 180,
  A: 270,
  S: 380,
  SSS: 520,
};

export function formatSpiritStones(amount: number): { compact: string; breakdown: string } {
  const safe = Math.max(0, Math.floor(Number.isFinite(amount) ? amount : 0));
  const thuong = Math.floor(safe / 100_000);
  const remAfterThuong = safe % 100_000;
  const trung = Math.floor(remAfterThuong / 1_000);
  const ha = remAfterThuong % 1_000;

  const parts: string[] = [];
  if (thuong > 0) parts.push(`${thuong.toLocaleString()} Thượng Phẩm`);
  if (trung > 0) parts.push(`${trung.toLocaleString()} Trung Phẩm`);
  if (ha > 0 || parts.length === 0) parts.push(`${ha.toLocaleString()} Hạ Phẩm`);

  const compact =
    safe >= 100_000
      ? `${(safe / 100_000).toFixed(2)} Thượng LT`
      : safe >= 1_000
        ? `${(safe / 1_000).toFixed(1)}K LT`
        : `${safe} LT`;

  return {
    compact,
    breakdown: parts.join(' · '),
  };
}

export function getNpcBuyPrice(basePrice: number, tradeBuyMult: number, marketMult = 1): number {
  return Math.max(8, Math.round(basePrice * ECONOMY_CONFIG.NPC_BUY_MARKUP * marketMult * tradeBuyMult));
}

const NPC_RESELLABLE_CATEGORIES = new Set([
  'consumable',
  'pill',
  'bait',
  'seed',
  'material',
  'tool',
  'lure',
  'pass',
]);

export function getBlackMarketSellUnitPrice(
  item: { basePrice: number; category: string },
  isHot: boolean,
  hotMult = 1.35
): number {
  const base = Math.max(1, Math.round(item.basePrice));
  const raw = Math.max(1, Math.round(base * (isHot ? hotMult : 1.0)));
  if (NPC_RESELLABLE_CATEGORIES.has(item.category)) {
    const npcBuyFloor = getNpcBuyPrice(base, 1.0);
    return Math.max(1, Math.min(raw, npcBuyFloor - 1));
  }
  return raw;
}

export function getNpcSellPrice(basePrice: number, tradeSellMult: number, marketMult = 1): number {
  return Math.max(1, Math.round(basePrice * ECONOMY_CONFIG.NPC_SELL_RATIO * marketMult * tradeSellMult));
}

export function getSystemSellAfterTax(gross: number): { net: number; tax: number } {
  const safeGross = Math.max(1, Math.round(gross));
  const tax = Math.max(0, Math.round(safeGross * ECONOMY_CONFIG.SYSTEM_OFFICIAL_TAX_RATE));
  const net = Math.max(1, safeGross - tax);
  return { net, tax: Math.max(0, safeGross - net) };
}

export function getAuctionListingFee(price: number): number {
  const safe = Math.max(1, Math.floor(price));
  return Math.max(10, Math.round(safe * ECONOMY_CONFIG.AUCTION_LISTING_FEE_RATE));
}

export function getAuctionSellerProceeds(price: number): { proceeds: number; tax: number } {
  const safe = Math.max(1, Math.floor(price));
  const tax = Math.round(safe * ECONOMY_CONFIG.AUCTION_SALES_TAX_RATE);
  const proceeds = Math.max(1, safe - tax);
  return { proceeds, tax: Math.max(0, safe - proceeds) };
}

export function getTeleportFee(zone: ZoneId, floor = 1, baseThreat = 1): number {
  if (zone === 'hub') return 0;
  if (zone === 'rift') return 40 + Math.max(1, Math.floor(floor)) * 12;
  return Math.round(35 + Math.max(1, baseThreat) * 25);
}

export function getDungeonEntryFee(rank: RankTier): number {
  return DUNGEON_ENTRY_FEES[rank] ?? 30;
}

export function getStrictCraftFee(baseCost: number): number {
  if (baseCost <= 0) return 0;
  return Math.max(15, Math.round(baseCost * ECONOMY_CONFIG.CRAFT_FEE_MULT));
}

export function scaleStrictGoldReward(
  amount: number,
  source: 'monster' | 'quest' | 'dungeon' | 'chest' | 'cheat'
): number {
  if (amount <= 0) return 0;
  const mult =
    source === 'monster'
      ? ECONOMY_CONFIG.MONSTER_GOLD_MULT
      : source === 'quest'
        ? ECONOMY_CONFIG.QUEST_GOLD_MULT
        : source === 'dungeon'
          ? ECONOMY_CONFIG.DUNGEON_GOLD_MULT
          : source === 'chest'
            ? ECONOMY_CONFIG.CHEST_GOLD_MULT
            : ECONOMY_CONFIG.CHEAT_GOLD_MULT;
  return Math.max(1, Math.round(amount * mult));
}
