import { createStaticItem, generateRandomEquipment, SEEDS, STARTER_TOOL_IDS, STATIC_ITEMS } from '../../shared/items';
import { PASS_ITEMS } from '../../shared/races';
import { toRankTier } from '../../shared/ranks';
import type { Affix, EquipSlot, ItemCategory, ItemInstance, RankTier, Rarity } from '../../shared/types';
import { MARKET_STALL_METAS, type MarketStallKind, type MarketStallMeta } from '../../shared/zones';

export interface NpcMarketState {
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

export interface BlackMarketState {
  updatedAt: number;
  nextRefreshAt: number;
  wantedCategories: ItemCategory[];
  wantedHint: string;
  hotMultiplier: number;
  baseMultiplier: number;
  riskChance: number;
  contrabandOffers: BlackMarketOffer[];
}

const RUMORS = [
  {
    rumor: 'Tin đồn: Đại chiến Hỏa Diệm Khúc sắp nổ ra — giá Thảo Dược, Đan Dược & Huyền Thiết tăng vọt!',
    boosts: { mat_thao_duoc: 1.65, mat_huyen_thiet: 1.55, crop_huyet_sam: 1.7, pot_hp_small: 1.4 },
    dips: { mat_bang_tam: 0.72 },
  },
  {
    rumor: 'Tin đồn: Thiên Đạo ban phúc Linh Điền — giá Hạt Giống giảm mạnh, Nông Sản & Gỗ hiếm đang sốt!',
    boosts: { crop_linh_thao: 1.6, crop_tu_linh_hoa: 1.75, crop_hon_don_lien: 1.85, mat_linh_moc: 1.55 },
    dips: { seed_linh_thao: 0.65, seed_huyet_sam: 0.7, seed_tu_linh_hoa: 0.72 },
  },
  {
    rumor: 'Tin đồn: Hội Ngự Thú mở đại hội — Ngự Thú Hoàn giảm giá, Yêu Đan, Cá và Linh Nhục tăng mạnh!',
    boosts: { mat_quai_hach: 1.68, mat_yeu_thu_nhuc: 1.72, dish_thit_nuong: 1.55, dish_ca_nuong_linh: 1.6 },
    dips: { orb_basic: 0.7, orb_rare: 0.75 },
  },
  {
    rumor: 'Tin đồn: Băng Tinh Vực xuất hiện di tích — Vảy Long Ngư, Vạn Niên Băng Tâm & Băng Tuyết Liên đội giá!',
    boosts: { mat_bang_tam: 1.8, crop_bang_tuyet_lien: 1.75, mat_linh_ngoc: 1.5, mat_vay_long_ngu: 1.75 },
    dips: { mat_hoa_tinh: 0.74 },
  },
];

const BLACK_MARKET_HINTS: Array<{
  cats: ItemCategory[];
  hint: string;
}> = [
  {
    cats: ['fish', 'equipment'],
    hint: 'Thương nhân Hắc Thị đang khát CÁ HIẾM & VŨ KHÍ TỰ RÈN — trả giá gấp đôi giá niêm yết!',
  },
  {
    cats: ['crop', 'material'],
    hint: 'Quỷ Thị đang gom NÔNG SẢN/QUẢ CỔ THỤ & GỖ/KHOÁNG CHẤT làm đan dược cấm!',
  },
  {
    cats: ['fish', 'crop'],
    hint: 'Đầu bếp Hắc Ám thu mua CÁ & QUẢ QUÝ với giá cắt cổ cho yến tiệc Ma Tôn!',
  },
  {
    cats: ['equipment', 'material'],
    hint: 'Lò rèn ngầm cần gấp TRANG BỊ & NGUYÊN LIỆU rèn thần binh!',
  },
];

let currentState: NpcMarketState | null = null;
let currentBlackMarket: BlackMarketState | null = null;

export function refreshNpcMarket(): NpcMarketState {
  const now = Date.now();
  const picked = RUMORS[Math.floor(Math.random() * RUMORS.length)];
  const priceMultipliers: Record<string, number> = {};

  for (const key of Object.keys(STATIC_ITEMS)) {
    const jitter = 0.85 + Math.random() * 0.35;
    priceMultipliers[key] = Number(jitter.toFixed(2));
  }
  for (const [k, v] of Object.entries(picked.boosts)) {
    priceMultipliers[k] = v;
  }
  for (const [k, v] of Object.entries(picked.dips)) {
    priceMultipliers[k] = v;
  }

  const allSeeds = SEEDS.map((s) => s.id);
  const featuredTemplateIds = [
    'pot_hp_small',
    'pot_mp_small',
    'orb_basic',
    'orb_rare',
    'orb_epic',
    'pot_dai_hoan',
    'ticket_gacha',
    'mat_huyen_thiet',
    'mat_quai_hach',
    'bait_worm',
    'bait_herb',
    'bait_meat',
    ...allSeeds,
  ];

  currentState = {
    updatedAt: now,
    nextRefreshAt: now + 120_000,
    rumor: picked.rumor,
    priceMultipliers,
    featuredTemplateIds,
  };
  return currentState;
}

export function getNpcMarketState(): NpcMarketState {
  if (!currentState || Date.now() >= currentState.nextRefreshAt) {
    return refreshNpcMarket();
  }
  return currentState;
}

export function refreshBlackMarket(): BlackMarketState {
  const now = Date.now();
  const picked = BLACK_MARKET_HINTS[Math.floor(Math.random() * BLACK_MARKET_HINTS.length)];
  const hotMultiplier = Number((1.75 + Math.random() * 0.55).toFixed(2));
  const baseMultiplier = Number((1.15 + Math.random() * 0.25).toFixed(2));
  const riskChance = Number((0.22 + Math.random() * 0.1).toFixed(2));

  const smuggledWeapon = generateRandomEquipment({
    level: 10,
    slot: 'weapon',
    rank: Math.random() < 0.35 ? 'S' : 'A',
    luk: 35,
  });

  const contrabandOffers: BlackMarketOffer[] = [
    {
      id: `bm_wp_${now}`,
      kind: 'weapon',
      item: smuggledWeapon,
      name: `${smuggledWeapon.name} (Hàng Lậu)`,
      icon: smuggledWeapon.icon,
      rank: smuggledWeapon.rank ?? 'A',
      price: Math.max(590, Math.round(smuggledWeapon.basePrice * 2.0)),
      desc: smuggledWeapon.description,
    },
    {
      id: 'bm_chest_a',
      kind: 'static',
      templateId: 'chest_A',
      name: 'Rương Báu Cấp A (Lậu)',
      icon: '👑',
      rank: 'A',
      price: 830,
      desc: 'Rương lậu giá mềm hơn Thương Hội, có cơ hội nổ đồ S.',
    },
    {
      id: 'bm_chest_s',
      kind: 'static',
      templateId: 'chest_S',
      name: 'Rương Báu Cấp S (Cấm Tàng)',
      icon: '💎',
      rank: 'S',
      price: 1570,
      desc: 'Bảo tàng cấp S tuồn từ Bí Cảnh.',
    },
    {
      id: 'bm_bait_golden',
      kind: 'static',
      templateId: 'bait_golden',
      name: 'Mồi Hoàng Kim Long Vương',
      icon: '✨',
      rank: 'A',
      price: 190,
      desc: '+45 May Mắn câu Giao Long S & Côn Bằng SSS.',
    },
    {
      id: 'bm_seed_huyet_long',
      kind: 'static',
      templateId: 'seed_huyet_long_thu',
      name: 'Cây Giống Huyết Long Cổ Thụ',
      icon: '🎋',
      rank: 'A',
      price: 260,
      desc: 'Trồng thu Huyết Long Quả + 4 Gỗ Linh Mộc.',
    },
    {
      id: 'bm_vay_long',
      kind: 'static',
      templateId: 'mat_vay_long_ngu',
      name: 'Vảy Long Ngư (Xúc Tác)',
      icon: '🐉',
      rank: 'B',
      price: 170,
      desc: 'Xúc tác rèn vũ khí thêm +6% Hút Máu hoặc nâng cấp cần câu.',
    },
    {
      id: 'bm_ngo_dao',
      kind: 'static',
      templateId: 'mat_ngo_dao',
      name: 'Đá Ngộ Đạo (Giá Sỉ)',
      icon: '💠',
      rank: 'C',
      price: 105,
      desc: 'Tiến hóa kỹ năng F→SSS.',
    },
  ];

  currentBlackMarket = {
    updatedAt: now,
    nextRefreshAt: now + 180_000,
    wantedCategories: picked.cats,
    wantedHint: picked.hint,
    hotMultiplier,
    baseMultiplier,
    riskChance,
    contrabandOffers,
  };
  return currentBlackMarket;
}

export function getBlackMarketState(): BlackMarketState {
  if (!currentBlackMarket || Date.now() >= currentBlackMarket.nextRefreshAt) {
    return refreshBlackMarket();
  }
  return currentBlackMarket;
}

export const MAX_INVENTORY_SLOTS = 60;
export const MAX_PURCHASE_QUANTITY = 99;

export interface StallCatalogItem {
  itemId: string;
  stallKind: MarketStallKind;
  name: string;
  category: ItemCategory;
  rarity: Rarity;
  rank: RankTier;
  icon: string;
  color: string;
  basePrice: number;
  description: string;
  slot?: EquipSlot;
  basePower?: number;
  affixes?: Affix[];
  effect?: ItemInstance['effect'];
  isStaticTemplate: boolean;
}

function fromStaticTemplate(templateId: string, stallKind: MarketStallKind): StallCatalogItem | null {
  const def = STATIC_ITEMS[templateId];
  if (!def) return null;
  return {
    itemId: def.templateId,
    stallKind,
    name: def.name,
    category: def.category,
    rarity: def.rarity,
    rank: def.effect?.chestRank ?? toRankTier(def.rarity),
    icon: def.icon,
    color: def.color,
    basePrice: def.basePrice,
    description: def.description,
    effect: def.effect ? { ...def.effect } : undefined,
    isStaticTemplate: true,
  };
}

function buildCustomCatalogItem(
  item: Omit<StallCatalogItem, 'rank' | 'isStaticTemplate'> & { rank?: RankTier }
): StallCatalogItem {
  return {
    ...item,
    rank: item.rank ?? toRankTier(item.rarity),
    isStaticTemplate: false,
  };
}

function collectStaticItems(ids: readonly string[], stallKind: MarketStallKind): StallCatalogItem[] {
  const out: StallCatalogItem[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const entry = fromStaticTemplate(id, stallKind);
    if (entry) out.push(entry);
  }
  return out;
}

const FRUIT_STALL_ITEMS: StallCatalogItem[] = collectStaticItems(
  [
    'crop_linh_moc_qua',
    'crop_bo_de_qua',
    'crop_long_viem_qua',
    'crop_hoang_kim_qua',
    'crop_huyet_long_qua',
    'seed_linh_moc_thu',
    'seed_bo_de_thu',
    'seed_long_viem_qua',
    'seed_hoang_kim_thu',
    'water_flask',
  ],
  'fruit'
);

const FABRIC_STALL_ITEMS: StallCatalogItem[] = [
  buildCustomCatalogItem({
    itemId: 'fabric_dyed_silk',
    stallKind: 'fabric',
    name: 'Cuộn Lụa Nhuộm Thiên Thanh',
    category: 'material',
    rarity: 'uncommon',
    icon: '🧵',
    color: '#38bdf8',
    basePrice: 34,
    description: 'Vải lụa tơ tằm nhuộm chàm mềm mịn đặc sản Sạp Vải Nhuộm.',
  }),
  buildCustomCatalogItem({
    itemId: 'fabric_brocade_gold',
    stallKind: 'fabric',
    name: 'Gấm Thêu Chỉ Vàng',
    category: 'material',
    rarity: 'rare',
    icon: '🪡',
    color: '#facc15',
    basePrice: 78,
    description: 'Gấm quý dệt kim tuyến bền chắc, dùng trao đổi hoặc làm lễ vật.',
  }),
  buildCustomCatalogItem({
    itemId: 'fabric_cap_indigo',
    stallKind: 'fabric',
    name: 'Khăn Vấn Lụa Lam',
    category: 'equipment',
    rarity: 'common',
    icon: '🧢',
    color: '#60a5fa',
    basePrice: 44,
    slot: 'helm',
    basePower: 16,
    affixes: [{ id: 'af_int', label: '+4 INT', stat: 'int', value: 4 }],
    description: 'Khăn lụa nhuộm lam thoáng mát, tăng nhẹ Trí Tuệ.',
  }),
  buildCustomCatalogItem({
    itemId: 'fabric_robe_azure',
    stallKind: 'fabric',
    name: 'Thanh Vân Đạo Bào Nhuộm Chàm',
    category: 'equipment',
    rarity: 'uncommon',
    icon: '👘',
    color: '#456f98',
    basePrice: 68,
    slot: 'armor',
    basePower: 24,
    affixes: [
      { id: 'af_def', label: '+6 DEF', stat: 'def', value: 6 },
      { id: 'af_spd', label: '+10 Tốc Chạy', derivedKey: 'moveSpeed', value: 10 },
    ],
    description: 'Áo bào dệt lụa nhuộm chàm nhẹ bền, tăng Phòng Thủ & Tốc Chạy.',
  }),
  buildCustomCatalogItem({
    itemId: 'fabric_boots_silk',
    stallKind: 'fabric',
    name: 'Hài Vải Tơ Mềm',
    category: 'equipment',
    rarity: 'uncommon',
    icon: '🥾',
    color: '#818cf8',
    basePrice: 56,
    slot: 'boots',
    basePower: 20,
    affixes: [
      { id: 'af_agi', label: '+5 AGI', stat: 'agi', value: 5 },
      { id: 'af_dodge', label: '+3% Né Tránh', derivedKey: 'dodgeRate', value: 0.03 },
    ],
    description: 'Hài vải khâu chỉ bền, bước nhẹ như gió.',
  }),
  buildCustomCatalogItem({
    itemId: 'fabric_cloak_crimson',
    stallKind: 'fabric',
    name: 'Áo Choàng Gấm Chu Sa',
    category: 'equipment',
    rarity: 'rare',
    icon: '🧣',
    color: '#e11d48',
    basePrice: 115,
    slot: 'offhand',
    basePower: 34,
    affixes: [
      { id: 'af_cha', label: '+6 CHA', stat: 'cha', value: 6 },
      { id: 'af_def', label: '+8 DEF', stat: 'def', value: 8 },
    ],
    description: 'Áo choàng nhuộm chu sa lộng lẫy tăng Mị Lực & Phòng Thủ.',
  }),
  ...collectStaticItems(['art_substitute_talisman', 'art_revive_doll'], 'fabric'),
];

const HERB_STALL_ITEMS: StallCatalogItem[] = collectStaticItems(
  [
    'mat_thao_duoc',
    'mat_doc_thao',
    'crop_linh_thao',
    'crop_huyet_sam',
    'crop_tu_linh_hoa',
    'crop_bang_tuyet_lien',
    'seed_linh_thao',
    'seed_huyet_sam',
    'seed_tu_linh_hoa',
    'pot_hp_small',
    'pot_mp_small',
    'pot_detox',
    'pill_tu_khi',
    'bait_herb',
    'pet_elixir_treat',
  ],
  'herb'
);

const BAKERY_STALL_ITEMS: StallCatalogItem[] = [
  buildCustomCatalogItem({
    itemId: 'bakery_honey_bun',
    stallKind: 'bakery',
    name: 'Bánh Mật Thảo Nóng',
    category: 'dish',
    rarity: 'common',
    icon: '🥐',
    color: '#f59e0b',
    basePrice: 28,
    description: 'Bánh nướng mới ra lò thơm mật thảo, hồi +45 No & +60 HP.',
    effect: { restoreHunger: 45, healHp: 60 },
  }),
  buildCustomCatalogItem({
    itemId: 'bakery_lotus_cake',
    stallKind: 'bakery',
    name: 'Bánh Sen Ngàn Lớp',
    category: 'dish',
    rarity: 'uncommon',
    icon: '🥮',
    color: '#fbbf24',
    basePrice: 52,
    description: 'Bánh nhân hạt sen thanh ngọt, hồi +65 No, +110 HP & +60 MP.',
    effect: { restoreHunger: 65, healHp: 110, healMp: 60 },
  }),
  ...collectStaticItems(
    [
      'food_ration',
      'water_flask',
      'dish_thit_nuong',
      'dish_ca_nuong_linh',
      'dish_tra_bang',
      'dish_canh_sam',
      'pill_tich_coc',
    ],
    'bakery'
  ),
];

export const STALL_CATALOGS: Record<Exclude<MarketStallKind, 'general'>, StallCatalogItem[]> = {
  fruit: FRUIT_STALL_ITEMS,
  fabric: FABRIC_STALL_ITEMS,
  herb: HERB_STALL_ITEMS,
  bakery: BAKERY_STALL_ITEMS,
};

export const GENERAL_FIXED_ITEM_IDS: string[] = [
  ...STARTER_TOOL_IDS,
  'orb_basic',
  'pot_hp_small',
  'pot_mp_small',
  'pot_hp_medium',
  'pot_mp_medium',
  'pot_detox',
    'food_ration',
    'pet_kibble',
    'water_flask',
    'orb_rare',
    'bait_worm',
    'bait_herb',
    'bait_meat',
    'lure_spoon',
    'lure_minnow',
    'lure_crank',
    'lure_dragon',
    'pet_elixir_treat',
  ...SEEDS.map((s) => s.id),
  ...PASS_ITEMS.map((p) => p.id),
];

export function getStallMeta(stallKind: MarketStallKind): MarketStallMeta {
  return MARKET_STALL_METAS[stallKind] ?? MARKET_STALL_METAS.general;
}

export function getStallCatalog(stallKind: MarketStallKind): StallCatalogItem[] {
  if (stallKind !== 'general') {
    return STALL_CATALOGS[stallKind] ?? [];
  }
  return collectStaticItems(GENERAL_FIXED_ITEM_IDS, 'general');
}

export function findStallCatalogItem(
  stallKind: MarketStallKind,
  itemId: string,
  mode: 'fixed' | 'dynamic' = 'fixed'
): StallCatalogItem | null {
  if (stallKind !== 'general') {
    return STALL_CATALOGS[stallKind]?.find((it) => it.itemId === itemId) ?? null;
  }

  if (mode === 'dynamic') {
    const npc = getNpcMarketState();
    if (!npc.featuredTemplateIds.includes(itemId)) {
      return null;
    }
    return fromStaticTemplate(itemId, 'general');
  }

  const fixedMatch = getStallCatalog('general').find((it) => it.itemId === itemId);
  if (fixedMatch) return fixedMatch;

  for (const kind of Object.keys(STALL_CATALOGS) as Array<Exclude<MarketStallKind, 'general'>>) {
    const stallMatch = STALL_CATALOGS[kind].find((it) => it.itemId === itemId);
    if (stallMatch) return stallMatch;
  }

  const fallbackStatic = fromStaticTemplate(itemId, 'general');
  if (fallbackStatic && fallbackStatic.category !== 'map') {
    return fallbackStatic;
  }
  return null;
}

export function buildItemInstanceFromCatalog(def: StallCatalogItem, quantity = 1): ItemInstance {
  const safeQty = Math.max(1, Math.min(MAX_PURCHASE_QUANTITY, Math.floor(quantity)));
  if (def.isStaticTemplate && STATIC_ITEMS[def.itemId]) {
    return createStaticItem(def.itemId, safeQty);
  }
  return {
    uid: `itm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    templateId: def.itemId,
    name: def.name,
    category: def.category,
    rarity: def.rarity,
    rank: def.rank,
    quantity: safeQty,
    slot: def.slot,
    basePower: def.basePower,
    affixes: def.affixes ? def.affixes.map((a) => ({ ...a })) : undefined,
    icon: def.icon,
    color: def.color,
    basePrice: def.basePrice,
    description: def.description,
    effect: def.effect ? { ...def.effect } : undefined,
  };
}

export function canInventoryFitItem(
  inventory: ItemInstance[],
  item: Pick<ItemInstance, 'templateId' | 'category'>,
  quantity = 1,
  maxSlots = MAX_INVENTORY_SLOTS
): { ok: boolean; slotsUsed: number; slotsNeeded: number; maxSlots: number; reason?: string } {
  const safeQty = Math.max(1, Math.floor(quantity));
  const slotsUsed = Array.isArray(inventory) ? inventory.length : 0;
  let slotsNeeded = 0;
  if (item.category === 'equipment') {
    slotsNeeded = safeQty;
  } else {
    const hasExistingStack = Array.isArray(inventory) && inventory.some((i) => i.templateId === item.templateId);
    slotsNeeded = hasExistingStack ? 0 : 1;
  }
  const ok = slotsUsed + slotsNeeded <= maxSlots;
  return {
    ok,
    slotsUsed,
    slotsNeeded,
    maxSlots,
    reason: ok
      ? undefined
      : `Túi đồ không đủ chỗ (${slotsUsed}/${maxSlots} ô, cần thêm ${slotsNeeded} ô trống)! Hãy bán hoặc dọn bớt đồ trước khi mua.`,
  };
}
