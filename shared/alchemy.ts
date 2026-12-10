import type { ProfessionState, RankTier, Rarity } from './types';

// Tăng tiêu hao Mana & thời gian hồi chiêu để chiến đấu mang tính chiến thuật sinh tồn
export const SKILL_MP_SURVIVAL_MULT = 1.85;
export const SYSTEM_ACTIVE_MP_MULT = 1.65;
export const SKILL_CD_SURVIVAL_MULT = 2.15;
export const SYSTEM_ACTIVE_CD_MULT = 2.0;

export function getEffectiveSkillMpCost(baseMp: number, mpCostMult = 1): number {
  return Math.max(8, Math.round(baseMp * SKILL_MP_SURVIVAL_MULT * mpCostMult));
}

export function getEffectiveSkillCooldown(
  baseCooldown: number,
  rankCdMult = 1,
  cooldownReduction = 0
): number {
  const clampedCdr = Math.max(-0.4, Math.min(0.4, cooldownReduction));
  return Number(
    Math.max(1.8, baseCooldown * SKILL_CD_SURVIVAL_MULT * rankCdMult * (1 - clampedCdr)).toFixed(1)
  );
}

export function getEffectiveSystemActiveCooldown(
  baseActiveCd: number,
  cooldownReduction = 0
): number {
  const clampedCdr = Math.max(-0.4, Math.min(0.35, cooldownReduction));
  return Number(
    Math.max(8, baseActiveCd * SYSTEM_ACTIVE_CD_MULT * (1 - clampedCdr * 0.5)).toFixed(1)
  );
}

export interface AlchemyRecipeDef {
  id: string;
  name: string;
  branch: 'potion' | 'pill';
  minAlchemyLevel: number;
  rarity: Rarity;
  expGain: number;
  goldCost: number;
  outputTemplateId: string;
  baseQty: number;
  icon: string;
  desc: string;
  ingredients: Array<{ templateId: string; name: string; count: number }>;
}

export const ALCHEMY_RECIPES: AlchemyRecipeDef[] = [
  {
    id: 'alc_pot_hp_small',
    name: 'Dược Thủy Hồi Huyết Sơ',
    branch: 'potion',
    minAlchemyLevel: 1,
    rarity: 'common',
    expGain: 18,
    goldCost: 8,
    outputTemplateId: 'pot_hp_small',
    baseQty: 2,
    icon: '❤️‍🩹',
    desc: 'Điều chế từ Thanh Linh Thảo & Nước Suối, hồi +110 HP nhanh.',
    ingredients: [
      { templateId: 'mat_thao_duoc', name: 'Thảo Dược Hoang', count: 2 },
      { templateId: 'mat_nuoc_suoi', name: 'Nước Suối Linh Tuyền', count: 1 },
    ],
  },
  {
    id: 'alc_pot_mp_small',
    name: 'Linh Tuyền Hồi Pháp Sơ',
    branch: 'potion',
    minAlchemyLevel: 1,
    rarity: 'common',
    expGain: 20,
    goldCost: 10,
    outputTemplateId: 'pot_mp_small',
    baseQty: 2,
    icon: '💧',
    desc: 'Cốt lõi chiến đấu: hồi +75 MP để duy trì thi triển kỹ năng.',
    ingredients: [
      { templateId: 'mat_nuoc_suoi', name: 'Nước Suối Linh Tuyền', count: 2 },
      { templateId: 'mat_thao_duoc', name: 'Thảo Dược Hoang', count: 1 },
    ],
  },
  {
    id: 'alc_food_ration',
    name: 'Lương Khô Hành Quân',
    branch: 'potion',
    minAlchemyLevel: 1,
    rarity: 'common',
    expGain: 16,
    goldCost: 6,
    outputTemplateId: 'food_ration',
    baseQty: 2,
    icon: '🥖',
    desc: 'Chống đói khi thám hiểm đường dài: +55 No & +30 HP.',
    ingredients: [
      { templateId: 'mat_yeu_thu_nhuc', name: 'Thịt Yêu Thú', count: 1 },
      { templateId: 'mat_thao_duoc', name: 'Thảo Dược Hoang', count: 1 },
    ],
  },
  {
    id: 'alc_water_flask',
    name: 'Bình Linh Tuyền Tinh Khiết',
    branch: 'potion',
    minAlchemyLevel: 1,
    rarity: 'uncommon',
    expGain: 22,
    goldCost: 10,
    outputTemplateId: 'water_flask',
    baseQty: 2,
    icon: '🫙',
    desc: 'Giải khát sa mạc & dung nham: +65 Khát & +40 MP.',
    ingredients: [{ templateId: 'mat_nuoc_suoi', name: 'Nước Suối Linh Tuyền', count: 2 }],
  },
  {
    id: 'alc_pot_detox',
    name: 'Thuốc Giải Độc & Tẩy Chướng',
    branch: 'potion',
    minAlchemyLevel: 2,
    rarity: 'uncommon',
    expGain: 32,
    goldCost: 18,
    outputTemplateId: 'pot_detox',
    baseQty: 2,
    icon: '🧪',
    desc: 'Xóa sạch Độc, Thiêu Đốt, Hàn Băng, Chảy Máu & Ma Khí.',
    ingredients: [
      { templateId: 'mat_doc_thao', name: 'Hắc Độc Thảo', count: 1 },
      { templateId: 'mat_thao_duoc', name: 'Thảo Dược Hoang', count: 2 },
      { templateId: 'mat_nuoc_suoi', name: 'Nước Suối Linh Tuyền', count: 1 },
    ],
  },
  {
    id: 'alc_pot_mp_medium',
    name: 'Dược Thủy Hồi Pháp Trung',
    branch: 'potion',
    minAlchemyLevel: 2,
    rarity: 'rare',
    expGain: 38,
    goldCost: 26,
    outputTemplateId: 'pot_mp_medium',
    baseQty: 2,
    icon: '🔷',
    desc: 'Chiết xuất Tụ Linh Hoa hồi +150 MP & +30 Thể Lực.',
    ingredients: [
      { templateId: 'crop_tu_linh_hoa', name: 'Tụ Linh Hoa', count: 1 },
      { templateId: 'mat_nuoc_suoi', name: 'Nước Suối Linh Tuyền', count: 2 },
    ],
  },
  {
    id: 'alc_pot_hp_medium',
    name: 'Dược Thủy Hồi Huyết Trung',
    branch: 'potion',
    minAlchemyLevel: 2,
    rarity: 'rare',
    expGain: 38,
    goldCost: 26,
    outputTemplateId: 'pot_hp_medium',
    baseQty: 2,
    icon: '🩸',
    desc: 'Pha chế từ Thiên Niên Huyết Sâm hồi +260 HP.',
    ingredients: [
      { templateId: 'crop_huyet_sam', name: 'Thiên Niên Huyết Sâm', count: 1 },
      { templateId: 'mat_thao_duoc', name: 'Thảo Dược Hoang', count: 2 },
    ],
  },
  {
    id: 'alc_pot_mp_large',
    name: 'Tinh Hoa Hồi Linh Đại',
    branch: 'potion',
    minAlchemyLevel: 4,
    rarity: 'epic',
    expGain: 65,
    goldCost: 55,
    outputTemplateId: 'pot_mp_large',
    baseQty: 2,
    icon: '💠',
    desc: 'Hồi ngay +340 MP & +60 Thể Lực cho những trận đánh Boss dài hơi.',
    ingredients: [
      { templateId: 'crop_bang_tuyet_lien', name: 'Băng Tuyết Liên', count: 1 },
      { templateId: 'mat_nuoc_suoi', name: 'Nước Suối Linh Tuyền', count: 3 },
      { templateId: 'mat_quai_hach', name: 'Yêu Đan / Quái Hạch', count: 1 },
    ],
  },
  // Nhánh Đan Dược Tu Luyện
  {
    id: 'alc_pill_tu_khi',
    name: 'Tụ Khí Đan',
    branch: 'pill',
    minAlchemyLevel: 2,
    rarity: 'rare',
    expGain: 45,
    goldCost: 35,
    outputTemplateId: 'pill_tu_khi',
    baseQty: 1,
    icon: '🔵',
    desc: 'Hồi +180 MP và buff +7 MP/s liên tục trong 90 giây!',
    ingredients: [
      { templateId: 'crop_linh_thao', name: 'Thanh Linh Thảo', count: 2 },
      { templateId: 'mat_quai_hach', name: 'Yêu Đan / Quái Hạch', count: 1 },
    ],
  },
  {
    id: 'alc_pill_tich_coc',
    name: 'Tịch Cốc Đan',
    branch: 'pill',
    minAlchemyLevel: 3,
    rarity: 'epic',
    expGain: 58,
    goldCost: 48,
    outputTemplateId: 'pill_tich_coc',
    baseQty: 1,
    icon: '🟢',
    desc: 'Đan sinh tồn tối thượng: hồi 100% No & Khát cùng +120 HP/MP.',
    ingredients: [
      { templateId: 'crop_linh_moc_qua', name: 'Quả Linh Mộc', count: 1 },
      { templateId: 'crop_huyet_sam', name: 'Thiên Niên Huyết Sâm', count: 1 },
      { templateId: 'mat_nuoc_suoi', name: 'Nước Suối Linh Tuyền', count: 2 },
    ],
  },
  {
    id: 'alc_pill_bach_doc',
    name: 'Bách Độc Bất Xâm Đan',
    branch: 'pill',
    minAlchemyLevel: 3,
    rarity: 'epic',
    expGain: 68,
    goldCost: 60,
    outputTemplateId: 'pill_bach_doc',
    baseQty: 1,
    icon: '🟣',
    desc: 'Giải toàn bộ trạng thái xấu và miễn nhiễm Độc/Cháy/Băng/Ma Khí 180s!',
    ingredients: [
      { templateId: 'mat_doc_thao', name: 'Hắc Độc Thảo', count: 2 },
      { templateId: 'crop_bo_de_tu_qua', name: 'Bồ Đề Thánh Quả', count: 1 },
    ],
  },
  {
    id: 'alc_pill_kim_dan',
    name: 'Kim Đan Cửu Chuyển',
    branch: 'pill',
    minAlchemyLevel: 5,
    rarity: 'legendary',
    expGain: 105,
    goldCost: 110,
    outputTemplateId: 'pill_kim_dan',
    baseQty: 1,
    icon: '🟡',
    desc: 'Hồi +520 HP/MP & tăng vĩnh viễn +2 Trí Tuệ, +2 Linh Lực!',
    ingredients: [
      { templateId: 'crop_hoang_kim_qua', name: 'Quả Hoàng Kim', count: 1 },
      { templateId: 'mat_tien_lo', name: 'Cam Lộ Thiên Giới', count: 1 },
      { templateId: 'mat_linh_ngoc', name: 'Linh Ngọc Cổ', count: 1 },
    ],
  },
  {
    id: 'alc_pill_pha_canh',
    name: 'Phá Cảnh Thần Đan',
    branch: 'pill',
    minAlchemyLevel: 6,
    rarity: 'mythic',
    expGain: 150,
    goldCost: 180,
    outputTemplateId: 'pill_pha_canh',
    baseQty: 1,
    icon: '🌟',
    desc: 'Cộng +350 EXP cảnh giới & vĩnh viễn +3 Công Kích, +3 Thể Phách!',
    ingredients: [
      { templateId: 'crop_hon_don_lien', name: 'Hỗn Độn Thanh Liên', count: 1 },
      { templateId: 'mat_ma_huyet', name: 'Tinh Huyết Ma Tộc', count: 1 },
      { templateId: 'mat_tien_lo', name: 'Cam Lộ Thiên Giới', count: 1 },
    ],
  },
];

export const ALCHEMY_RECIPE_MAP: Record<string, AlchemyRecipeDef> = Object.fromEntries(
  ALCHEMY_RECIPES.map((r) => [r.id, r])
);

export function createInitialProfessionState(): ProfessionState {
  return {
    alchemyLevel: 1,
    alchemyExp: 0,
    alchemyExpToNext: 100,
    alchemyRank: 'F',
    totalBrewed: 0,
    pillsCrafted: 0,
  };
}

export function getAlchemyRankForLevel(level: number): RankTier {
  if (level >= 13) return 'SSS';
  if (level >= 10) return 'S';
  if (level >= 8) return 'A';
  if (level >= 6) return 'B';
  if (level >= 4) return 'C';
  if (level >= 2) return 'D';
  return 'F';
}

export function grantAlchemyExp(
  prof: ProfessionState,
  expGain: number,
  isPill: boolean
): { next: ProfessionState; leveledUp: boolean } {
  let lv = prof.alchemyLevel;
  let exp = prof.alchemyExp + expGain;
  let req = prof.alchemyExpToNext;
  let leveledUp = false;

  while (exp >= req) {
    exp -= req;
    lv += 1;
    req = Math.round(req * 1.45);
    leveledUp = true;
  }

  return {
    leveledUp,
    next: {
      alchemyLevel: lv,
      alchemyExp: exp,
      alchemyExpToNext: req,
      alchemyRank: getAlchemyRankForLevel(lv),
      totalBrewed: prof.totalBrewed + 1,
      pillsCrafted: prof.pillsCrafted + (isPill ? 1 : 0),
    },
  };
}

export interface AlchemyQualityResult {
  label: 'Hạ Phẩm' | 'Trung Phẩm' | 'Thượng Phẩm' | 'Cực Phẩm' | 'Đan Văn Tuyệt Thế';
  mult: number;
  color: string;
  bonusQty: number;
}

export function rollAlchemyQuality(
  alchemyLevel: number,
  intStat: number,
  lukStat: number
): AlchemyQualityResult {
  const score = Math.random() * 100 + alchemyLevel * 3.5 + intStat * 0.25 + lukStat * 0.35;
  if (score >= 122) {
    return { label: 'Đan Văn Tuyệt Thế', mult: 1.85, color: '#fde047', bonusQty: 1 };
  }
  if (score >= 104) {
    return { label: 'Cực Phẩm', mult: 1.5, color: '#e879f9', bonusQty: 1 };
  }
  if (score >= 82) {
    return { label: 'Thượng Phẩm', mult: 1.25, color: '#38bdf8', bonusQty: 0 };
  }
  if (score >= 48) {
    return { label: 'Trung Phẩm', mult: 1.0, color: '#4ade80', bonusQty: 0 };
  }
  return { label: 'Hạ Phẩm', mult: 0.85, color: '#94a3b8', bonusQty: 0 };
}
