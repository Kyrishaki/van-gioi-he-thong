import type { CharacterStats, Rarity } from './types';

export interface TitleDef {
  id: string;
  name: string;
  icon: string;
  rarity: Rarity;
  color: string;
  sourceLabel: string;
  desc: string;
  isHiddenSource?: boolean;
  statBonuses?: Partial<CharacterStats>;
  specialBonuses?: {
    hpPct?: number;
    mpPct?: number;
    atkPct?: number;
    defPct?: number;
    critPct?: number;
    critDmgPct?: number;
    dodgePct?: number;
    lifestealPct?: number;
    speedPct?: number;
    expPct?: number;
    goldPct?: number;
    cdrPct?: number;
    capturePct?: number;
    petPowerPct?: number;
    farmSpeedPct?: number;
    mpRegenFlat?: number;
  };
}

export const TITLES: TitleDef[] = [
  // Tutorial Titles (2)
  {
    id: 'title_tan_thu',
    name: 'Tân Thủ Nhập Thế',
    icon: '🌱',
    rarity: 'common',
    color: '#4ade80',
    sourceLabel: 'Hoàn thành bước đầu Nhiệm Vụ Hướng Dẫn',
    desc: 'Bước chân đầu tiên vào thế giới Vạn Giới khắc nghiệt.',
    statBonuses: { vit: 3, atk: 2 },
    specialBonuses: { hpPct: 4, expPct: 5 },
  },
  {
    id: 'title_hieu_van_gioi',
    name: 'Thông Hiểu Vạn Giới',
    icon: '🧭',
    rarity: 'rare',
    color: '#38bdf8',
    sourceLabel: 'Hoàn thành toàn bộ 8 bước Hướng Dẫn Tân Thủ',
    desc: 'Nắm vững toàn bộ tính năng sinh tồn, nghề nghiệp và khám phá.',
    statBonuses: { atk: 4, int: 4, vit: 4, luk: 4 },
    specialBonuses: { hpPct: 8, mpPct: 8, expPct: 12, goldPct: 10 },
  },
  // Profession Titles (6)
  {
    id: 'title_dai_duoc_su',
    name: 'Dược Đỉnh Tông Sư',
    icon: '⚗️',
    rarity: 'rare',
    color: '#34d399',
    sourceLabel: 'Mở khóa nghề Luyện Đan / Dược Sư',
    desc: 'Tinh thông dược tính thảo mộc và lò luyện đan.',
    statBonuses: { spi: 6, int: 4 },
    specialBonuses: { mpPct: 10, mpRegenFlat: 1.5 },
  },
  {
    id: 'title_than_tuong',
    name: 'Thần Tượng Đúc Binh',
    icon: '⚒️',
    rarity: 'rare',
    color: '#fb923c',
    sourceLabel: 'Mở khóa nghề Thợ Rèn Thần Binh',
    desc: 'Búa giáng ngàn cân rèn ra bảo khí.',
    statBonuses: { atk: 6, def: 5 },
    specialBonuses: { atkPct: 8, defPct: 6 },
  },
  {
    id: 'title_van_thu_vuong',
    name: 'Vạn Thú Triệu Hoán Sư',
    icon: '🐾',
    rarity: 'rare',
    color: '#a78bfa',
    sourceLabel: 'Mở khóa nghề Ngự Thú Sư',
    desc: 'Linh thú bốn phương nghe lệnh xuất chiến.',
    statBonuses: { spi: 5, cha: 5 },
    specialBonuses: { capturePct: 12, petPowerPct: 15 },
  },
  {
    id: 'title_tai_phu_thuong_nhan',
    name: 'Tài Phú Chợ Đen',
    icon: '💰',
    rarity: 'rare',
    color: '#facc15',
    sourceLabel: 'Mở khóa nghề Thương Gia Chợ Đen',
    desc: 'Khéo léo xoay chuyển linh thạch nơi thị trường ngầm.',
    statBonuses: { cha: 6, luk: 5 },
    specialBonuses: { goldPct: 15, critPct: 4 },
  },
  {
    id: 'title_moc_linh_vuong',
    name: 'Mộc Linh Thảo Sư',
    icon: '🌿',
    rarity: 'uncommon',
    color: '#22c55e',
    sourceLabel: 'Mở khóa nghề Linh Nông Thảo Sư',
    desc: 'Nâng niu từng gốc linh thảo, gieo trồng dị bảo.',
    statBonuses: { spi: 5, vit: 4 },
    specialBonuses: { farmSpeedPct: 20, hpPct: 5 },
  },
  {
    id: 'title_an_si_cau_ca',
    name: 'Ẩn Sĩ Câu Cá',
    icon: '🎣',
    rarity: 'uncommon',
    color: '#0ea5e9',
    sourceLabel: 'Mở khóa nghề Ngư Ông Hải Vực',
    desc: 'Tâm tĩnh như mặt hồ sâu, chờ cá lớn cắn câu.',
    statBonuses: { agi: 5, luk: 5 },
    specialBonuses: { dodgePct: 6, critPct: 5 },
  },
  // Hidden Quest Titles (10)
  {
    id: 'title_nguoi_di_dem',
    name: 'Kẻ Săn Đêm Hoang Dã',
    icon: '🌙',
    rarity: 'epic',
    color: '#818cf8',
    sourceLabel: 'Nhiệm vụ ẩn: Săn Đêm',
    isHiddenSource: true,
    desc: 'Hạ gục quái vật giữa màn đêm thanh vắng khiến hung thú khiếp vía.',
    statBonuses: { agi: 8, atk: 5 },
    specialBonuses: { speedPct: 8, critPct: 7, dodgePct: 6 },
  },
  {
    id: 'title_tu_than_bo_quen',
    name: 'Kẻ Tử Thần Bỏ Quên',
    icon: '🩸',
    rarity: 'epic',
    color: '#f43f5e',
    sourceLabel: 'Nhiệm vụ ẩn: Thoát Chết Trong Gang Tấc',
    isHiddenSource: true,
    desc: 'Từng bước qua lằn ranh sinh tử khi HP rơi dưới 20% mà vẫn sống sót.',
    statBonuses: { vit: 10, def: 6 },
    specialBonuses: { hpPct: 15, lifestealPct: 6 },
  },
  {
    id: 'title_buon_lau_huyen_thoai',
    name: 'Ông Trùm Chợ Đen',
    icon: '🕶️',
    rarity: 'epic',
    color: '#c084fc',
    sourceLabel: 'Nhiệm vụ ẩn: Giao Dịch Bóng Tối',
    isHiddenSource: true,
    desc: 'Lọt mắt tuần tra và chốt thương vụ chợ đen béo bở.',
    statBonuses: { cha: 10, luk: 8 },
    specialBonuses: { goldPct: 20, dodgePct: 6 },
  },
  {
    id: 'title_ke_khai_pha_bia_mo',
    name: 'Người Giữ Hồn Tử Sĩ',
    icon: '🪦',
    rarity: 'rare',
    color: '#94a3b8',
    sourceLabel: 'Nhiệm vụ ẩn: Viếng Thăm Cổ Mộ',
    isHiddenSource: true,
    desc: 'Tỏ lòng kính trọng trước bia mộ những người ngã xuống.',
    statBonuses: { spi: 8, def: 6 },
    specialBonuses: { mpPct: 10, hpPct: 8 },
  },
  {
    id: 'title_dai_phu_hao',
    name: 'Vạn Giới Đại Phú Hào',
    icon: '💎',
    rarity: 'legendary',
    color: '#fbbf24',
    sourceLabel: 'Nhiệm vụ ẩn: Kho Bạc Đầy Ắp',
    isHiddenSource: true,
    desc: 'Tích lũy gia tài hàng nghìn linh thạch trong tay.',
    statBonuses: { cha: 12, luk: 12 },
    specialBonuses: { goldPct: 25, critPct: 8, hpPct: 10 },
  },
  {
    id: 'title_chien_than_khong_nga',
    name: 'Bách Chiến Tu La',
    icon: '⚔️',
    rarity: 'legendary',
    color: '#ef4444',
    sourceLabel: 'Nhiệm vụ ẩn: Ba Mươi Trận Tử Chiến',
    isHiddenSource: true,
    desc: 'Sát khí ngút trời sau hàng chục lần hạ gục yêu thú.',
    statBonuses: { atk: 14, vit: 10 },
    specialBonuses: { atkPct: 14, critDmgPct: 25, lifestealPct: 5 },
  },
  {
    id: 'title_tham_hiem_gia',
    name: 'Bá Chủ Bản Đồ Cổ',
    icon: '🗺️',
    rarity: 'epic',
    color: '#2dd4bf',
    sourceLabel: 'Nhiệm vụ ẩn: Người Vẽ Lại Địa Đồ',
    isHiddenSource: true,
    desc: 'Tích hợp nhiều mảnh bản đồ vùng vào hệ thống.',
    statBonuses: { agi: 8, luk: 8 },
    specialBonuses: { speedPct: 10, expPct: 12 },
  },
  {
    id: 'title_phap_than_tuyet_the',
    name: 'Kỹ Năng Tuyệt Học Sư',
    icon: '📖',
    rarity: 'legendary',
    color: '#60a5fa',
    sourceLabel: 'Nhiệm vụ ẩn: Ngộ Đạo Năm Tầng',
    isHiddenSource: true,
    desc: 'Lĩnh ngộ sâu sắc cây kỹ năng để khai thông kinh mạch.',
    statBonuses: { int: 14, spi: 12 },
    specialBonuses: { cdrPct: 12, mpPct: 18, atkPct: 10 },
  },
  {
    id: 'title_luyen_dan_cuong_nhan',
    name: 'Đan Đạo Cuồng Nhân',
    icon: '🔥',
    rarity: 'epic',
    color: '#10b981',
    sourceLabel: 'Nhiệm vụ ẩn: Lửa Đan Bất Tắt',
    isHiddenSource: true,
    desc: 'Không ngừng luyện đan bổ sung sinh lực cho hành trình dài.',
    statBonuses: { spi: 10, int: 10 },
    specialBonuses: { mpPct: 15, mpRegenFlat: 3.0 },
  },
  {
    id: 'title_hong_mong_chi_chu',
    name: '👑 Hồng Mông Chi Chủ',
    icon: '👑',
    rarity: 'mythic',
    color: '#facc15',
    sourceLabel: 'Nhiệm vụ ẩn: Chí Tôn Thức Tỉnh',
    isHiddenSource: true,
    desc: 'Danh hiệu truyền thuyết dành cho kẻ chạm tới đỉnh cao sức mạnh Vạn Giới.',
    statBonuses: { atk: 18, def: 14, int: 18, agi: 14, vit: 16, luk: 16, spi: 16, cha: 14 },
    specialBonuses: {
      hpPct: 22,
      mpPct: 22,
      atkPct: 18,
      critPct: 12,
      critDmgPct: 35,
      cdrPct: 12,
      expPct: 20,
      goldPct: 20,
    },
  },
];

export const TITLE_MAP: Record<string, TitleDef> = Object.fromEntries(
  TITLES.map((t) => [t.id, t])
);
