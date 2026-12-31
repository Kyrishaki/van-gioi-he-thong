import type { RankTier, RealmId, RiftModifier, SystemGenre, ZoneId } from './types';
import { rollFor, shuffle } from './worldVariety';
import { RANK_META } from './ranks';

export interface ZoneDef {
  id: ZoneId;
  name: string;
  subtitle: string;
  icon: string;
  minLevel: number;
  width: number;
  height: number;
  bgColor: string;
  gridColor: string;
  accentColor: string;
  isSafe: boolean;
  isOpenWorld?: boolean;
  baseThreat?: number;
  theme?: SystemGenre;
  realm?: RealmId;
  neighbors?: ZoneId[];
  description: string;
}

export type MarketStallKind = 'fruit' | 'fabric' | 'herb' | 'bakery' | 'general';

export type MarketStallId =
  | 'stall_fruit'
  | 'stall_fabric'
  | 'stall_herb'
  | 'stall_bakery'
  | 'general';

export interface MarketStallMeta {
  stallIndex: number | null;
  stallId: MarketStallId;
  stallKind: MarketStallKind;
  label: string;
  subtitle: string;
  icon: string;
  color: string;
}

export const MARKET_STALL_METAS: Record<MarketStallKind, MarketStallMeta> = {
  fruit: {
    stallIndex: 0,
    stallId: 'stall_fruit',
    stallKind: 'fruit',
    label: 'Sạp trái cây',
    subtitle: 'Trái cây linh khí, nông sản & hạt giống cổ thụ',
    icon: '🍎',
    color: '#cf5938',
  },
  fabric: {
    stallIndex: 1,
    stallId: 'stall_fabric',
    stallKind: 'fabric',
    label: 'Sạp vải nhuộm',
    subtitle: 'Vải lụa nhuộm màu, y phục & bảo vật dệt may',
    icon: '🧵',
    color: '#456f98',
  },
  herb: {
    stallIndex: 2,
    stallId: 'stall_herb',
    stallKind: 'herb',
    label: 'Sạp thảo mộc',
    subtitle: 'Linh thảo, dược liệu, đan dược & hạt giống thảo mộc',
    icon: '🌿',
    color: '#498564',
  },
  bakery: {
    stallIndex: 3,
    stallId: 'stall_bakery',
    stallKind: 'bakery',
    label: 'Lò bánh',
    subtitle: 'Bánh nướng nóng, lương khô & mỹ thực bồi bổ',
    icon: '🥖',
    color: '#c58a42',
  },
  general: {
    stallIndex: null,
    stallId: 'general',
    stallKind: 'general',
    label: 'Thương Hội Vạn Giới',
    subtitle: 'Chợ Tổng Hợp — Đầy đủ công cụ, bản đồ, lệnh bài, chợ đen & đấu giá',
    icon: '🏪',
    color: '#facc15',
  },
};

export const STREET_STALL_KINDS: readonly Exclude<MarketStallKind, 'general'>[] = [
  'fruit',
  'fabric',
  'herb',
  'bakery',
] as const;

export function resolveMarketStallMeta(input?: {
  stallId?: string | null;
  stallKind?: string | null;
  stall?: number | null;
  label?: string | null;
}): MarketStallMeta {
  if (input) {
    if (input.stallKind && input.stallKind in MARKET_STALL_METAS) {
      return MARKET_STALL_METAS[input.stallKind as MarketStallKind];
    }
    if (input.stallId) {
      const byId = Object.values(MARKET_STALL_METAS).find((m) => m.stallId === input.stallId);
      if (byId) return byId;
      const cleanId = input.stallId.replace(/^stall_/, '');
      if (cleanId in MARKET_STALL_METAS) {
        return MARKET_STALL_METAS[cleanId as MarketStallKind];
      }
    }
    if (typeof input.stall === 'number' && input.stall >= 0 && input.stall < STREET_STALL_KINDS.length) {
      return MARKET_STALL_METAS[STREET_STALL_KINDS[input.stall]];
    }
    if (input.label) {
      const norm = input.label.trim().toLowerCase();
      if (norm.includes('trái cây') || norm.includes('trai cay')) return MARKET_STALL_METAS.fruit;
      if (norm.includes('vải') || norm.includes('nhuộm') || norm.includes('vai')) return MARKET_STALL_METAS.fabric;
      if (norm.includes('thảo mộc') || norm.includes('thao moc')) return MARKET_STALL_METAS.herb;
      if (norm.includes('bánh') || norm.includes('banh')) return MARKET_STALL_METAS.bakery;
    }
  }
  return MARKET_STALL_METAS.general;
}

export interface HubStation {
  stall?: number;
  stallId?: MarketStallId;
  stallKind?: MarketStallKind;
  id:
    | 'market'
    | 'craft'
    | 'farm'
    | 'fishing'
    | 'rift'
    | 'pvp'
    | 'guild'
    | 'faction'
    | 'mentor'
    | 'inn'
    | 'home'
    | 'dummy'
    | 'portal_open_world'
    | 'portal_forest'
    | 'portal_volcano'
    | 'portal_glacier';
  label: string;
  subLabel: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  icon: string;
}

export const STARTER_SAFE_RADIUS = 1520;

export interface DangerZoneInfo {
  isSafe: boolean;
  ringIndex: number;
  rank: RankTier;
  label: string;
  color: string;
  distanceMeters: number;
  monsterLevel: number;
  hpMult: number;
  atkMult: number;
  defMult: number;
  rewardMult: number;
  eliteChance: number;
  bossChance: number;
}

export const DANGER_RINGS: Array<{
  rank: RankTier;
  maxT: number;
  label: string;
  color: string;
}> = [
  { rank: 'F', maxT: 0.14, label: 'Ngoại Vi', color: RANK_META.F.color },
  { rank: 'D', maxT: 0.28, label: 'Hoang Dã', color: RANK_META.D.color },
  { rank: 'C', maxT: 0.44, label: 'Nguy Hiểm', color: RANK_META.C.color },
  { rank: 'B', maxT: 0.60, label: 'Ác Thú', color: RANK_META.B.color },
  { rank: 'A', maxT: 0.76, label: 'Hung Hiểm', color: RANK_META.A.color },
  { rank: 'S', maxT: 0.90, label: 'Tử Địa', color: RANK_META.S.color },
  { rank: 'SSS', maxT: 1.0, label: 'Cấm Địa', color: RANK_META.SSS.color },
];

export const ZONES: Record<ZoneId, ZoneDef> = {
  hub: {
    id: 'hub',
    name: 'Vạn Giới Thành',
    subtitle: 'Khu An Toàn · Đại Đô Thị',
    icon: '🏛️',
    minLevel: 1,
    width: 6000,
    height: 4400,
    bgColor: '#0c1322',
    gridColor: 'rgba(148, 163, 184, 0.08)',
    accentColor: '#f5b942',
    isSafe: true,
    description: 'Thương Hội, Lò Rèn, Linh Điền, Đấu Trường & Cổng Thế Giới Mở.',
  },
  open_world: {
    id: 'open_world',
    name: 'Đại Lục Vạn Giới',
    subtitle: 'Nhân Giới • Thế Giới Mở',
    icon: '🌍',
    minLevel: 1,
    width: 20800,
    height: 15600,
    bgColor: '#081815',
    gridColor: 'rgba(52, 211, 153, 0.06)',
    accentColor: '#34d399',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.0,
    theme: 'chu_thien',
    realm: 'nhan_gioi',
    neighbors: ['forest', 'urban_ruins', 'desert_waste', 'volcano'],
    description: 'Đại lục siêu rộng 20800×15600 gồm 5 thành trì lớn nhỏ, đường mòn liên thông & địa hình đa dạng.',
  },
  forest: {
    id: 'forest',
    name: 'Thanh Mộc Đại Lâm',
    subtitle: 'Tu Tiên Giới • Rừng Cổ Thụ',
    icon: '🌲',
    minLevel: 5,
    width: 18000,
    height: 13600,
    bgColor: '#071a13',
    gridColor: 'rgba(74, 222, 128, 0.07)',
    accentColor: '#22c55e',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.05,
    theme: 'tu_tien',
    realm: 'tu_tien_gioi',
    neighbors: ['open_world', 'poison_swamp', 'sword_grave'],
    description: 'Rừng cổ thụ ngút ngàn giàu linh thảo, nguồn nước sạch & yêu thú linh khí.',
  },
  urban_ruins: {
    id: 'urban_ruins',
    name: 'Đô Thị Mạt Thế',
    subtitle: 'Mạt Thế Phế Thổ • Đổ Nát',
    icon: '🏙️',
    minLevel: 10,
    width: 17600,
    height: 13200,
    bgColor: '#11141c',
    gridColor: 'rgba(148, 163, 184, 0.07)',
    accentColor: '#94a3b8',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.15,
    theme: 'mat_the',
    realm: 'mat_the_gioi',
    neighbors: ['open_world', 'desert_waste', 'thunder_plains'],
    description: 'Thành phố bỏ hoang đầy Tang Thi đột biến, Cơ Giáp tuần tra và khan hiếm nước sạch.',
  },
  desert_waste: {
    id: 'desert_waste',
    name: 'Hoang Mạc Phế Tích',
    subtitle: 'Mạt Thế Phế Thổ • Bão Cát',
    icon: '🏜️',
    minLevel: 18,
    width: 18400,
    height: 13600,
    bgColor: '#1e160a',
    gridColor: 'rgba(234, 179, 8, 0.07)',
    accentColor: '#eab308',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.25,
    theme: 'mat_the',
    realm: 'mat_the_gioi',
    neighbors: ['open_world', 'urban_ruins', 'volcano'],
    description: 'Biển cát phóng xạ khô hạn tột độ & lăng mộ Pharaoh cổ đại.',
  },
  poison_swamp: {
    id: 'poison_swamp',
    name: 'Đầm Lầy Vạn Độc',
    subtitle: 'Ma Giới Ngoại Vi • Chướng Độc',
    icon: '🧪',
    minLevel: 26,
    width: 17200,
    height: 13000,
    bgColor: '#0d1b0e',
    gridColor: 'rgba(163, 230, 53, 0.07)',
    accentColor: '#a3e635',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.3,
    theme: 'hac_am',
    realm: 'ma_gioi',
    neighbors: ['forest', 'ghost_nether', 'demon_realm', 'deep_ocean'],
    description: 'Vùng đầm lầy độc tố nơi Cự Xà & Độc Long Mẫu ngự trị, mở lối vào Huyết Ma Thâm Uyên.',
  },
  volcano: {
    id: 'volcano',
    name: 'Hỏa Diệm Long Cốc',
    subtitle: 'Tu Tiên Giới • Dung Nham',
    icon: '🌋',
    minLevel: 35,
    width: 18400,
    height: 13600,
    bgColor: '#210c0a',
    gridColor: 'rgba(251, 146, 60, 0.08)',
    accentColor: '#f97316',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.4,
    theme: 'tu_tien',
    realm: 'tu_tien_gioi',
    neighbors: ['open_world', 'desert_waste', 'demon_realm', 'thunder_plains'],
    description: 'Thung lũng dung nham nóng rực đầy Hỏa Tinh & Xích Diễm Ác Long.',
  },
  glacier: {
    id: 'glacier',
    name: 'Băng Tinh Tuyệt Vực',
    subtitle: 'Tu Tiên Giới • Cực Hàn',
    icon: '❄️',
    minLevel: 45,
    width: 18400,
    height: 13600,
    bgColor: '#08192a',
    gridColor: 'rgba(56, 189, 248, 0.08)',
    accentColor: '#38bdf8',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.5,
    theme: 'tu_tien',
    realm: 'tu_tien_gioi',
    neighbors: ['deep_ocean', 'sky_islands', 'heaven_realm', 'sword_grave'],
    description: 'Băng nguyên âm độ cực lạnh giá cùng Thái Cổ Băng Hoàng.',
  },
  deep_ocean: {
    id: 'deep_ocean',
    name: 'Long Cung Hải Vực',
    subtitle: 'Đông Hải Long Cung • Biển Sâu',
    icon: '🌊',
    minLevel: 55,
    width: 18000,
    height: 13200,
    bgColor: '#061826',
    gridColor: 'rgba(6, 182, 212, 0.08)',
    accentColor: '#06b6d4',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.55,
    theme: 'tu_tien',
    realm: 'hai_vuc',
    neighbors: ['poison_swamp', 'glacier', 'sky_islands'],
    description: 'Thủy phủ Long Cung chìm sâu với Hải Yêu, Thủy Tinh Long Thành & Hải Long Vương.',
  },
  thunder_plains: {
    id: 'thunder_plains',
    name: 'Lôi Đình Cổ Chiến Trường',
    subtitle: 'Tu Tiên Giới • Kiếp Lôi',
    icon: '⚡',
    minLevel: 68,
    width: 18400,
    height: 13600,
    bgColor: '#100f24',
    gridColor: 'rgba(129, 140, 248, 0.08)',
    accentColor: '#818cf8',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.65,
    theme: 'tu_tien',
    realm: 'tu_tien_gioi',
    neighbors: ['urban_ruins', 'volcano', 'sword_grave', 'heaven_realm'],
    description: 'Cổ chiến trường ngập tràn thiên lôi và tàn hồn Chiến Thần.',
  },
  sword_grave: {
    id: 'sword_grave',
    name: 'Cổ Kiếm Mộ Địa',
    subtitle: 'Tu Tiên Giới • Vạn Kiếm',
    icon: '🗡️',
    minLevel: 80,
    width: 18000,
    height: 13200,
    bgColor: '#1b0e14',
    gridColor: 'rgba(251, 113, 133, 0.08)',
    accentColor: '#fb7185',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.75,
    theme: 'tu_tien',
    realm: 'tu_tien_gioi',
    neighbors: ['forest', 'glacier', 'thunder_plains', 'ghost_nether'],
    description: 'Nghĩa địa của vạn thanh cổ kiếm và Huyết Kiếm Tu.',
  },
  ghost_nether: {
    id: 'ghost_nether',
    name: 'U Minh Quỷ Vực',
    subtitle: 'Ma Giới • Hoàng Tuyền Lộ',
    icon: '👻',
    minLevel: 105,
    width: 18400,
    height: 13600,
    bgColor: '#140921',
    gridColor: 'rgba(192, 132, 252, 0.08)',
    accentColor: '#c084fc',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.9,
    theme: 'hac_am',
    realm: 'ma_gioi',
    neighbors: ['poison_swamp', 'sword_grave', 'demon_realm', 'chaos_abyss'],
    description: 'U minh quỷ giới âm khí trùng trùng cùng U Minh Quỷ Đế.',
  },
  demon_realm: {
    id: 'demon_realm',
    name: 'Huyết Ma Thâm Uyên',
    subtitle: 'Ma Giới • Huyết Ma Vương Thành',
    icon: '😈',
    minLevel: 92,
    width: 19200,
    height: 14400,
    bgColor: '#1f070c',
    gridColor: 'rgba(239, 68, 68, 0.08)',
    accentColor: '#ef4444',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.8,
    theme: 'hac_am',
    realm: 'ma_gioi',
    neighbors: ['poison_swamp', 'ghost_nether', 'volcano', 'chaos_abyss'],
    description: 'Cương vực trung tâm của Ma Giới với Huyết Ma Vương Thành, ma khí ăn mòn & Ma Tôn.',
  },
  heaven_realm: {
    id: 'heaven_realm',
    name: 'Cửu Trọng Thiên Giới',
    subtitle: 'Thiên Giới • Nam Thiên Thần Thành',
    icon: '👼',
    minLevel: 120,
    width: 19200,
    height: 14400,
    bgColor: '#0c1630',
    gridColor: 'rgba(253, 224, 71, 0.08)',
    accentColor: '#fde047',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 1.95,
    theme: 'chu_thien',
    realm: 'thien_gioi',
    neighbors: ['sky_islands', 'glacier', 'thunder_plains', 'chaos_abyss'],
    description: 'Thiên cung vàng son lơ lửng trên biển mây, nơi Thiên Binh Kim Giáp và Đọa Lạc Thiên Đế trấn giữ.',
  },
  sky_islands: {
    id: 'sky_islands',
    name: 'Tinh Không Đảo Bay',
    subtitle: 'Thiên Giới • Thiên Ngoại Tiên Đảo',
    icon: '✨',
    minLevel: 135,
    width: 18800,
    height: 14000,
    bgColor: '#090e24',
    gridColor: 'rgba(96, 165, 250, 0.08)',
    accentColor: '#60a5fa',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 2.05,
    theme: 'chu_thien',
    realm: 'thien_gioi',
    neighbors: ['glacier', 'deep_ocean', 'heaven_realm', 'chaos_abyss'],
    description: 'Quần đảo lơ lửng giữa biển sao ngân hà với Thần Thú tinh không.',
  },
  chaos_abyss: {
    id: 'chaos_abyss',
    name: 'Hồng Mông Cấm Địa',
    subtitle: 'Hỗn Độn Giới • Tận Cùng Vạn Giới',
    icon: '🕳️',
    minLevel: 150,
    width: 19600,
    height: 14800,
    bgColor: '#1a0714',
    gridColor: 'rgba(244, 63, 94, 0.09)',
    accentColor: '#f43f5e',
    isSafe: false,
    isOpenWorld: true,
    baseThreat: 2.35,
    theme: 'chu_thien',
    realm: 'hon_don_gioi',
    neighbors: ['ghost_nether', 'demon_realm', 'heaven_realm', 'sky_islands', 'open_world'],
    description: 'Cấm địa tối thượng của Hỗn Độn Giới, yêu cầu bản đồ & đan dược đầy đủ để sinh tồn.',
  },
  rift: {
    id: 'rift',
    name: 'Hư Không Bí Cảnh',
    subtitle: 'Map Ngẫu Nhiên Vô Tận',
    icon: '🌀',
    minLevel: 20,
    width: 2400,
    height: 1800,
    bgColor: '#150c24',
    gridColor: 'rgba(192, 132, 252, 0.1)',
    accentColor: '#c084fc',
    isSafe: false,
    description: 'Địa hình & Biến Số ngẫu nhiên vô tận.',
  },
  dungeon: {
    id: 'dungeon',
    name: 'Phó Bản Dungeon',
    subtitle: '3 Ải + Boss + Rương Báu',
    icon: '⚔️',
    minLevel: 10,
    width: 1600,
    height: 1100,
    bgColor: '#130c22',
    gridColor: 'rgba(245, 185, 66, 0.08)',
    accentColor: '#f5b942',
    isSafe: false,
    description: 'Hạ Boss nhận Rương Báu F–SSS.',
  },
  pvp_arena: {
    id: 'pvp_arena',
    name: 'Đấu Trường PvP',
    subtitle: '1v1 Real-Time',
    icon: '🥊',
    minLevel: 1,
    width: 1280,
    height: 820,
    bgColor: '#170d16',
    gridColor: 'rgba(244, 63, 94, 0.1)',
    accentColor: '#f43f5e',
    isSafe: false,
    description: 'So tài build & Linh Thú.',
  },
};

export const OPEN_WORLD_ZONE_IDS: ZoneId[] = [
  'open_world',
  'forest',
  'urban_ruins',
  'desert_waste',
  'poison_swamp',
  'volcano',
  'glacier',
  'deep_ocean',
  'thunder_plains',
  'sword_grave',
  'ghost_nether',
  'demon_realm',
  'heaven_realm',
  'sky_islands',
  'chaos_abyss',
];

export function pickRandomStarterPosition(
  width: number,
  height: number,
  marginRatio = 0.2
): { x: number; y: number; maxCornerDist: number } {
  const minX = Math.round(width * marginRatio);
  const maxX = Math.round(width * (1 - marginRatio));
  const minY = Math.round(height * marginRatio);
  const maxY = Math.round(height * (1 - marginRatio));

  const x = Math.round(minX + Math.random() * Math.max(100, maxX - minX));
  const y = Math.round(minY + Math.random() * Math.max(100, maxY - minY));

  const corners = [
    Math.hypot(x, y),
    Math.hypot(width - x, y),
    Math.hypot(x, height - y),
    Math.hypot(width - x, height - y),
  ];
  const maxCornerDist = Math.round(Math.max(...corners));
  return { x, y, maxCornerDist };
}

export function computeDistanceThreat(
  distFromStarter: number,
  maxCornerDist: number,
  baseThreat = 1
): DangerZoneInfo {
  const distanceMeters = Math.max(0, Math.round(distFromStarter * 0.5));
  if (distFromStarter < STARTER_SAFE_RADIUS) {
    return {
      isSafe: true,
      ringIndex: 0,
      rank: 'F',
      label: 'Khu Tân Thủ (An Toàn)',
      color: '#4ade80',
      distanceMeters,
      monsterLevel: 1,
      hpMult: 0.7,
      atkMult: 0.7,
      defMult: 0.7,
      rewardMult: 0.8,
      eliteChance: 0,
      bossChance: 0,
    };
  }

  const eff = distFromStarter - STARTER_SAFE_RADIUS;
  const span = Math.max(1400, maxCornerDist - STARTER_SAFE_RADIUS);
  const t = Math.min(1, eff / span);

  let ringIdx = DANGER_RINGS.length - 1;
  for (let i = 0; i < DANGER_RINGS.length; i++) {
    if (t <= DANGER_RINGS[i].maxT) {
      ringIdx = i;
      break;
    }
  }
  const ring = DANGER_RINGS[ringIdx];

  const monsterLevel = Math.max(2, 2 + Math.floor((eff / 100) * Math.pow(baseThreat, 0.82)));
  const hpMult = Number((1.88 * baseThreat * Math.pow(1 + eff / 700, 1.58)).toFixed(3));
  const atkMult = Number((1.68 * baseThreat * Math.pow(1 + eff / 780, 1.44)).toFixed(3));
  const defMult = Number((1.5 * baseThreat * (1 + eff / 840)).toFixed(3));
  const rewardMult = Number((0.48 * baseThreat * Math.pow(1 + eff / 640, 1.42)).toFixed(3));
  const eliteChance = t < 0.1 ? 0.08 : Math.min(0.48, 0.12 + t * 0.38);
  const bossChance = t < 0.22 ? 0 : Math.min(0.22, (t - 0.18) * 0.26);

  return {
    isSafe: false,
    ringIndex: ringIdx + 1,
    rank: ring.rank,
    label: ring.label,
    color: ring.color,
    distanceMeters,
    monsterLevel,
    hpMult,
    atkMult,
    defMult,
    rewardMult,
    eliteChance,
    bossChance,
  };
}

export function streetMarkets(x:number, y:number, tier:'hub'|'capital'|'town'|'outpost') {
  const offsets = tier==='hub' ? [-392,-298,-160,160,298,392] :
    tier==='capital' ? [-362,-264,-166,166,264,362] : tier==='town' ? [-230,-138,138,230] : [-179,179];
  const rng=rollFor('market',x,y,tier);
  const order=shuffle(rng,[0,1,2,3]);
  return offsets.map((dx,index) => {
    const i=order[index%4];
    const kind = STREET_STALL_KINDS[i];
    const meta = MARKET_STALL_METAS[kind];
    return {
      id:'market' as const, stall:i, stallId:meta.stallId, stallKind:meta.stallKind,
      x:x+dx, y:y-(tier==='outpost'?48:68), radius:34,
      label:meta.label, subLabel:'Mua bán tại chợ [F]', icon:meta.icon,
      color:meta.color,
    };
  });
}

export const HUB_STATIONS: HubStation[] = [
  ...streetMarkets(3000,2200,'hub'),
  { id: 'inn', x: 3240, y: 2390, radius: 94, label: 'Quán Bếp Hồng',
    subLabel: 'Ăn cơm và uống trà [F]', color: '#f4b461', icon: '🍲' },
  { id: 'inn', x: 1900, y: 3020, radius: 94, label: 'Quán Lúa Mới',
    subLabel: 'Ăn cơm và uống trà [F]', color: '#f4b461', icon: '🍲' },
  ...[
    [1040,640], [1960,640], [4040,640], [4960,640], [900,1240], [5100,1240],
    [900,2280], [5100,2280], [1040,3700], [2040,3700], [3960,3700], [4960,3700],
    [1960,1320], [4040,1320], [2540,1840], [3460,1840], [2540,2520], [3460,2520],
  ].map(([x,y], index): HubStation => ({
    id: 'home', x, y, radius: 92, label: 'Nhà dân ' + (index + 1),
    subLabel: 'Trò chuyện và nghỉ ngơi [F]', color: '#fcd99c', icon: '🏠',
  })),
  {
    id: 'market',
    stallId: 'general',
    stallKind: 'general',
    label: 'Thương Hội Vạn Giới',
    subLabel: 'Mua Bán NPC & Chợ Online [M]',
    x: 1520,
    y: 1240,
    radius: 76,
    color: '#facc15',
    icon: '🏪',
  },
  {
    id: 'craft',
    label: 'Lò Rèn & Đan Đỉnh',
    subLabel: 'Chế Tạo & Xúc Tác [K]',
    x: 4480,
    y: 1240,
    radius: 76,
    color: '#fb923c',
    icon: '⚒️',
  },
  {
    id: 'farm',
    label: 'Linh Điền Phì Nhiêu',
    subLabel: 'Trồng Trọt & Đột Biến [G]',
    x: 1360,
    y: 3040,
    radius: 95,
    color: '#4ade80',
    icon: '🌾',
  },
  {
    id: 'fishing',
    label: 'Hồ Câu Vạn Giới',
    subLabel: 'Câu Cá & Thủy Quái [N]',
    x: 3000,
    y: 3680,
    radius: 76,
    color: '#38bdf8',
    icon: '🎣',
  },
  {
    id: 'pvp',
    label: 'Đài Luận Võ PvP',
    subLabel: 'PvP Live & Shadow [V]',
    x: 4560,
    y: 3040,
    radius: 82,
    color: '#f43f5e',
    icon: '⚔️',
  },
  {
    id: 'rift',
    label: 'Bản Đồ Thế Giới & Dungeon',
    subLabel: '13 Map Mở & 7 Dungeon [B]',
    x: 3000,
    y: 760,
    radius: 82,
    color: '#c084fc',
    icon: '🌍',
  },
  {
    id: 'guild',
    label: 'Công Hội Mạo Hiểm Giả',
    subLabel: 'Nhận NV & Thăng Hạng [J]',
    x: 2240,
    y: 1880,
    radius: 70,
    color: '#34d399',
    icon: '📜',
  },
  {
    id: 'faction',
    label: 'Bang Hội & Thành Trì',
    subLabel: 'Lập Bang, Chợ & Thành [F]',
    x: 3760,
    y: 1880,
    radius: 70,
    color: '#a855f7',
    icon: '🏰',
  },
  {
    id: 'mentor',
    label: 'Sư Phụ Võ Đạo & Chuyển Chức',
    subLabel: 'Học Chiêu, Cây Kỹ Năng & Nghề [F]',
    x: 3000,
    y: 1480,
    radius: 74,
    color: '#38bdf8',
    icon: '🧙',
  },
  {
    id: 'dummy',
    label: 'Cọc Gỗ Thử Kiếm',
    subLabel: 'Đánh thử kiểm tra DPS!',
    x: 3000,
    y: 2800,
    radius: 44,
    color: '#94a3b8',
    icon: '🎯',
  },
  {
    id: 'portal_open_world',
    label: 'Cổng Đại Lục Vạn Giới',
    subLabel: 'Thế Giới Mở 20800×15600',
    x: 520,
    y: 1720,
    radius: 64,
    color: '#34d399',
    icon: '🌍',
  },
  {
    id: 'portal_forest',
    label: 'Cổng Thanh Mộc Đại Lâm',
    subLabel: 'Lv 1+ | Rừng Cổ Thụ',
    x: 520,
    y: 2560,
    radius: 62,
    color: '#22c55e',
    icon: '🌲',
  },
  {
    id: 'portal_volcano',
    label: 'Cổng Hỏa Diệm Long Cốc',
    subLabel: 'Lv 4+ | Dung Nham',
    x: 5480,
    y: 1760,
    radius: 62,
    color: '#f97316',
    icon: '🌋',
  },
  {
    id: 'portal_glacier',
    label: 'Cổng Băng Tinh Tuyệt Vực',
    subLabel: 'Lv 5+ | Cực Hàn',
    x: 5480,
    y: 2560,
    radius: 62,
    color: '#38bdf8',
    icon: '❄️',
  },
];

export const RIFT_MODIFIERS: RiftModifier[] = [
  {
    id: 'mod_rich',
    name: 'Kho Báu Ngập Tràn',
    desc: '+80% Linh Thạch rơi & +50% tỷ lệ rớt đồ hiếm.',
    type: 'treasure',
    goldMult: 1.8,
    dropRateMult: 1.5,
  },
  {
    id: 'mod_frenzy',
    name: 'Yêu Thú Cuồng Bạo',
    desc: 'Quái tăng +35% ATK & tốc chạy +20%, nhưng thưởng gấp đôi!',
    type: 'buff_enemy',
    enemyAtkMult: 1.35,
    speedMult: 1.2,
    goldMult: 2.0,
    dropRateMult: 1.6,
  },
  {
    id: 'mod_titan',
    name: 'Cự Nhân Bất Hoại',
    desc: 'Quái tăng +55% HP, tỷ lệ rớt trang bị +75%.',
    type: 'buff_enemy',
    enemyHpMult: 1.55,
    dropRateMult: 1.75,
  },
  {
    id: 'mod_chaos_wind',
    name: 'Linh Khí Xáo Trộn',
    desc: 'Mọi nhân vật và quái chạy nhanh hơn 25%.',
    type: 'chaos',
    speedMult: 1.25,
    goldMult: 1.35,
  },
  {
    id: 'mod_golden_age',
    name: 'Thời Đại Hoàng Kim',
    desc: 'Linh Thạch x2.2, xuất hiện nhiều Đền Kỳ Ngộ.',
    type: 'treasure',
    goldMult: 2.2,
  },
  {
    id: 'mod_void_curse',
    name: 'Lời Nguyền Hư Không',
    desc: 'Quái +25% HP & +25% ATK, rớt đồ x1.9.',
    type: 'buff_enemy',
    enemyHpMult: 1.25,
    enemyAtkMult: 1.25,
    dropRateMult: 1.9,
  },
];

export function rollRiftModifiers(floor: number): RiftModifier[] {
  const count = floor >= 4 ? 2 : 1;
  const shuffled = [...RIFT_MODIFIERS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}
