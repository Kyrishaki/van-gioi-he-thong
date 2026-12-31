import type { ItemInstance, RankTier, Rarity, TerrainKind, ZoneId } from './types';
import { RANK_META, RANK_ORDER, rankToLegacyRarity } from './ranks';

export interface FishingSpotDef {
  id: string;
  name: string;
  icon: string;
  minLevel: number;
  ranks: RankTier[];
  color: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  requiredWaterLabel: string;
  desc: string;
}

export interface WaterProximityInfo {
  canFish: boolean;
  waterKind: 'lake' | 'swamp_lake' | 'ice_lake' | 'ocean' | 'void_sea' | null;
  locationLabel: string;
  allowedSpotIds: string[];
  nearestWaterDistM?: number;
  nearestWaterLabel?: string;
  nearestWaterX?: number;
  nearestWaterY?: number;
  reason?: string;
}

export const DEFAULT_LAND_FISHING_LOCATION: WaterProximityInfo = {
  canFish: false,
  waterKind: null,
  locationLabel: 'Đất liền',
  allowedSpotIds: [],
  reason: 'Bạn đang đứng trên đất liền! Hãy di chuyển ra bờ Hồ hoặc tới Biển Sâu (Long Cung) mới có thể câu cá.',
};

export interface FishingRodDef {
  rank: RankTier;
  name: string;
  icon: string;
  luckBonus: number;
  barSize: number;
  upgradeGold: number;
  upgradeMaterials: Array<{ templateId: string; name: string; count: number }>;
}

export interface FishingBaitDef {
  templateId: string;
  name: string;
  icon: string;
  luckBonus: number;
  weightBonus: number;
  price: number;
}

export interface FishingLureDef {
  templateId: string;
  name: string;
  icon: string;
  rank: RankTier;
  maxDurability: number;
  luckBonus: number;
  weightBonus: number;
  predatorBonus: number;
  price: number;
  desc: string;
}

export const FISHING_LURES: FishingLureDef[] = [
  {
    templateId: 'lure_spoon',
    name: 'Mồi Lure Thìa Đồng',
    icon: '🥄',
    rank: 'D',
    maxDurability: 18,
    luckBonus: 10,
    weightBonus: 1.18,
    predatorBonus: 1.45,
    price: 90,
    desc: 'Lure kim loại phản sáng, tái sử dụng 18 lần, thu hút cá săn mồi nhỏ.',
  },
  {
    templateId: 'lure_minnow',
    name: 'Mồi Lure Cá Sắt (Minnow)',
    icon: '🪝',
    rank: 'C',
    maxDurability: 25,
    luckBonus: 22,
    weightBonus: 1.35,
    predatorBonus: 1.75,
    price: 210,
    desc: 'Mô phỏng cá nhỏ bơi giật, tăng 75% tỉ lệ dính cá săn mồi.',
  },
  {
    templateId: 'lure_crank',
    name: 'Mồi Lure Huyền Thiết',
    icon: '⚙️',
    rank: 'A',
    maxDurability: 32,
    luckBonus: 38,
    weightBonus: 1.55,
    predatorBonus: 2.1,
    price: 460,
    desc: 'Mồi giả lặn sâu chuyên săn Cá Mập, Cá Voi và cá biển lớn.',
  },
  {
    templateId: 'lure_dragon',
    name: 'Mồi Lure Long Lân',
    icon: '🐲',
    rank: 'SSS',
    maxDurability: 45,
    luckBonus: 60,
    weightBonus: 1.85,
    predatorBonus: 2.6,
    price: 980,
    desc: 'Mồi giả chế từ vảy giao long, dẫn dụ Giao Long & Côn Bằng SSS.',
  },
];

export const LURE_MAP: Record<string, FishingLureDef> = Object.fromEntries(
  FISHING_LURES.map((l) => [l.templateId, l])
);

export const PREDATOR_FISH_IDS = new Set([
  'fish_tre',
  'fish_kiem',
  'fish_luon',
  'fish_map',
  'fish_voi',
  'fish_giao_long',
  'fish_huyet_long',
  'fish_con_bang',
]);

export function getFishingLocationForZone(zone: ZoneId): WaterProximityInfo {
  if (zone === 'hub' || zone === 'open_world' || zone === 'forest') {
    return {
      canFish: true,
      waterKind: 'lake',
      locationLabel: 'Hồ Vạn Giới & Suối Thanh Mộc',
      allowedSpotIds: ['spot_hub_lake'],
      nearestWaterDistM: 0,
      nearestWaterLabel: 'Hồ Vạn Giới',
    };
  }
  if (zone === 'poison_swamp') {
    return {
      canFish: true,
      waterKind: 'swamp_lake',
      locationLabel: 'Đầm Lầy Vạn Độc',
      allowedSpotIds: ['spot_hub_lake', 'spot_swamp'],
      nearestWaterDistM: 0,
      nearestWaterLabel: 'Đầm Lầy Vạn Độc',
    };
  }
  if (zone === 'glacier') {
    return {
      canFish: true,
      waterKind: 'ice_lake',
      locationLabel: 'Băng Hồ Tuyệt Vực',
      allowedSpotIds: ['spot_hub_lake', 'spot_glacier'],
      nearestWaterDistM: 0,
      nearestWaterLabel: 'Băng Hồ Tuyệt Vực',
    };
  }
  if (zone === 'deep_ocean') {
    return {
      canFish: true,
      waterKind: 'ocean',
      locationLabel: 'Long Cung Biển Sâu',
      allowedSpotIds: ['spot_hub_lake', 'spot_ocean'],
      nearestWaterDistM: 0,
      nearestWaterLabel: 'Long Cung Biển Sâu',
    };
  }
  if (zone === 'heaven_realm' || zone === 'sky_islands' || zone === 'chaos_abyss') {
    return {
      canFish: true,
      waterKind: 'void_sea',
      locationLabel: 'Hồ Tinh Hà Tiên Vực',
      allowedSpotIds: ['spot_hub_lake', 'spot_ocean', 'spot_void_sea'],
      nearestWaterDistM: 0,
      nearestWaterLabel: 'Hồ Tinh Hà',
    };
  }
  return {
    canFish: false,
    waterKind: null,
    locationLabel: 'Đất khô (Không có vùng nước)',
    allowedSpotIds: [],
    reason:
      'Vùng hiện tại không có hồ hay biển. Hãy sang Vạn Giới Thành, Đại Lục, Thanh Mộc Lâm, Đầm Lầy, Băng Tinh Cốc, Long Cung hoặc Thiên Giới để câu cá.',
  };
}

export function validateFishingCast(params: {
  hasRod: boolean;
  mode: 'bait' | 'lure';
  baitCount: number;
  lureCount: number;
  location: WaterProximityInfo;
  spotId: string;
  charLevel: number;
  spotMinLevel: number;
  quickMode: boolean;
}): { ok: boolean; reason?: string } {
  if (!params.hasRod) {
    return { ok: false, reason: 'Cần có Cần Câu trong túi đồ mới thể thả cần.' };
  }
  if (!params.location.canFish || !params.location.allowedSpotIds.includes(params.spotId)) {
    return {
      ok: false,
      reason: params.location.reason ?? 'Vùng hiện tại không phù hợp với bãi câu này.',
    };
  }
  if (params.charLevel < params.spotMinLevel) {
    return { ok: false, reason: `Cần đạt cấp ${params.spotMinLevel} để câu tại bãi này.` };
  }
  if (params.mode === 'bait') {
    if (params.baitCount < 1) {
      return { ok: false, reason: 'Hết mồi tươi! Hãy mua thêm mồi hoặc chuyển sang Câu Lure.' };
    }
  } else {
    if (params.lureCount < 1) {
      return { ok: false, reason: 'Chưa có Mồi Lure đã chọn! Hãy mua Lure tại cửa hàng.' };
    }
    if (params.quickMode) {
      return { ok: false, reason: 'Câu Lure cần kéo cần thủ công, không hỗ trợ Câu nhanh.' };
    }
  }
  return { ok: true };
}

export interface FishSpeciesDef {
  id: string;
  name: string;
  icon: string;
  rank: RankTier;
  color: string;
  minKg: number;
  maxKg: number;
  basePrice: number;
  desc: string;
}

export const MAX_DAILY_AUTO_FISH = 50;

export function getLocalDayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyAutoFishStatus(
  fishing?: { dailyAutoDate?: string; dailyAutoCount?: number },
  now = Date.now()
): { used: number; limit: number; remaining: number; dayKey: string } {
  const dayKey = getLocalDayKey(now);
  const used = fishing?.dailyAutoDate === dayKey ? Math.max(0, Math.floor(fishing.dailyAutoCount ?? 0)) : 0;
  return {
    used,
    limit: MAX_DAILY_AUTO_FISH,
    remaining: Math.max(0, MAX_DAILY_AUTO_FISH - used),
    dayKey,
  };
}

export const FISHING_SPOTS: FishingSpotDef[] = [
  {
    id: 'spot_hub_lake',
    name: 'Hồ Vạn Giới (Thanh Bình)',
    icon: '🏞️',
    minLevel: 1,
    ranks: ['F', 'D', 'C'],
    color: '#4ade80',
    difficulty: 1,
    requiredWaterLabel: 'Bờ Hồ / Suối Nước / Biển',
    desc: 'Nước êm ả, phù hợp tân thủ luyện câu và kiếm cá F–C.',
  },
  {
    id: 'spot_swamp',
    name: 'Đầm Lầy Vạn Độc',
    icon: '🧪',
    minLevel: 24,
    ranks: ['D', 'C', 'B'],
    color: '#a3e635',
    difficulty: 2,
    requiredWaterLabel: 'Đầm Lầy Nước',
    desc: 'Nhiều loài cá da trơn & giáp xác giá trị cao.',
  },
  {
    id: 'spot_glacier',
    name: 'Băng Hồ Tuyệt Vực',
    icon: '❄️',
    minLevel: 45,
    ranks: ['C', 'B', 'A'],
    color: '#38bdf8',
    difficulty: 3,
    requiredWaterLabel: 'Hồ Băng Tuyệt Vực',
    desc: 'Nơi Cá Kiếm Lam Băng và Ngư Phượng Băng Tâm ẩn mình.',
  },
  {
    id: 'spot_ocean',
    name: 'Long Cung Biển Sâu',
    icon: '🌊',
    minLevel: 65,
    ranks: ['B', 'A', 'S'],
    color: '#06b6d4',
    difficulty: 4,
    requiredWaterLabel: 'Long Cung Biển Sâu / Hồ Thần Vực',
    desc: 'Vùng biển sâu nhiều thủy tộc long mạch & Vảy Long Ngư.',
  },
  {
    id: 'spot_void_sea',
    name: 'Tinh Hà Hư Không',
    icon: '🌌',
    minLevel: 120,
    ranks: ['A', 'S', 'SSS'],
    color: '#fde047',
    difficulty: 5,
    requiredWaterLabel: 'Hồ Thiên Giới / Đảo Trời / Hỗn Độn',
    desc: 'Biển sao cổ đại, cơ hội câu Thái Cổ Côn Bằng & Hồng Mông Long Quy.',
  },
];

export function evaluateFishingLocation(params: {
  zone: ZoneId;
  terrain: TerrainKind | null;
  nearWaterNode?: boolean;
  nearWaterPatchDist?: number;
  nearestWaterLabel?: string;
  nearestWaterDistM?: number;
  nearestWaterX?: number;
  nearestWaterY?: number;
}): WaterProximityInfo {
  if (params.zone === 'deep_ocean') {
    return {
      canFish: true,
      waterKind: 'ocean',
      locationLabel: '🌊 Long Cung Biển Sâu',
      allowedSpotIds: ['spot_hub_lake', 'spot_ocean'],
      nearestWaterDistM: 0,
      nearestWaterLabel: 'Long Cung Biển Sâu',
    };
  }

  const atWater =
    params.terrain === 'water' ||
    Boolean(params.nearWaterNode) ||
    (params.nearWaterPatchDist !== undefined && params.nearWaterPatchDist <= 95);
  const atSwamp = params.terrain === 'swamp' || (atWater && params.zone === 'poison_swamp');

  if (atWater && (params.zone === 'chaos_abyss' || params.zone === 'sky_islands' || params.zone === 'heaven_realm')) {
    return {
      canFish: true,
      waterKind: 'void_sea',
      locationLabel: params.nearestWaterLabel || '🌌 Hồ Tinh Hà / Tiên Vực',
      allowedSpotIds: ['spot_hub_lake', 'spot_ocean', 'spot_void_sea'],
      nearestWaterDistM: 0,
      nearestWaterLabel: params.nearestWaterLabel,
    };
  }

  if (atWater && params.zone === 'glacier') {
    return {
      canFish: true,
      waterKind: 'ice_lake',
      locationLabel: params.nearestWaterLabel || '❄️ Băng Hồ Tuyệt Vực',
      allowedSpotIds: ['spot_hub_lake', 'spot_glacier'],
      nearestWaterDistM: 0,
      nearestWaterLabel: params.nearestWaterLabel,
    };
  }

  if (atSwamp) {
    return {
      canFish: true,
      waterKind: 'swamp_lake',
      locationLabel: params.nearestWaterLabel || '🧪 Đầm Lầy Vạn Độc',
      allowedSpotIds: ['spot_hub_lake', 'spot_swamp'],
      nearestWaterDistM: 0,
      nearestWaterLabel: params.nearestWaterLabel,
    };
  }

  if (atWater) {
    return {
      canFish: true,
      waterKind: 'lake',
      locationLabel: params.nearestWaterLabel || '🌊 Hồ Nước Tự Nhiên',
      allowedSpotIds: ['spot_hub_lake'],
      nearestWaterDistM: 0,
      nearestWaterLabel: params.nearestWaterLabel,
    };
  }

  const hasLocalWater =
    params.nearestWaterDistM !== undefined && params.nearestWaterDistM >= 0;
  return {
    canFish: false,
    waterKind: null,
    locationLabel: 'Đất liền',
    allowedSpotIds: [],
    nearestWaterDistM: params.nearestWaterDistM,
    nearestWaterLabel: params.nearestWaterLabel,
    nearestWaterX: params.nearestWaterX,
    nearestWaterY: params.nearestWaterY,
    reason: hasLocalWater
      ? `Bạn đang đứng trên đất liền! Hãy di chuyển tới ${params.nearestWaterLabel ?? 'bờ Hồ gần nhất'} (cách ~${params.nearestWaterDistM}m) mới câu cá được.`
      : 'Khu vực này không có hồ hay biển! Hãy về Hồ Vạn Giới (Thành Chính) hoặc đi tới Biển Sâu (Long Cung) để câu cá.',
  };
}

export const FISHING_RODS: FishingRodDef[] = [
  {
    rank: 'F',
    name: 'Cần Trúc Tân Thủ',
    icon: '🎋',
    luckBonus: 0,
    barSize: 0.26,
    upgradeGold: 0,
    upgradeMaterials: [],
  },
  {
    rank: 'D',
    name: 'Cần Linh Mộc Tinh Chế',
    icon: '🪵',
    luckBonus: 12,
    barSize: 0.3,
    upgradeGold: 120,
    upgradeMaterials: [{ templateId: 'mat_linh_moc', name: 'Gỗ Linh Mộc', count: 3 }],
  },
  {
    rank: 'C',
    name: 'Cần Huyền Thiết Lôi Cương',
    icon: '🎣',
    luckBonus: 24,
    barSize: 0.34,
    upgradeGold: 280,
    upgradeMaterials: [
      { templateId: 'mat_linh_moc', name: 'Gỗ Linh Mộc', count: 4 },
      { templateId: 'mat_huyen_thiet', name: 'Huyền Thiết Tinh Khoáng', count: 3 },
    ],
  },
  {
    rank: 'A',
    name: 'Cần Băng Hỏa Giao Long',
    icon: '🐉',
    luckBonus: 42,
    barSize: 0.39,
    upgradeGold: 620,
    upgradeMaterials: [
      { templateId: 'mat_linh_moc', name: 'Gỗ Linh Mộc', count: 6 },
      { templateId: 'mat_vay_long_ngu', name: 'Vảy Long Ngư', count: 3 },
      { templateId: 'mat_linh_ngoc', name: 'Thái Cổ Linh Ngọc', count: 2 },
    ],
  },
  {
    rank: 'SSS',
    name: 'Cần Câu Khương Tử Nha (Hồng Mông)',
    icon: '👑',
    luckBonus: 68,
    barSize: 0.44,
    upgradeGold: 1400,
    upgradeMaterials: [
      { templateId: 'mat_linh_moc', name: 'Gỗ Linh Mộc', count: 10 },
      { templateId: 'mat_vay_long_ngu', name: 'Vảy Long Ngư', count: 6 },
      { templateId: 'mat_hu_khong_tinh', name: 'Hư Không Tinh Thạch', count: 3 },
    ],
  },
];

export const FISHING_BAITS: FishingBaitDef[] = [
  {
    templateId: 'bait_worm',
    name: 'Mồi Giun Linh Khí',
    icon: '🪱',
    luckBonus: 4,
    weightBonus: 1.0,
    price: 12,
  },
  {
    templateId: 'bait_herb',
    name: 'Mồi Thảo Dược Thơm',
    icon: '🌿',
    luckBonus: 14,
    weightBonus: 1.15,
    price: 35,
  },
  {
    templateId: 'bait_meat',
    name: 'Mồi Yêu Thú Thịt Tươi',
    icon: '🥩',
    luckBonus: 26,
    weightBonus: 1.32,
    price: 75,
  },
  {
    templateId: 'bait_golden',
    name: 'Mồi Hoàng Kim Long Vương',
    icon: '✨',
    luckBonus: 45,
    weightBonus: 1.6,
    price: 170,
  },
];

export const FISH_SPECIES: FishSpeciesDef[] = [
  {
    id: 'fish_chep',
    name: 'Cá Chép Linh Khí',
    icon: '🐟',
    rank: 'F',
    color: RANK_META.F.color,
    minKg: 0.8,
    maxKg: 3.5,
    basePrice: 28,
    desc: 'Cá chép phổ biến hấp thụ linh khí hồ nước ngọt.',
  },
  {
    id: 'fish_ro',
    name: 'Cá Rô Đá Vân Xanh',
    icon: '🐠',
    rank: 'F',
    color: RANK_META.F.color,
    minKg: 0.5,
    maxKg: 2.2,
    basePrice: 24,
    desc: 'Nhỏ gọn, thịt chắc, dễ câu ở hồ tân thủ.',
  },
  {
    id: 'fish_tre',
    name: 'Cá Trê Đầm Lầy',
    icon: '🐡',
    rank: 'D',
    color: RANK_META.D.color,
    minKg: 2.0,
    maxKg: 7.5,
    basePrice: 58,
    desc: 'Sống dưới bùn sâu, dai sức và giàu linh lực.',
  },
  {
    id: 'fish_tom',
    name: 'Tôm Thúy Ngọc',
    icon: '🦐',
    rank: 'D',
    color: RANK_META.D.color,
    minKg: 0.6,
    maxKg: 2.8,
    basePrice: 66,
    desc: 'Vỏ trong suốt như phỉ thúy, được Thương Hội ưa chuộng.',
  },
  {
    id: 'fish_cua',
    name: 'Cua Thiết Giáp Nhỏ',
    icon: '🦀',
    rank: 'D',
    color: RANK_META.D.color,
    minKg: 1.4,
    maxKg: 5.5,
    basePrice: 62,
    desc: 'Càng cứng như thép, thường bán giá cao ở Chợ Đen.',
  },
  {
    id: 'fish_kiem',
    name: 'Cá Kiếm Lam Băng',
    icon: '🗡️',
    rank: 'C',
    color: RANK_META.C.color,
    minKg: 5.0,
    maxKg: 18.0,
    basePrice: 125,
    desc: 'Mũi nhọn chứa hàn khí sắc bén.',
  },
  {
    id: 'fish_luon',
    name: 'Lươn Điện Cổ',
    icon: '⚡',
    rank: 'C',
    color: RANK_META.C.color,
    minKg: 3.0,
    maxKg: 12.0,
    basePrice: 118,
    desc: 'Phóng tia lôi điện nhẹ khi kéo lên bờ.',
  },
  {
    id: 'fish_muc',
    name: 'Mực Hắc Ám Đáy Sâu',
    icon: '🦑',
    rank: 'C',
    color: RANK_META.C.color,
    minKg: 4.5,
    maxKg: 15.0,
    basePrice: 132,
    desc: 'Mực đen dùng chế mực vẽ phù chú cực hiếm.',
  },
  {
    id: 'fish_map',
    name: 'Cá Mập Huyết Sát',
    icon: '🦈',
    rank: 'B',
    color: RANK_META.B.color,
    minKg: 18.0,
    maxKg: 55.0,
    basePrice: 235,
    desc: 'Hung thú biển sâu, kéo lên rất vất vả nhưng giá trị cao.',
  },
  {
    id: 'fish_rua',
    name: 'Quy Thần Kim Giáp',
    icon: '🐢',
    rank: 'B',
    color: RANK_META.B.color,
    minKg: 15.0,
    maxKg: 48.0,
    basePrice: 250,
    desc: 'Mai rùa khắc đạo văn cổ, dễ rơi Vảy Long Ngư.',
  },
  {
    id: 'fish_voi',
    name: 'Cá Voi Tinh Không',
    icon: '🐋',
    rank: 'A',
    color: RANK_META.A.color,
    minKg: 60.0,
    maxKg: 180.0,
    basePrice: 460,
    desc: 'Sinh vật khổng lồ bơi giữa tinh hà và biển sâu.',
  },
  {
    id: 'fish_phuong',
    name: 'Ngư Phượng Băng Tâm',
    icon: '🦚',
    rank: 'A',
    color: RANK_META.A.color,
    minKg: 12.0,
    maxKg: 35.0,
    basePrice: 490,
    desc: 'Lông vây rực sáng băng tinh, cực phẩm giới ẩm thực.',
  },
  {
    id: 'fish_giao_long',
    name: 'Bạch Kim Giao Long',
    icon: '🐲',
    rank: 'S',
    color: RANK_META.S.color,
    minKg: 85.0,
    maxKg: 240.0,
    basePrice: 880,
    desc: 'Giao long sắp hóa rồng, giá trị chấn động Chợ Đen.',
  },
  {
    id: 'fish_huyet_long',
    name: 'Xích Huyết Long Ngư',
    icon: '🏮',
    rank: 'S',
    color: RANK_META.S.color,
    minKg: 50.0,
    maxKg: 150.0,
    basePrice: 920,
    desc: 'Vảy đỏ như máu rồng, rớt nhiều Vảy Long Ngư để rèn thần binh.',
  },
  {
    id: 'fish_con_bang',
    name: 'Thái Cổ Côn Bằng Ngư',
    icon: '🌌',
    rank: 'SSS',
    color: RANK_META.SSS.color,
    minKg: 220.0,
    maxKg: 650.0,
    basePrice: 1850,
    desc: 'Thần thú biển tinh hà truyền thuyết, hóa Côn bằng một cái vẫy đuôi.',
  },
  {
    id: 'fish_hong_mong',
    name: 'Hồng Mông Long Quy',
    icon: '👑',
    rank: 'SSS',
    color: RANK_META.SSS.color,
    minKg: 300.0,
    maxKg: 880.0,
    basePrice: 2100,
    desc: 'Thần quy cõng đạo ấn Hồng Mông — báu vật tối thượng của ngư sư.',
  },
];

export const FISH_MAP: Record<string, FishSpeciesDef> = Object.fromEntries(
  FISH_SPECIES.map((f) => [f.id, f])
);

/**
 * Giá Niêm Yết Hệ Thống cố định (0% thuế, 0% rủi ro Tuần Tra, không phụ thuộc thị giá biến động).
 */
export function getSystemOfficialPrice(item: ItemInstance): number {
  const rankIdx = item.rank ? Math.max(0, RANK_ORDER.indexOf(item.rank)) : 0;
  const enhanceBonus = item.enhanceLevel ? 1 + item.enhanceLevel * 0.14 : 1;
  return Math.max(5, Math.round(item.basePrice * 0.85 * enhanceBonus + rankIdx * 4));
}

export function getRodForRank(rank: RankTier): FishingRodDef {
  const idx = FISHING_RODS.findIndex((r) => r.rank === rank);
  return FISHING_RODS[idx >= 0 ? idx : 0];
}

export function getNextFishingRod(rank: RankTier): FishingRodDef | null {
  const idx = FISHING_RODS.findIndex((r) => r.rank === rank);
  if (idx < 0 || idx >= FISHING_RODS.length - 1) return null;
  return FISHING_RODS[idx + 1];
}

export function rollFishingCatch(params: {
  spotId: string;
  rodRank: RankTier;
  baitId?: string | null;
  lureId?: string | null;
  luk: number;
  manualBonus?: boolean;
}): {
  fishItem: ItemInstance;
  species: FishSpeciesDef;
  weightKg: number;
  bonusMaterialId?: string;
  bonusChestRank?: RankTier;
} {
  const spot = FISHING_SPOTS.find((s) => s.id === params.spotId) ?? FISHING_SPOTS[0];
  const rod = getRodForRank(params.rodRank);
  const bait = FISHING_BAITS.find((b) => b.templateId === params.baitId);
  const lure = params.lureId ? LURE_MAP[params.lureId] : undefined;

  const luckScore =
    params.luk * 0.35 +
    rod.luckBonus +
    (bait?.luckBonus ?? 0) +
    (lure?.luckBonus ?? 0) +
    (params.manualBonus ? 14 : 0);

  const pool = FISH_SPECIES.filter((f) => spot.ranks.includes(f.rank));
  const candidates = pool.length > 0 ? pool : FISH_SPECIES;

  // Higher rank inside spot gets boosted by luckScore; lures strongly attract predators
  const weighted = candidates.map((f) => {
    const posInSpot = spot.ranks.indexOf(f.rank);
    const baseRankWeight =
      posInSpot === 0
        ? Math.max(18, 65 - luckScore * 0.45)
        : posInSpot === 1
          ? 28 + luckScore * 0.35
          : 10 + luckScore * 0.48;
    const predatorMult = lure && PREDATOR_FISH_IDS.has(f.id) ? lure.predatorBonus : 1;
    return { fish: f, weight: Math.max(4, baseRankWeight * predatorMult) };
  });

  const totalW = weighted.reduce((s, w) => s + w.weight, 0);
  let r = Math.random() * totalW;
  let picked = weighted[0].fish;
  for (const w of weighted) {
    r -= w.weight;
    if (r <= 0) {
      picked = w.fish;
      break;
    }
  }

  const giantMult = params.manualBonus && Math.random() < 0.25 ? 1.45 : 1.0;
  const weightRatio = Math.random();
  const weightMult = lure ? lure.weightBonus : (bait?.weightBonus ?? 1);
  const rawKg =
    (picked.minKg + (picked.maxKg - picked.minKg) * weightRatio) *
    weightMult *
    giantMult;
  const weightKg = Number(rawKg.toFixed(1));
  const adjustedPrice = Math.round(picked.basePrice * (0.85 + weightRatio * 0.75) * giantMult);
  const rarity: Rarity = rankToLegacyRarity(picked.rank);

  const fishItem: ItemInstance = {
    uid: `fish_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    templateId: picked.id,
    name: `${picked.name} (${weightKg}kg)`,
    category: 'fish',
    rarity,
    rank: picked.rank,
    quantity: 1,
    icon: picked.icon,
    color: picked.color,
    basePrice: adjustedPrice,
    weightKg,
    description: `${picked.desc} Cân nặng: ${weightKg}kg • Có thể bán Hệ Thống, bán Chợ Đen hoặc nấu ăn.`,
  };

  const fishRankIdx = RANK_ORDER.indexOf(picked.rank);
  const bonusMaterialId =
    fishRankIdx >= 3 && Math.random() < (fishRankIdx >= 5 ? 0.85 : 0.45)
      ? 'mat_vay_long_ngu'
      : undefined;

  let bonusChestRank: RankTier | undefined;
  if (fishRankIdx >= 5 && Math.random() < 0.45) {
    bonusChestRank = picked.rank;
  } else if (RANK_ORDER.indexOf(params.rodRank) >= 4 && Math.random() < 0.22) {
    bonusChestRank = 'B';
  }

  return {
    fishItem,
    species: picked,
    weightKg,
    bonusMaterialId,
    bonusChestRank,
  };
}
