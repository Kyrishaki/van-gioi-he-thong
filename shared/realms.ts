import type { RankTier, RealmId, SurvivalAilmentKind, TerrainKind, ZoneId } from './types';

export interface RealmDef {
  id: RealmId;
  name: string;
  icon: string;
  color: string;
  hazardLabel: string;
  thirstRateMult: number;
  tempBias: number;
  roadColor: string;
  roadBorder: string;
  wallColor: string;
  roofColor: string;
  settlementNames: {
    capital: string;
    towns: [string, string];
    outposts: [string, string];
  };
  terrainPool: TerrainKind[];
  desc: string;
}

export const REALMS: Record<RealmId, RealmDef> = {
  nhan_gioi: {
    id: 'nhan_gioi',
    name: 'Nhân Giới',
    icon: '🌏',
    color: '#4ade80',
    hazardLabel: 'Ôn Hòa • Khí Hậu Ổn Định',
    thirstRateMult: 1.0,
    tempBias: 0,
    roadColor: '#92744a',
    roadBorder: '#5c4627',
    wallColor: '#64748b',
    roofColor: '#b45309',
    settlementNames: {
      capital: 'Thiên Hạ Đế Đô',
      towns: ['Thanh Phong Trấn', 'Lạc Thủy Thị'],
      outposts: ['Trạm Bắc Môn', 'Đồn Biên Ải'],
    },
    terrainPool: ['forest', 'herb_grove', 'ruins', 'water'],
    desc: 'Phàm trần mênh mông với đế đô nguy nga, rừng dược thảo và thương lộ nối liền các trấn.',
  },
  tu_tien_gioi: {
    id: 'tu_tien_gioi',
    name: 'Tu Tiên Giới',
    icon: '⛰️',
    color: '#38bdf8',
    hazardLabel: 'Linh Khí & Thiên Kiếp',
    thirstRateMult: 1.15,
    tempBias: -2,
    roadColor: '#7c8594',
    roadBorder: '#3b485c',
    wallColor: '#38bdf8',
    roofColor: '#1e3a8a',
    settlementNames: {
      capital: 'Thái Huyền Tiên Thành',
      towns: ['Linh Dược Trấn', 'Vạn Kiếm Phường'],
      outposts: ['Tiên Lộ Dịch Trạm', 'Đỉnh Hồi Linh'],
    },
    terrainPool: ['forest', 'herb_grove', 'glacier', 'lava', 'water'],
    desc: 'Tông môn san sát, cổ kiếm mộ địa, băng tuyết tuyệt vực và núi lửa linh mạch.',
  },
  ma_gioi: {
    id: 'ma_gioi',
    name: 'Ma Giới',
    icon: '😈',
    color: '#ef4444',
    hazardLabel: 'Ma Khí Xâm Thực & Chướng Độc',
    thirstRateMult: 1.45,
    tempBias: 18,
    roadColor: '#5c2a2a',
    roadBorder: '#2a0f12',
    wallColor: '#991b1b',
    roofColor: '#450a0a',
    settlementNames: {
      capital: 'Huyết Ma Vương Thành',
      towns: ['Cốt Lâu Trấn', 'Ám Hắc Chợ Ma'],
      outposts: ['Trại Tuần Ma', 'Huyết Trì Tiền Đồn'],
    },
    terrainPool: ['demon_waste', 'lava', 'swamp', 'ruins'],
    desc: 'Vùng đất Ma Tộc thống trị đầy nham thạch huyết sắc, đầm chướng khí và ma binh.',
  },
  thien_gioi: {
    id: 'thien_gioi',
    name: 'Thiên Giới',
    icon: '👼',
    color: '#fde047',
    hazardLabel: 'Thần Uy Áp Bách & Thiên Lôi',
    thirstRateMult: 1.2,
    tempBias: -6,
    roadColor: '#e5c158',
    roadBorder: '#926f1c',
    wallColor: '#eab308',
    roofColor: '#f8fafc',
    settlementNames: {
      capital: 'Nam Thiên Thần Thành',
      towns: ['Linh Tiêu Trấn', 'Ngọc Lộ Phường'],
      outposts: ['Vọng Tiên Đài', 'Thiên Môn Dịch Trạm'],
    },
    terrainPool: ['celestial', 'glacier', 'herb_grove', 'water'],
    desc: 'Cửu Trọng Thiên mây vàng lơ lửng, bảo điện rực rỡ nhưng thiên binh canh giữ cực kỳ khắc nghiệt.',
  },
  mat_the_gioi: {
    id: 'mat_the_gioi',
    name: 'Mạt Thế Phế Thổ',
    icon: '☣️',
    color: '#94a3b8',
    hazardLabel: 'Khát Nước Cực Nhanh & Bức Xạ',
    thirstRateMult: 1.65,
    tempBias: 14,
    roadColor: '#52525b',
    roadBorder: '#27272a',
    wallColor: '#71717a',
    roofColor: '#3f3f46',
    settlementNames: {
      capital: 'Pháo Đài Hy Vọng',
      towns: ['Khu Trú Ẩn Số 7', 'Trạm Xăng Hoang'],
      outposts: ['Lô Cốt Đông', 'Kho Lương Cũ'],
    },
    terrainPool: ['ruins', 'desert', 'swamp', 'lava'],
    desc: 'Đô thị sụp đổ và hoang mạc phóng xạ, nơi nguồn nước sạch và lương khô quý hơn vàng.',
  },
  hai_vuc: {
    id: 'hai_vuc',
    name: 'Đông Hải Long Cung',
    icon: '🌊',
    color: '#06b6d4',
    hazardLabel: 'Hải Lưu Xiết & Hàn Khí Biển Sâu',
    thirstRateMult: 1.25,
    tempBias: -10,
    roadColor: '#388e9c',
    roadBorder: '#164e63',
    wallColor: '#0891b2',
    roofColor: '#0e7490',
    settlementNames: {
      capital: 'Thủy Tinh Long Thành',
      towns: ['San Hô Trấn', 'Ngư Cảng Cổ'],
      outposts: ['Trạm Hải Đăng', 'Đảo Đá Ngầm'],
    },
    terrainPool: ['water', 'glacier', 'herb_grove', 'ruins'],
    desc: 'Quần đảo và thủy phủ dưới đáy biển, giàu thủy sản quý và hải thú hung tợn.',
  },
  hon_don_gioi: {
    id: 'hon_don_gioi',
    name: 'Hỗn Độn Cấm Giới',
    icon: '🕳️',
    color: '#c084fc',
    hazardLabel: 'Hư Không Loạn Lưu • Sinh Tồn Cực Khó',
    thirstRateMult: 1.55,
    tempBias: -14,
    roadColor: '#6b46c1',
    roadBorder: '#3b0764',
    wallColor: '#9333ea',
    roofColor: '#4c1d95',
    settlementNames: {
      capital: 'Thần Điện Hỗn Độn',
      towns: ['Tinh Hà Trấn', 'Hư Không Dịch Thị'],
      outposts: ['Đài Khai Thiên', 'Trạm Vệ Tinh Cổ'],
    },
    terrainPool: ['celestial', 'demon_waste', 'lava', 'glacier'],
    desc: 'Nơi giao thoa của mọi giới vực, yêu cầu trình độ sinh tồn, đan dược và trang bị bậc S–SSS.',
  },
};

export const REALM_ORDER: RealmId[] = [
  'nhan_gioi',
  'tu_tien_gioi',
  'mat_the_gioi',
  'hai_vuc',
  'ma_gioi',
  'thien_gioi',
  'hon_don_gioi',
];

export const TERRAIN_META: Record<
  TerrainKind,
  {
    label: string;
    icon: string;
    color: string;
    stroke: string;
    hazard?: SurvivalAilmentKind;
    hazardDesc: string;
  }
> = {
  forest: {
    label: 'Rừng Cổ Thụ',
    icon: '🌲',
    color: 'rgba(34, 197, 94, 0.14)',
    stroke: '#22c55e',
    hazardDesc: 'An toàn vừa, nhiều Mộc Yêu & Thảo Dược hoang.',
  },
  herb_grove: {
    label: 'Vườn Dược Hoang',
    icon: '🌿',
    color: 'rgba(16, 185, 129, 0.18)',
    stroke: '#10b981',
    hazardDesc: 'Giàu Thảo Dược & Linh Thảo để luyện Đan Dược.',
  },
  swamp: {
    label: 'Đầm Lầy Độc',
    icon: '🧪',
    color: 'rgba(163, 230, 53, 0.15)',
    stroke: '#84cc16',
    hazard: 'poison',
    hazardDesc: 'Dễ nhiễm Độc Tố nếu không có Thuốc Giải Độc!',
  },
  lava: {
    label: 'Dung Nham Nóng',
    icon: '🌋',
    color: 'rgba(249, 115, 22, 0.16)',
    stroke: '#f97316',
    hazard: 'burn',
    hazardDesc: 'Gây Thiêu Đốt & hao nước nhanh.',
  },
  glacier: {
    label: 'Băng Nguyên Lạnh',
    icon: '❄️',
    color: 'rgba(56, 189, 248, 0.16)',
    stroke: '#38bdf8',
    hazard: 'chill',
    hazardDesc: 'Gây Hàn Băng làm chậm tốc độ di chuyển.',
  },
  ruins: {
    label: 'Phế Tích Cổ',
    icon: '🏚️',
    color: 'rgba(148, 163, 184, 0.14)',
    stroke: '#94a3b8',
    hazardDesc: 'Nhiều Mỏ Quặng, Tang Thi & Khôi Lỗi tuần tra.',
  },
  desert: {
    label: 'Sa Mạc Khô Cằn',
    icon: '🏜️',
    color: 'rgba(234, 179, 8, 0.15)',
    stroke: '#eab308',
    hazard: 'burn',
    hazardDesc: 'Cạn nước cực nhanh, cần Bình Linh Tuyền & Tịch Cốc Đan.',
  },
  celestial: {
    label: 'Tiên Vân Đài',
    icon: '✨',
    color: 'rgba(250, 204, 21, 0.15)',
    stroke: '#fde047',
    hazardDesc: 'Thiên Binh canh gác, nhiều linh vật quý hiếm.',
  },
  demon_waste: {
    label: 'Hoang Địa Ma Khí',
    icon: '🩸',
    color: 'rgba(239, 68, 68, 0.15)',
    stroke: '#ef4444',
    hazard: 'miasma',
    hazardDesc: 'Nhiễm Ma Khí ăn mòn HP & MP liên tục!',
  },
  water: {
    label: 'Hồ Linh Tuyền / Biển',
    icon: '💧',
    color: 'rgba(6, 182, 212, 0.16)',
    stroke: '#06b6d4',
    hazardDesc: 'Dễ lấy Nước Suối Linh Tuyền, có Hải Thú.',
  },
};

export const ZONE_REALM_MAP: Record<ZoneId, RealmId> = {
  hub: 'nhan_gioi',
  open_world: 'nhan_gioi',
  forest: 'tu_tien_gioi',
  urban_ruins: 'mat_the_gioi',
  desert_waste: 'mat_the_gioi',
  poison_swamp: 'ma_gioi',
  volcano: 'tu_tien_gioi',
  glacier: 'tu_tien_gioi',
  deep_ocean: 'hai_vuc',
  thunder_plains: 'tu_tien_gioi',
  sword_grave: 'tu_tien_gioi',
  ghost_nether: 'ma_gioi',
  demon_realm: 'ma_gioi',
  heaven_realm: 'thien_gioi',
  sky_islands: 'thien_gioi',
  chaos_abyss: 'hon_don_gioi',
  rift: 'hon_don_gioi',
  dungeon: 'hon_don_gioi',
  pvp_arena: 'nhan_gioi',
};

export function getRealmForZone(zone: ZoneId): RealmId {
  return ZONE_REALM_MAP[zone] ?? 'nhan_gioi';
}

export interface WorldMapItemDef {
  id: string;
  zone: ZoneId | 'all' | 'treasure';
  name: string;
  price: number;
  rank: RankTier;
  icon: string;
  color: string;
  desc: string;
}

export const WORLD_MAP_ITEMS: WorldMapItemDef[] = [
  {
    id: 'map_open_world',
    zone: 'open_world',
    name: 'Bản Đồ Đại Lục Vạn Giới',
    price: 80,
    rank: 'D',
    icon: '🗺️',
    color: '#4ade80',
    desc: 'Tích hợp vào Hệ Thống để hiện toàn bộ đường mòn, 5 thành trì & địa hình Nhân Giới.',
  },
  {
    id: 'map_forest',
    zone: 'forest',
    name: 'Bản Đồ Thanh Mộc Đại Lâm',
    price: 90,
    rank: 'D',
    icon: '🗺️',
    color: '#22c55e',
    desc: 'Mở toàn bộ minimap & vị trí vườn dược thảo Thanh Mộc Đại Lâm.',
  },
  {
    id: 'map_urban_ruins',
    zone: 'urban_ruins',
    name: 'Bản Đồ Đô Thị Mạt Thế',
    price: 110,
    rank: 'D',
    icon: '🗺️',
    color: '#94a3b8',
    desc: 'Hiện vị trí các Khu Trú Ẩn, pháo đài và đường né Tang Thi.',
  },
  {
    id: 'map_desert_waste',
    zone: 'desert_waste',
    name: 'Bản Đồ Hoang Mạc Phế Tích',
    price: 130,
    rank: 'C',
    icon: '🗺️',
    color: '#eab308',
    desc: 'Xác định đường mòn tránh bão cát & tìm nguồn nước sa mạc.',
  },
  {
    id: 'map_poison_swamp',
    zone: 'poison_swamp',
    name: 'Bản Đồ Đầm Lầy Vạn Độc',
    price: 150,
    rank: 'C',
    icon: '🗺️',
    color: '#a3e635',
    desc: 'Định vị thành trì an toàn & vùng đầm độc Ma Giới ngoại vi.',
  },
  {
    id: 'map_volcano',
    zone: 'volcano',
    name: 'Bản Đồ Hỏa Diệm Long Cốc',
    price: 170,
    rank: 'C',
    icon: '🗺️',
    color: '#f97316',
    desc: 'Hiển thị đầy đủ đường đá vượt thung lũng dung nham.',
  },
  {
    id: 'map_glacier',
    zone: 'glacier',
    name: 'Bản Đồ Băng Tinh Tuyệt Vực',
    price: 190,
    rank: 'B',
    icon: '🗺️',
    color: '#38bdf8',
    desc: 'Hiện toàn cảnh tuyến đường tránh bão tuyết Cực Bắc.',
  },
  {
    id: 'map_deep_ocean',
    zone: 'deep_ocean',
    name: 'Hải Đồ Long Cung Hải Vực',
    price: 210,
    rank: 'B',
    icon: '🗺️',
    color: '#06b6d4',
    desc: 'Hải đồ Đông Hải Long Cung chỉ dẫn tới Thủy Tinh Long Thành.',
  },
  {
    id: 'map_thunder_plains',
    zone: 'thunder_plains',
    name: 'Bản Đồ Lôi Đình Cổ Chiến Trường',
    price: 230,
    rank: 'B',
    icon: '🗺️',
    color: '#818cf8',
    desc: 'Mở toàn bộ lộ trình an toàn qua cổ chiến trường sấm sét.',
  },
  {
    id: 'map_sword_grave',
    zone: 'sword_grave',
    name: 'Bản Đồ Cổ Kiếm Mộ Địa',
    price: 260,
    rank: 'A',
    icon: '🗺️',
    color: '#fb7185',
    desc: 'Mở khóa minimap Vạn Kiếm Phường và các kiếm trủng cổ.',
  },
  {
    id: 'map_ghost_nether',
    zone: 'ghost_nether',
    name: 'Bản Đồ U Minh Quỷ Vực',
    price: 290,
    rank: 'A',
    icon: '🗺️',
    color: '#c084fc',
    desc: 'Xua tan sương mù quỷ giới, thấy rõ Hoàng Tuyền Lộ.',
  },
  {
    id: 'map_demon_realm',
    zone: 'demon_realm',
    name: 'Ma Đồ Huyết Ma Thâm Uyên',
    price: 340,
    rank: 'S',
    icon: '🩸',
    color: '#ef4444',
    desc: 'Tích hợp địa hình Ma Giới, lộ trình nối Huyết Ma Vương Thành & Cốt Lâu Trấn.',
  },
  {
    id: 'map_heaven_realm',
    zone: 'heaven_realm',
    name: 'Thiên Đồ Cửu Trọng Thiên Giới',
    price: 380,
    rank: 'S',
    icon: '📜',
    color: '#fde047',
    desc: 'Tích hợp tiên lộ Thiên Giới tới Nam Thiên Thần Thành & Vọng Tiên Đài.',
  },
  {
    id: 'map_sky_islands',
    zone: 'sky_islands',
    name: 'Tinh Đồ Đảo Bay Thiên Ngoại',
    price: 400,
    rank: 'S',
    icon: '🗺️',
    color: '#60a5fa',
    desc: 'Tích hợp cầu vồng liên đảo giữa các Tinh Không Đảo Bay.',
  },
  {
    id: 'map_chaos_abyss',
    zone: 'chaos_abyss',
    name: 'Thần Đồ Hồng Mông Cấm Địa',
    price: 480,
    rank: 'SSS',
    icon: '🌌',
    color: '#f43f5e',
    desc: 'Tích hợp tọa độ cấm địa Hỗn Độn Giới & cổng liên thông.',
  },
  {
    id: 'map_all_realms',
    zone: 'all',
    name: 'Vạn Giới Toàn Đồ (Mở 15 Map)',
    price: 1850,
    rank: 'SSS',
    icon: '🌐',
    color: '#fde047',
    desc: 'Tích hợp toàn bộ 15 bản đồ thuộc 7 Đại Giới Vực vào Hệ Thống ngay lập tức!',
  },
  {
    id: 'map_treasure_wild',
    zone: 'treasure',
    name: 'Tàng Bảo Đồ Hoang Dã',
    price: 140,
    rank: 'A',
    icon: '🧭',
    color: '#f59e0b',
    desc: 'Sử dụng để đánh dấu 1 điểm ❌ Kho Báu ẩn chứa Rương B/A trên bản đồ hiện tại!',
  },
];

export const WORLD_MAP_BY_ID: Record<string, WorldMapItemDef> = Object.fromEntries(
  WORLD_MAP_ITEMS.map((m) => [m.id, m])
);

export function getMapItemIdForZone(zone: ZoneId): string {
  return `map_${zone}`;
}
