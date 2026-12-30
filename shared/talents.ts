import { RANK_ORDER, type RankTier } from './ranks';
import { EXPANDED_TALENTS } from './talentsExpanded';
import type { TalentDef } from './types';

export function getTalentRank(t: TalentDef): RankTier {
  if (t.rank) return t.rank;
  if (t.isSupreme) return 'SSS';
  switch (t.rarity) {
    case 'mythic':
      return 'S';
    case 'legendary':
      return 'A';
    case 'epic':
      return 'B';
    case 'rare':
      return 'C';
    case 'uncommon':
    case 'common':
    default:
      return 'D';
  }
}

const BASE_TALENTS: TalentDef[] = [
  {
    id: 'thien_do_anh_tai',
    name: 'Thiên Đố Anh Tài',
    rarity: 'mythic',
    category: 'combat',
    description: '+25% EXP nhận được, giảm 15% hồi chiêu mọi kỹ năng, +8 INT & +8 SPI.',
    effects: { expMult: 0.25, cooldownReduction: 0.15, statFlat: { int: 8, spi: 8 } },
  },
  {
    id: 'bat_tu_chi_than',
    name: 'Bất Tử Chi Thân',
    rarity: 'legendary',
    category: 'combat',
    description: '+25% HP tối đa, +8% Hút Máu và hồi HP nhanh hơn theo Thể Phách.',
    effects: { hpPct: 0.25, lifesteal: 0.08, statFlat: { vit: 10 }, vitToRegenRatio: 0.2 },
  },
  {
    id: 'van_thu_chi_chu',
    name: 'Vạn Thú Chi Chủ',
    rarity: 'legendary',
    category: 'pet',
    description: '+1 ô Linh Thú xuất chiến, +35% sức mạnh Linh Thú, +25% tỷ lệ Bắt Quái.',
    effects: { maxActivePets: 1, petPowerMult: 0.35, captureBonus: 0.25 },
  },
  {
    id: 'than_nong_tai_the',
    name: 'Thần Nông Tái Thế',
    rarity: 'epic',
    category: 'farm',
    description: 'Tốc độ trồng trọt +60%, tỷ lệ cây Đột Biến +20%.',
    effects: { farmSpeedMult: 0.6, mutationBonus: 0.2, statFlat: { spi: 6 } },
  },
  {
    id: 'huyet_ma_dao_the',
    name: 'Huyết Ma Đạo Thể',
    rarity: 'epic',
    category: 'combat',
    description: 'Chuyển 50% INT thành Công Kích Vật Lý & +6% Hút Máu.',
    effects: { intToPhysAtkRatio: 0.5, lifesteal: 0.06 },
  },
  {
    id: 'co_quan_dai_su',
    name: 'Cơ Quan Đại Sư',
    rarity: 'rare',
    category: 'craft',
    description: 'Chế tạo có thêm cơ hội nhảy bậc hiếm, +12 INT & giảm 8% hồi chiêu.',
    effects: { craftTierBonus: 1, statFlat: { int: 12 }, cooldownReduction: 0.08 },
  },
  {
    id: 'con_cung_khi_van',
    name: 'Con Cưng Khí Vận',
    rarity: 'mythic',
    category: 'luck',
    description: '+18 LUK, +12% Bạo Kích, +35% sát thương Bạo Kích & +20% Vàng rơi.',
    effects: { statFlat: { luk: 18 }, critRate: 0.12, critMult: 0.35, goldMult: 0.2 },
  },
  {
    id: 'gian_thuong_thien_bam',
    name: 'Gian Thương Thiên Bẩm',
    rarity: 'rare',
    category: 'trade',
    description: 'Bán đồ Thương Hội được giá +25%, mua đồ giảm giá 15%, +12 CHA.',
    effects: { tradeSellMult: 0.25, tradeBuyMult: -0.15, statFlat: { cha: 12 } },
  },
  {
    id: 'kiem_tam_thong_minh',
    name: 'Kiếm Tâm Thông Minh',
    rarity: 'epic',
    category: 'combat',
    description: '+18% Công Kích, +8% Bạo Kích, +8 ATK.',
    effects: { statPct: { atk: 0.18 }, critRate: 0.08, statFlat: { atk: 8 } },
  },
  {
    id: 'hon_don_linh_can',
    name: 'Hỗn Độn Linh Căn',
    rarity: 'mythic',
    category: 'hybrid',
    description: 'Tăng +12% toàn bộ 8 chỉ số gốc và +12% MP tối đa.',
    effects: {
      statPct: { atk: 0.12, def: 0.12, int: 0.12, agi: 0.12, vit: 0.12, luk: 0.12, spi: 0.12, cha: 0.12 },
      mpPct: 0.12,
    },
  },
  {
    id: 'phan_chan_kim_chung',
    name: 'Phản Chấn Kim Chung',
    rarity: 'epic',
    category: 'combat',
    description: 'Phản 25% sát thương nhận vào và chuyển 65% DEF thành ATK.',
    effects: { reflectPct: 0.25, defToPhysAtkRatio: 0.65, statFlat: { def: 10 } },
  },
  {
    id: 'lang_ba_vi_bo',
    name: 'Lăng Ba Vi Bộ',
    rarity: 'rare',
    category: 'combat',
    description: '+12% Né Tránh, +14 AGI.',
    effects: { dodgeRate: 0.12, statFlat: { agi: 14 } },
  },
  {
    id: 'doc_co_cau_bai',
    name: 'Độc Cô Cầu Bại',
    rarity: 'legendary',
    category: 'combat',
    description: '+10% Bạo Kích, +50% sát thương Bạo Kích, +12 ATK.',
    effects: { critRate: 0.1, critMult: 0.5, statFlat: { atk: 12 } },
  },
  {
    id: 'luyen_dan_ky_tai',
    name: 'Luyện Đan Kỳ Tài',
    rarity: 'uncommon',
    category: 'craft',
    description: '+10 SPI, +10 INT, +1 bậc hiếm khi luyện đan & rèn.',
    effects: { statFlat: { spi: 10, int: 10 }, craftTierBonus: 1 },
  },
  {
    id: 'ke_an_tap',
    name: 'Thực Thần Bản Năng',
    rarity: 'uncommon',
    category: 'hybrid',
    description: '+15% HP tối đa, +8 VIT, +8 CHA.',
    effects: { hpPct: 0.15, statFlat: { vit: 8, cha: 8 } },
  },
  {
    id: 'cuong_chien_huyet_mach',
    name: 'Cuồng Chiến Huyết Mạch',
    rarity: 'rare',
    category: 'combat',
    description: '+14 ATK, +10 VIT, +4% Hút Máu.',
    effects: { statFlat: { atk: 14, vit: 10 }, lifesteal: 0.04 },
  },
  {
    id: 'ma_phap_phao_dai',
    name: 'Ma Pháp Pháo Đài',
    rarity: 'epic',
    category: 'combat',
    description: '+22% INT, +20% MP tối đa, giảm 10% hồi chiêu.',
    effects: { statPct: { int: 0.22 }, mpPct: 0.2, cooldownReduction: 0.1 },
  },
  {
    id: 'tho_san_kho_bau',
    name: 'Thợ Săn Kho Báu',
    rarity: 'rare',
    category: 'luck',
    description: '+25% Vàng rơi từ quái và Bí Cảnh, +12 LUK.',
    effects: { goldMult: 0.25, statFlat: { luk: 12 } },
  },
  {
    id: 'bang_tam_quyet',
    name: 'Băng Tâm Quyết',
    rarity: 'uncommon',
    category: 'combat',
    description: '+12 SPI, +8 DEF, giảm 8% hồi chiêu.',
    effects: { statFlat: { spi: 12, def: 8 }, cooldownReduction: 0.08 },
  },
  {
    id: 'viem_de_huyet_mach',
    name: 'Viêm Đế Huyết Mạch',
    rarity: 'legendary',
    category: 'combat',
    description: '+15 ATK, +15 INT, +25% sát thương Bạo Kích.',
    effects: { statFlat: { atk: 15, int: 15 }, critMult: 0.25 },
  },
  {
    id: 'tiet_kiem_linh_luc',
    name: 'Hải Nạp Bách Xuyên',
    rarity: 'common',
    category: 'hybrid',
    description: '+18% MP tối đa & +8 SPI.',
    effects: { mpPct: 0.18, statFlat: { spi: 8 } },
  },
  {
    id: 'suc_trau',
    name: 'Cửu Ngưu Nhị Hổ',
    rarity: 'common',
    category: 'combat',
    description: '+10 ATK, +10 VIT.',
    effects: { statFlat: { atk: 10, vit: 10 } },
  },
  {
    id: 'nhanh_nhu_cat',
    name: 'Tật Phong Thể Chất',
    rarity: 'common',
    category: 'combat',
    description: '+12 AGI, +5% Né Tránh.',
    effects: { statFlat: { agi: 12 }, dodgeRate: 0.05 },
  },
  {
    id: 'tay_vang_ren_do',
    name: 'Thợ Rèn Hoang Cổ',
    rarity: 'epic',
    category: 'craft',
    description: '+15 ATK, +15 DEF, +1 bậc hiếm khi rèn trang bị.',
    effects: { statFlat: { atk: 15, def: 15 }, craftTierBonus: 1 },
  },
  {
    id: 'dau_gia_bat_khuat',
    name: 'Đấu Giả Bất Khuất',
    rarity: 'rare',
    category: 'combat',
    description: '+14 DEF, +12 VIT, +12% Phản Sát Thương.',
    effects: { statFlat: { def: 14, vit: 12 }, reflectPct: 0.12 },
  },
  {
    id: 'xuc_xac_dien_cuong',
    name: 'Đánh Cược Số Mệnh',
    rarity: 'epic',
    category: 'luck',
    description: '+15 LUK, +10% Bạo Kích, +10% Né Tránh.',
    effects: { statFlat: { luk: 15 }, critRate: 0.1, dodgeRate: 0.1 },
  },
  {
    id: 'linh_hon_cong_huong',
    name: 'Linh Hồn Cộng Hưởng',
    rarity: 'rare',
    category: 'pet',
    description: '+25% sức mạnh Linh Thú, +18% tỷ lệ Bắt Quái, +8 CHA.',
    effects: { petPowerMult: 0.25, captureBonus: 0.18, statFlat: { cha: 8 } },
  },
  {
    id: 'thien_tai_hoc_lom',
    name: 'Ngộ Tính Nghịch Thiên',
    rarity: 'legendary',
    category: 'hybrid',
    description: '+30% EXP nhận được, +10 INT, +10 LUK.',
    effects: { expMult: 0.3, statFlat: { int: 10, luk: 10 } },
  },
  // 24 Thiên Phú Mở Rộng (bao gồm 3 Thiên Phú Chí Tôn Siêu Siêu Mạnh)
  {
    id: 'kiem_vuc_doc_ton',
    name: 'Kiếm Vực Độc Tôn',
    rarity: 'legendary',
    category: 'combat',
    description: '+24% ATK, +18 ATK, +10% Bạo Kích & +30% Sát Thương Bạo Kích.',
    effects: { statPct: { atk: 0.24 }, statFlat: { atk: 18 }, critRate: 0.1, critMult: 0.3 },
  },
  {
    id: 'van_phap_quy_ton',
    name: 'Vạn Pháp Quy Tông',
    rarity: 'legendary',
    category: 'combat',
    description: '+24% INT, +24% MP tối đa, giảm 16% hồi chiêu & +14 SPI.',
    effects: { statPct: { int: 0.24 }, mpPct: 0.24, cooldownReduction: 0.16, statFlat: { spi: 14 } },
  },
  {
    id: 'thai_co_hoang_the',
    name: 'Thái Cổ Hoang Thể',
    rarity: 'epic',
    category: 'combat',
    description: '+22% HP, +22% DEF, +16 VIT & +14 DEF.',
    effects: { hpPct: 0.22, statPct: { def: 0.22 }, statFlat: { vit: 16, def: 14 } },
  },
  {
    id: 'huyet_sat_tu_la',
    name: 'Huyết Sát Tu La',
    rarity: 'epic',
    category: 'combat',
    description: '+10% Hút Máu, +14 ATK, +8% Bạo Kích.',
    effects: { lifesteal: 0.1, statFlat: { atk: 14 }, critRate: 0.08 },
  },
  {
    id: 'anh_sat_vo_hinh',
    name: 'Ảnh Sát Vô Hình',
    rarity: 'epic',
    category: 'combat',
    description: '+15% Né Tránh, +18 AGI, +10% Bạo Kích.',
    effects: { dodgeRate: 0.15, statFlat: { agi: 18 }, critRate: 0.1 },
  },
  {
    id: 'kim_cang_bat_hoai',
    name: 'Kim Cang Bất Hoại',
    rarity: 'rare',
    category: 'combat',
    description: '+20 DEF, +20% Phản Sát Thương, chuyển 55% DEF thành Công Kích.',
    effects: { statFlat: { def: 20 }, reflectPct: 0.2, defToPhysAtkRatio: 0.55 },
  },
  {
    id: 'thien_loi_thuc_tinh',
    name: 'Thiên Lôi Thức Tỉnh',
    rarity: 'epic',
    category: 'combat',
    description: '+16 INT, +12 AGI, +10% Bạo Kích & giảm 10% hồi chiêu.',
    effects: { statFlat: { int: 16, agi: 12 }, critRate: 0.1, cooldownReduction: 0.1 },
  },
  {
    id: 'thoi_khong_ngung_dong',
    name: 'Thời Không Ngưng Đọng',
    rarity: 'mythic',
    category: 'hybrid',
    description: 'Giảm 22% hồi chiêu mọi kỹ năng, +15% Né Tránh, +16 INT & +16 AGI.',
    effects: { cooldownReduction: 0.22, dodgeRate: 0.15, statFlat: { int: 16, agi: 16 } },
  },
  {
    id: 'thien_co_than_toan',
    name: 'Thiên Cơ Thần Toán',
    rarity: 'legendary',
    category: 'luck',
    description: '+24 LUK, +14% Bạo Kích, +30% Vàng & +20% EXP.',
    effects: { statFlat: { luk: 24 }, critRate: 0.14, goldMult: 0.3, expMult: 0.2 },
  },
  {
    id: 'ngu_thu_hoang_gia',
    name: 'Ngự Thú Hoàng Giả',
    rarity: 'mythic',
    category: 'pet',
    description: '+1 ô Linh Thú xuất chiến, +55% Sức Mạnh Pet, +35% Tỷ lệ Bắt Quái & +15 CHA.',
    effects: { maxActivePets: 1, petPowerMult: 0.55, captureBonus: 0.35, statFlat: { cha: 15 } },
  },
  {
    id: 'duoc_vuong_truyen_nhan',
    name: 'Dược Vương Truyền Nhân',
    rarity: 'epic',
    category: 'craft',
    description: '+18 SPI, +15 VIT, +1 bậc hiếm luyện đan & +18% HP/MP.',
    effects: { statFlat: { spi: 18, vit: 15 }, craftTierBonus: 1, hpPct: 0.18, mpPct: 0.18 },
  },
  {
    id: 'cuu_chuyen_linh_mach',
    name: 'Cửu Chuyển Linh Mạch',
    rarity: 'legendary',
    category: 'hybrid',
    description: '+32% MP tối đa, +20 SPI, giảm 15% hồi chiêu & +18% EXP.',
    effects: { mpPct: 0.32, statFlat: { spi: 20 }, cooldownReduction: 0.15, expMult: 0.18 },
  },
  {
    id: 'tai_loc_hanh_thong',
    name: 'Tài Lộc Hanh Thông',
    rarity: 'epic',
    category: 'trade',
    description: '+40% giá bán Thương Hội, giảm 20% giá mua, +30% Vàng rơi & +18 CHA.',
    effects: { tradeSellMult: 0.4, tradeBuyMult: -0.2, goldMult: 0.3, statFlat: { cha: 18 } },
  },
  {
    id: 'thien_dia_linh_vien',
    name: 'Thiên Địa Linh Viên',
    rarity: 'legendary',
    category: 'farm',
    description: 'Tốc độ trồng trọt +95%, tỷ lệ đột biến +35%, +16 SPI & +14 LUK.',
    effects: { farmSpeedMult: 0.95, mutationBonus: 0.35, statFlat: { spi: 16, luk: 14 } },
  },
  {
    id: 'than_tuong_chuc_phuc',
    name: 'Thần Tượng Chúc Phúc',
    rarity: 'epic',
    category: 'craft',
    description: '+2 bậc hiếm khi rèn/chế tạo, +16 ATK, +16 DEF.',
    effects: { craftTierBonus: 2, statFlat: { atk: 16, def: 16 } },
  },
  {
    id: 'ho_phach_cuong_phong',
    name: 'Hổ Phách Cuồng Phong',
    rarity: 'rare',
    category: 'combat',
    description: '+15 ATK, +15 AGI, +6% Bạo Kích.',
    effects: { statFlat: { atk: 15, agi: 15 }, critRate: 0.06 },
  },
  {
    id: 'thuy_linh_tinh_tam',
    name: 'Thủy Linh Tĩnh Tâm',
    rarity: 'uncommon',
    category: 'hybrid',
    description: '+14 SPI, +10 INT, +12% MP.',
    effects: { statFlat: { spi: 14, int: 10 }, mpPct: 0.12 },
  },
  {
    id: 'dia_long_huyet_quyet',
    name: 'Địa Long Huyết Quyết',
    rarity: 'uncommon',
    category: 'combat',
    description: '+16 VIT, +12 DEF, +10% HP.',
    effects: { statFlat: { vit: 16, def: 12 }, hpPct: 0.1 },
  },
  {
    id: 'thien_nhan_do_vat',
    name: 'Thiên Nhãn Đạo Vật',
    rarity: 'rare',
    category: 'luck',
    description: '+16 LUK, +12 CHA, +22% Vàng rơi.',
    effects: { statFlat: { luk: 16, cha: 12 }, goldMult: 0.22 },
  },
  {
    id: 'ma_hon_cong_huong',
    name: 'Ma Hồn Cộng Hưởng',
    rarity: 'epic',
    category: 'combat',
    description: 'Chuyển 70% INT thành ATK, +16 INT & +8% Hút Máu.',
    effects: { intToPhysAtkRatio: 0.7, statFlat: { int: 16 }, lifesteal: 0.08 },
  },
  {
    id: 'van_co_truong_sinh',
    name: 'Vạn Cổ Trường Sinh Thể',
    rarity: 'mythic',
    category: 'hybrid',
    description: '+38% HP tối đa, +22 VIT, hồi máu cực mạnh theo VIT & +20% EXP.',
    effects: { hpPct: 0.38, statFlat: { vit: 22 }, vitToRegenRatio: 0.35, expMult: 0.2 },
  },
  // 3 THIÊN PHÚ CHÍ TÔN SIÊU SIÊU MẠNH (CỰC HIẾM)
  {
    id: 'hong_mong_dao_the',
    name: '👑 Hồng Mông Chí Tôn Đạo Thể',
    rarity: 'mythic',
    category: 'hybrid',
    isSupreme: true,
    description:
      '👑 SIÊU THIÊN PHÚ SSS: +35% TOÀN BỘ 8 chỉ số gốc, +40% HP/MP/EXP/Vàng, +20% Bạo Kích, +70% Sát Thương Bạo, +12% Hút Máu & giảm 25% hồi chiêu!',
    effects: {
      statPct: { atk: 0.35, def: 0.35, int: 0.35, agi: 0.35, vit: 0.35, luk: 0.35, spi: 0.35, cha: 0.35 },
      hpPct: 0.4,
      mpPct: 0.4,
      critRate: 0.2,
      critMult: 0.7,
      lifesteal: 0.12,
      cooldownReduction: 0.25,
      expMult: 0.4,
      goldMult: 0.4,
    },
  },
  {
    id: 'thien_dao_chung_cuc',
    name: '👑 Thiên Đạo Chung Cực Giả',
    rarity: 'mythic',
    category: 'combat',
    isSupreme: true,
    description:
      '👑 SIÊU THIÊN PHÚ SSS: +30 ATK/INT/SPI/LUK, +25% Bạo Kích, +100% Sát Thương Bạo, giảm 30% hồi chiêu, +1 ô Pet & +50% sức mạnh Linh Thú!',
    effects: {
      statFlat: { atk: 30, int: 30, spi: 30, luk: 30 },
      critRate: 0.25,
      critMult: 1.0,
      cooldownReduction: 0.3,
      maxActivePets: 1,
      petPowerMult: 0.5,
    },
  },
  {
    id: 'bat_diet_than_hoang',
    name: '👑 Bất Diệt Thần Hoàng Thể',
    rarity: 'mythic',
    category: 'combat',
    isSupreme: true,
    description:
      '👑 SIÊU THIÊN PHÚ SSS: +60% HP tối đa, +30 VIT/DEF, +18% Hút Máu, +35% Phản Sát Thương, chuyển 85% DEF thành ATK & hồi phục siêu tốc!',
    effects: {
      hpPct: 0.6,
      statFlat: { vit: 30, def: 30 },
      lifesteal: 0.18,
      reflectPct: 0.35,
      defToPhysAtkRatio: 0.85,
      vitToRegenRatio: 0.45,
    },
  },
  // =========================================================================
  // 12 THIÊN PHÚ PHẾ VẬT (TIER F — Yếu / Tật xấu / Bất lợi)
  // =========================================================================
  {
    id: 'kinh_mach_tac_nghen',
    name: '💀 Kinh Mạch Tắc Nghẽn',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'hybrid',
    description: '💀 PHẾ VẬT F: -3 SPI, -8% MP tối đa (được cái dai sức +1 VIT).',
    effects: { statFlat: { spi: -3, vit: 1 }, mpPct: -0.08 },
  },
  {
    id: 'tay_run_cam_kiem',
    name: '💀 Tay Run Cầm Kiếm',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'combat',
    description: '💀 PHẾ VẬT F: -3 ATK, -2% Bạo Kích do cầm vũ khí bị run (+1 LUK).',
    effects: { statFlat: { atk: -3, luk: 1 }, critRate: -0.02 },
  },
  {
    id: 'mat_kem_quang_ga',
    name: '💀 Mắt Kém Quáng Gà',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'combat',
    description: '💀 PHẾ VẬT F: -3 AGI, -3% Né Tránh vì nhìn nhầm bóng quái (+1 DEF).',
    effects: { statFlat: { agi: -3, def: 1 }, dodgeRate: -0.03 },
  },
  {
    id: 'khi_van_den_dui',
    name: '💀 Khí Vận Đen Đủi',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'luck',
    description: '💀 PHẾ VẬT F: -5 LUK, -10% Vàng rơi, xui tận mạng (+1 VIT).',
    effects: { statFlat: { luk: -5, vit: 1 }, goldMult: -0.1 },
  },
  {
    id: 'nao_ca_vang',
    name: '💀 Não Cá Vàng',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'hybrid',
    description: '💀 PHẾ VẬT F: -3 INT, -10% EXP nhận được vì học đâu quên đó.',
    effects: { statFlat: { int: -3 }, expMult: -0.1 },
  },
  {
    id: 'the_chat_giay_mong',
    name: '💀 Thể Chất Giấy Mỏng',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'combat',
    description: '💀 PHẾ VẬT F: -3 VIT, -3 DEF, -8% HP tối đa — gió thổi nhẹ cũng ngã.',
    effects: { statFlat: { vit: -3, def: -3 }, hpPct: -0.08 },
  },
  {
    id: 'so_mau_ngat_xiu',
    name: '💀 Sợ Máu Ngất Xỉu',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'combat',
    description: '💀 PHẾ VẬT F: -4% Công Kích, -2 ATK — thấy máu là bủn rủn chân tay.',
    effects: { statPct: { atk: -0.04 }, statFlat: { atk: -2 } },
  },
  {
    id: 'linh_luc_ro_ri',
    name: '💀 Linh Lực Rò Rỉ',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'craft',
    description: '💀 PHẾ VẬT F: -10% MP tối đa, -2 SPI, +5% thời gian hồi chiêu.',
    effects: { mpPct: -0.1, statFlat: { spi: -2 }, cooldownReduction: -0.05 },
  },
  {
    id: 'phan_xa_rua_bo',
    name: '💀 Phản Xạ Rùa Bò',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'combat',
    description: '💀 PHẾ VẬT F: -4 AGI, -4% Né Tránh, phản ứng chậm nửa nhịp.',
    effects: { statFlat: { agi: -4 }, dodgeRate: -0.04 },
  },
  {
    id: 'an_noi_vo_duyen',
    name: '💀 Ăn Nói Vô Duyên',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'trade',
    description: '💀 PHẾ VẬT F: -5 CHA, bán đồ bị ép giá -12% & mua đắt hơn +10%.',
    effects: { statFlat: { cha: -5 }, tradeSellMult: -0.12, tradeBuyMult: 0.1 },
  },
  {
    id: 'mui_co_the_quai_so',
    name: '💀 Mùi Cơ Thể Quái Sợ',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'pet',
    description: '💀 PHẾ VẬT F: -10% tỷ lệ Bắt Linh Thú, -10% sức mạnh Pet, -2 CHA.',
    effects: { captureBonus: -0.1, petPowerMult: -0.1, statFlat: { cha: -2 } },
  },
  {
    id: 'hoc_mot_quen_muoi',
    name: '💀 Học Một Quên Mười',
    rarity: 'common',
    rank: 'F',
    isFlawed: true,
    category: 'farm',
    description: '💀 PHẾ VẬT F: -12% EXP, tốc độ trồng trọt -15%, -2 INT.',
    effects: { expMult: -0.12, farmSpeedMult: -0.15, statFlat: { int: -2 } },
  },
];

export const TALENTS: TalentDef[] = [...BASE_TALENTS, ...EXPANDED_TALENTS].sort(
  (a, b) => RANK_ORDER.indexOf(getTalentRank(a)) - RANK_ORDER.indexOf(getTalentRank(b))
);

export const TALENT_MAP: Record<string, TalentDef> = Object.fromEntries(
  TALENTS.map((t) => [t.id, t])
);

export const TALENT_TIER_WEIGHTS: Record<RankTier, number> = {
  F: 38.0,
  D: 27.0,
  C: 17.0,
  B: 10.0,
  A: 5.5,
  S: 2.1,
  SSS: 0.4,
};

function talentsContradict(a: TalentDef, b: TalentDef): boolean {
  const expA = a.effects?.expMult;
  const expB = b.effects?.expMult;
  if (expA !== undefined && expB !== undefined && ((expA > 1 && expB < 1) || (expA < 1 && expB > 1))) {
    return true;
  }
  const flatA = a.effects?.statFlat ?? {};
  const flatB = b.effects?.statFlat ?? {};
  for (const key of Object.keys(flatA) as Array<keyof typeof flatA>) {
    const va = flatA[key] ?? 0;
    const vb = flatB[key] ?? 0;
    if ((va >= 5 && vb <= -2) || (vb >= 5 && va <= -2)) return true;
  }
  return false;
}

export function rollRandomTalents(count = 3): TalentDef[] {
  const pool = [...TALENTS];
  const picked: TalentDef[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const eligible = pool.filter((t) => !picked.some((p) => talentsContradict(p, t)));
    const source = eligible.length > 0 ? eligible : pool;
    const byTier: Partial<Record<RankTier, TalentDef[]>> = {};
    for (const t of source) {
      const rk = getTalentRank(t);
      (byTier[rk] ??= []).push(t);
    }
    const activeTiers = RANK_ORDER.filter((rk) => (byTier[rk]?.length ?? 0) > 0);
    const totalWeight = activeTiers.reduce((sum, rk) => sum + TALENT_TIER_WEIGHTS[rk], 0);
    let r = Math.random() * totalWeight;
    let pickedTier: RankTier = activeTiers[0];
    for (const rk of activeTiers) {
      r -= TALENT_TIER_WEIGHTS[rk];
      if (r <= 0) {
        pickedTier = rk;
        break;
      }
    }
    const candidates = byTier[pickedTier] ?? source;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    picked.push(chosen);
    const idx = pool.findIndex((t) => t.id === chosen.id);
    if (idx >= 0) pool.splice(idx, 1);
  }
  return picked;
}
