import { generateRandomEquipment, SEEDS, STATIC_ITEMS } from '../../shared/items';
import type { ItemCategory, ItemInstance } from '../../shared/types';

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
