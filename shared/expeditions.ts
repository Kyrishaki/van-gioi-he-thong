import type { CombatClassId, ProfessionId, RankTier, ZoneId } from './types';

export interface ExpeditionStageDef {
  stage: 1 | 2 | 3;
  name: string;
  enemyName: string;
  hpMult: number;
  atkMult: number;
  isBoss?: boolean;
}

export interface ExpeditionDef {
  id: string;
  name: string;
  zoneId: ZoneId;
  minLevel: number;
  rank: RankTier;
  desc: string;
  baseEnemyHp: number;
  baseEnemyAtk: number;
  rewardGold: number;
  rewardExp: number;
  chestRank: RankTier;
  bonusDrops: Array<{ templateId: string; count: number; name: string }>;
  stages: [ExpeditionStageDef, ExpeditionStageDef, ExpeditionStageDef];
}

export const EXPEDITIONS: ExpeditionDef[] = [
  {
    id: 'exp_frontier',
    name: 'Thám Hiểm Rừng Cổ Thanh Vân',
    zoneId: 'open_world',
    minLevel: 1,
    rank: 'F',
    desc: 'Chuyến thám hiểm nhập môn cho 1–4 tu sĩ phối hợp quanh biên thành.',
    baseEnemyHp: 210,
    baseEnemyAtk: 16,
    rewardGold: 95,
    rewardExp: 180,
    chestRank: 'F',
    bonusDrops: [
      { templateId: 'mat_thao_duoc', count: 3, name: 'Dã Ngoại Thảo Dược' },
      { templateId: 'mat_linh_moc', count: 2, name: 'Gỗ Linh Mộc' },
    ],
    stages: [
      { stage: 1, name: 'Chặng 1: Trinh sát ngoại vi', enemyName: 'Bầy Lang Biên Thành', hpMult: 0.85, atkMult: 0.85 },
      { stage: 2, name: 'Chặng 2: Trạm gác bỏ hoang', enemyName: 'Hắc Phong Đạo Tặc', hpMult: 1.15, atkMult: 1.05 },
      { stage: 3, name: 'Chặng 3: Thủ lĩnh rừng sâu', enemyName: 'Thanh Vân Sơn Tặc Vương', hpMult: 1.65, atkMult: 1.25, isBoss: true },
    ],
  },
  {
    id: 'exp_ruins',
    name: 'Đột Kích Phế Tích Đô Thị',
    zoneId: 'urban_ruins',
    minLevel: 10,
    rank: 'D',
    desc: 'Khai phá kho vật tư cổ giữa tang thi và cơ giáp tuần tra.',
    baseEnemyHp: 680,
    baseEnemyAtk: 38,
    rewardGold: 220,
    rewardExp: 520,
    chestRank: 'D',
    bonusDrops: [
      { templateId: 'mat_huyen_thiet', count: 3, name: 'Huyền Thiết' },
      { templateId: 'mat_quai_hach', count: 2, name: 'Yêu Đan' },
    ],
    stages: [
      { stage: 1, name: 'Chặng 1: Đại lộ đổ nát', enemyName: 'Đội Tang Thi Đột Biến', hpMult: 0.9, atkMult: 0.9 },
      { stage: 2, name: 'Chặng 2: Xưởng cơ khí cũ', enemyName: 'Cơ Giáp Tuần Tra', hpMult: 1.25, atkMult: 1.1 },
      { stage: 3, name: 'Chặng 3: Lõi năng lượng', enemyName: 'Thiết Giáp Thống Lĩnh', hpMult: 1.8, atkMult: 1.35, isBoss: true },
    ],
  },
  {
    id: 'exp_volcano',
    name: 'Viễn Chinh Hỏa Diệm Long Cốc',
    zoneId: 'volcano',
    minLevel: 35,
    rank: 'C',
    desc: 'Nhiệt khí cực cao — nên có Pháp Sư hoặc Dược Sư đi cùng để kháng môi trường.',
    baseEnemyHp: 1850,
    baseEnemyAtk: 86,
    rewardGold: 480,
    rewardExp: 1350,
    chestRank: 'C',
    bonusDrops: [
      { templateId: 'mat_hoa_tinh', count: 2, name: 'Hỏa Tinh' },
      { templateId: 'mat_ngo_dao', count: 2, name: 'Đá Ngộ Đạo' },
    ],
    stages: [
      { stage: 1, name: 'Chặng 1: Hẻm nham thạch', enemyName: 'Hỏa Giáp Trùng Đàn', hpMult: 0.95, atkMult: 0.95 },
      { stage: 2, name: 'Chặng 2: Cầu xích nóng chảy', enemyName: 'Xích Diễm Hộ Vệ', hpMult: 1.3, atkMult: 1.18 },
      { stage: 3, name: 'Chặng 3: Hang Long Vương', enemyName: 'Xích Diễm Ác Long', hpMult: 1.95, atkMult: 1.4, isBoss: true },
    ],
  },
  {
    id: 'exp_ocean',
    name: 'Khảo Sát Long Cung Hải Vực',
    zoneId: 'deep_ocean',
    minLevel: 55,
    rank: 'B',
    desc: 'Áp suất biển sâu khắc nghiệt, rơi nguyên liệu Vảy Long Ngư quý cho Nấu/Rèn.',
    baseEnemyHp: 3800,
    baseEnemyAtk: 155,
    rewardGold: 860,
    rewardExp: 2900,
    chestRank: 'B',
    bonusDrops: [
      { templateId: 'mat_vay_long_ngu', count: 2, name: 'Vảy Long Ngư' },
      { templateId: 'mat_bang_tam', count: 2, name: 'Băng Tâm' },
    ],
    stages: [
      { stage: 1, name: 'Chặng 1: Rạn san hô đen', enemyName: 'Hải Yêu Tuần Tiễu', hpMult: 1.0, atkMult: 0.95 },
      { stage: 2, name: 'Chặng 2: Hành lang thủy tinh', enemyName: 'Long Cung Thiết Vệ', hpMult: 1.35, atkMult: 1.2 },
      { stage: 3, name: 'Chặng 3: Chính điện Đông Hải', enemyName: 'Hải Long Vương Ảnh', hpMult: 2.05, atkMult: 1.45, isBoss: true },
    ],
  },
  {
    id: 'exp_chaos',
    name: 'Chinh Phạt Hồng Mông Cấm Địa',
    zoneId: 'chaos_abyss',
    minLevel: 150,
    rank: 'SSS',
    desc: 'Thử thách tối thượng của 4 đại cao thủ phối hợp đầy đủ Class và Nghề.',
    baseEnemyHp: 14500,
    baseEnemyAtk: 420,
    rewardGold: 2600,
    rewardExp: 12000,
    chestRank: 'SSS',
    bonusDrops: [
      { templateId: 'mat_hu_khong_tinh', count: 2, name: 'Hư Không Tinh' },
      { templateId: 'mat_ngo_dao', count: 4, name: 'Đá Ngộ Đạo' },
    ],
    stages: [
      { stage: 1, name: 'Chặng 1: Cổng hư vô', enemyName: 'Hư Không Hành Giả', hpMult: 1.0, atkMult: 1.0 },
      { stage: 2, name: 'Chặng 2: Bệ tế hỗn mang', enemyName: 'Cổ Thần Khôi Lỗi', hpMult: 1.4, atkMult: 1.22 },
      { stage: 3, name: 'Chặng 3: Đỉnh Hỗn Độn', enemyName: 'Hồng Mông Chi Chủ', hpMult: 2.25, atkMult: 1.5, isBoss: true },
    ],
  },
];

export const EXPEDITION_MAP: Record<string, ExpeditionDef> = Object.fromEntries(
  EXPEDITIONS.map((e) => [e.id, e])
);

export interface AiCompanionPreset {
  presetId: string;
  name: string;
  classId: CombatClassId;
  professions: ProfessionId[];
  roleHint: string;
}

export const AI_COMPANION_PRESETS: AiCompanionPreset[] = [
  {
    presetId: 'ally_guardian',
    name: 'Thiết Thuẫn · AI',
    classId: 'iron_guardian',
    professions: ['blacksmith'],
    roleHint: 'Hộ Vệ · Thợ Rèn',
  },
  {
    presetId: 'ally_healer',
    name: 'Thanh Đan · AI',
    classId: 'spirit_healer',
    professions: ['alchemist', 'botanist'],
    roleHint: 'Đan Y · Dược Sư',
  },
  {
    presetId: 'ally_vanguard',
    name: 'Lăng Kiếm · AI',
    classId: 'sword_vanguard',
    professions: ['tamer'],
    roleHint: 'Kiếm Khách · Ngự Thú',
  },
  {
    presetId: 'ally_scout',
    name: 'Ảnh Phong · AI',
    classId: 'shadow_scout',
    professions: ['merchant', 'angler'],
    roleHint: 'Thích Khách · Thương Gia',
  },
];
