import { RANK_ORDER, type RankTier } from './ranks';
import { EXPANDED_ORIGINS } from './originsExpanded';
import type {
  CharacterBio,
  CharacterOriginId,
  CharacterStoryline,
  RealmId,
  StatKey,
  StoryChapter,
  SystemId,
} from './types';
import { BACKGROUND_MAP } from './bio';

export interface OriginDef {
  id: CharacterOriginId;
  name: string;
  icon: string;
  color: string;
  rank: RankTier;
  rollWeight: number;
  isSupreme?: boolean;
  shortTag: string;
  bonusSummary: string;
  lore: string;
  starterItemId: string;
  starterGoldBonus: number;
  extraStarterItems?: Array<{ id: string; count: number }>;
  permStatBonus?: Partial<Record<StatKey, number>>;
  pctBonus?: {
    hpPct?: number;
    mpPct?: number;
    atkPct?: number;
    expPct?: number;
    goldPct?: number;
    critPct?: number;
  };
}

const BASE_CHARACTER_ORIGINS: OriginDef[] = [
  // =========================================================================
  // CẤP F — PHẾ VẬT (5 Nhánh)
  // =========================================================================
  {
    id: 'an_may_dau_duong',
    name: 'Ăn Mày Đầu Đường',
    icon: '🥣',
    color: '#94a3b8',
    rank: 'F',
    rollWeight: 1,
    shortTag: '💀 PHẾ VẬT F: Lang thang xin ăn đầu chợ, thân tàn lực kiệt',
    bonusSummary: '+10 LT, -2 ATK / -3 CHA / -1 VIT, -5% HP, 1 Lương Khô',
    lore: 'Sống qua ngày bằng bát cơm nguội nơi góc chợ, bị chó dữ rượt đuổi còn nhiều hơn đánh quái.',
    starterItemId: 'food_ration',
    starterGoldBonus: 10,
    permStatBonus: { atk: -2, cha: -3, vit: -1 },
    pctBonus: { hpPct: -5 },
  },
  {
    id: 'no_le_bo_tron',
    name: 'Nô Lệ Bỏ Trốn',
    icon: '⛓️',
    color: '#71717a',
    rank: 'F',
    rollWeight: 1,
    shortTag: '💀 PHẾ VẬT F: Tháo xiềng xích trốn khỏi hầm mỏ tăm tối',
    bonusSummary: '+15 LT, -2 DEF / -2 CHA / -2 LUK, -10% Vàng, 1 Lương Khô',
    lore: 'Từng mang gông cùm kéo xe đá suốt nhiều năm, trốn thoát trong đêm mưa với thương tích đầy mình.',
    starterItemId: 'food_ration',
    starterGoldBonus: 15,
    permStatBonus: { def: -2, cha: -2, luk: -2 },
    pctBonus: { goldPct: -10 },
  },
  {
    id: 'con_no_chay_tron',
    name: 'Con Nợ Bị Truy Đuổi',
    icon: '💸',
    color: '#a1a1aa',
    rank: 'F',
    rollWeight: 1,
    shortTag: '💀 PHẾ VẬT F: Trắng tay nợ ngập đầu, đi đâu cũng bị chủ nợ săn',
    bonusSummary: '+0 LT, -3 LUK / -2 CHA / -1 DEF, -15% Vàng, 1 Lương Khô',
    lore: 'Gia sản bị tịch thu sạch sành sanh vì bảo lãnh cho kẻ phản bội, khởi đầu hoàn toàn tay trắng.',
    starterItemId: 'food_ration',
    starterGoldBonus: 0,
    permStatBonus: { luk: -3, cha: -2, def: -1 },
    pctBonus: { goldPct: -15 },
  },
  {
    id: 'phe_nhan_kinh_mach',
    name: 'Phế Nhân Đứt Kinh Mạch',
    icon: '🩻',
    color: '#64748b',
    rank: 'F',
    rollWeight: 1,
    shortTag: '💀 PHẾ VẬT F: Bị phế bỏ tu vi, đan điền rò rỉ linh khí',
    bonusSummary: '+20 LT, -4 SPI / -2 INT / -1 ATK, -12% MP, 1 Thuốc Máu Nhỏ',
    lore: 'Từng lỡ dại luyện công tẩu hỏa nhập ma khiến tám mạch đứt lìa, nay phải bò lại từ đáy vực.',
    starterItemId: 'pot_hp_small',
    starterGoldBonus: 20,
    permStatBonus: { spi: -4, int: -2, atk: -1 },
    pctBonus: { mpPct: -12 },
  },
  {
    id: 'ke_xui_xeo',
    name: 'Kẻ Xui Xẻo Bẩm Sinh',
    icon: '🐈‍⬛',
    color: '#9ca3af',
    rank: 'F',
    rollWeight: 1,
    shortTag: '💀 PHẾ VẬT F: Đi đường đạp đinh, uống nước sặc, sao quả tạ chiếu mệnh',
    bonusSummary: '+5 LT, -5 LUK / -1 AGI, -3% Bạo / -5% EXP, 1 Lương Khô',
    lore: 'Từ ngày chào đời đến giờ chưa từng trúng thưởng lấy một đồng, đến mở rương cũng hay gặp bẫy.',
    starterItemId: 'food_ration',
    starterGoldBonus: 5,
    permStatBonus: { luk: -5, agi: -1 },
    pctBonus: { critPct: -3, expPct: -5 },
  },

  // =========================================================================
  // CẤP D — HẠ ĐẲNG (3 Nhánh)
  // =========================================================================
  {
    id: 'tieu_nhi_quan_tro',
    name: 'Tiểu Nhị Quán Trọ',
    icon: '🍵',
    color: '#4ade80',
    rank: 'D',
    rollWeight: 1,
    shortTag: 'Cấp D: Chạy bàn trà quán nơi ngã ba đường',
    bonusSummary: '+50 LT, +1 AGI / +1 CHA, 1 Lương Khô',
    lore: 'Quen chạy bàn bưng bê và nghe lỏm tin tức giang hồ từ khách qua đường.',
    starterItemId: 'food_ration',
    starterGoldBonus: 50,
    permStatBonus: { agi: 1, cha: 1 },
  },
  {
    id: 'tieu_phu_don_cui',
    name: 'Tiều Phu Đốn Củi',
    icon: '🪓',
    color: '#22c55e',
    rank: 'D',
    rollWeight: 1,
    shortTag: 'Cấp D: Đốn củi bìa rừng đổi từng đấu gạo',
    bonusSummary: '+45 LT, +2 VIT / +1 ATK, 1 Thuốc Máu Nhỏ',
    lore: 'Ngày ngày vác rìu lên núi đốn củi, tuy không biết công pháp nhưng sức bền dẻo dai.',
    starterItemId: 'pot_hp_small',
    starterGoldBonus: 45,
    permStatBonus: { vit: 2, atk: 1 },
  },
  {
    id: 'phu_khuon_vac',
    name: 'Phu Khuân Vác Bến Cảng',
    icon: '📦',
    color: '#86efac',
    rank: 'D',
    rollWeight: 1,
    shortTag: 'Cấp D: Bốc vác hàng hóa trên bến tàu thương hội',
    bonusSummary: '+55 LT, +2 DEF / +1 VIT, 1 Lương Khô',
    lore: 'Vai u thịt bắp từ năm mười lăm tuổi vác kiện hàng trăm cân, chịu đòn khá lỳ.',
    starterItemId: 'food_ration',
    starterGoldBonus: 55,
    permStatBonus: { def: 2, vit: 1 },
  },

  // =========================================================================
  // CẤP C..SSS (18 Nhánh Cũ)
  // =========================================================================
  {
    id: 'phe_sai',
    name: 'Phế Sài Nghịch Tập',
    icon: '⚡',
    color: '#f59e0b',
    rank: 'C',
    rollWeight: 18,
    shortTag: 'Bị từ hôn, thề 3 năm rửa nhục',
    bonusSummary: '+150 LT, +3 LUK, +1 Rương Báu C',
    lore: 'Từng là thiên tài sa sút bị vị hôn thê từ hôn giữa đại điện, mang trong mình ý chí nghịch thiên cải mệnh.',
    starterItemId: 'chest_C',
    starterGoldBonus: 150,
    permStatBonus: { luk: 3, atk: 2 },
  },
  {
    id: 'ma_ton_hau_due',
    name: 'Hậu Duệ Ma Tôn',
    icon: '😈',
    color: '#ef4444',
    rank: 'A',
    rollWeight: 10,
    shortTag: 'Huyết mạch Ma Giới lưu lạc nhân gian',
    bonusSummary: '+100 LT, +4 ATK/+3 VIT, +1 Tinh Huyết Ma Tộc',
    lore: 'Mang nửa dòng máu Thái Cổ Ma Tôn bị phong ấn, mỗi giọt ma huyết thức tỉnh đều bùng phát chiến lực đáng sợ.',
    starterItemId: 'mat_ma_huyet',
    starterGoldBonus: 100,
    permStatBonus: { atk: 4, vit: 3 },
    pctBonus: { atkPct: 5, critPct: 3 },
  },
  {
    id: 'doa_tien',
    name: 'Đọa Tiên Tái Thế',
    icon: '👼',
    color: '#fde047',
    rank: 'A',
    rollWeight: 10,
    shortTag: 'Tiên nhân bị giáng trần mất hết pháp lực',
    bonusSummary: '+120 LT, +4 SPI/+3 INT, +1 Tụ Khí Đan',
    lore: 'Từng tọa trấn Cửu Trọng Thiên nhưng bị tiểu nhân hãm hại chuyển sinh, ký ức tiên pháp vẫn còn vương vấn.',
    starterItemId: 'pill_tu_khi',
    starterGoldBonus: 120,
    permStatBonus: { spi: 4, int: 3 },
    pctBonus: { mpPct: 8, expPct: 5 },
  },
  {
    id: 'duoc_dong',
    name: 'Dược Đồng Cổ Cốc',
    icon: '🧪',
    color: '#10b981',
    rank: 'C',
    rollWeight: 15,
    shortTag: 'Truyền nhân Dược Vương Cốc gặp biến cố',
    bonusSummary: '+110 LT, +3 SPI/+3 VIT, Dược Thủy MP Trung & Thảo Dược',
    lore: 'Nắm giữ tàn phương cổ dược của Dược Vương Cốc, thạo đường điều chế đan dược sinh tồn.',
    starterItemId: 'pot_mp_medium',
    starterGoldBonus: 110,
    extraStarterItems: [{ id: 'mat_thao_duoc', count: 3 }, { id: 'mat_nuoc_suoi', count: 3 }],
    permStatBonus: { spi: 3, vit: 3 },
  },
  {
    id: 'mat_the_sinh_ton',
    name: 'Kẻ Sống Sót Mạt Thế',
    icon: '☣️',
    color: '#94a3b8',
    rank: 'C',
    rollWeight: 16,
    shortTag: 'Thoát chết từ khu phế tích nhiễm xạ',
    bonusSummary: '+140 LT, +3 DEF/+3 VIT, Lương Khô & Thuốc Giải Độc',
    lore: 'Sống sót qua đại thảm họa phóng xạ, quen với đói khát và độc tố khắc nghiệt nhất.',
    starterItemId: 'food_ration',
    starterGoldBonus: 140,
    extraStarterItems: [{ id: 'pot_detox', count: 2 }],
    permStatBonus: { def: 3, vit: 3 },
  },
  {
    id: 'lang_khach',
    name: 'Cô Độc Kiếm Khách',
    icon: '🗡️',
    color: '#38bdf8',
    rank: 'B',
    rollWeight: 13,
    shortTag: 'Lang bạt kỳ hồ tìm thanh kiếm truyền thuyết',
    bonusSummary: '+120 LT, +4 ATK/+3 AGI, +2 Đá Ngộ Đạo',
    lore: 'Một người một kiếm đi khắp thiên hạ, lấy chiến đấu khắc nghiệt làm đá mài cho kiếm tâm.',
    starterItemId: 'mat_ngo_dao',
    starterGoldBonus: 120,
    extraStarterItems: [{ id: 'mat_ngo_dao', count: 1 }],
    permStatBonus: { atk: 4, agi: 3 },
  },
  {
    id: 'thuong_nhan',
    name: 'Thiếu Gia Thương Hội',
    icon: '💰',
    color: '#facc15',
    rank: 'B',
    rollWeight: 13,
    shortTag: 'Gia tộc phá sản, mang theo tấm bản đồ bí mật',
    bonusSummary: '+320 LT, +5 CHA/+3 LUK, Tàng Bảo Đồ Hoang Dã',
    lore: 'Con trai độc nhất của đệ nhất Thương Hội bị diệt môn, giữ đầu óc giao thương và tấm bản đồ kho báu.',
    starterItemId: 'map_treasure_wild',
    starterGoldBonus: 320,
    permStatBonus: { cha: 5, luk: 3 },
    pctBonus: { goldPct: 10 },
  },
  {
    id: 'tho_san',
    name: 'Thợ Săn Quái Vật',
    icon: '🏹',
    color: '#a3e635',
    rank: 'C',
    rollWeight: 15,
    shortTag: 'Lớn lên nơi biên ải, thông thạo bắt linh thú',
    bonusSummary: '+120 LT, +3 AGI/+3 LUK, Ngự Thú Hoàn Lam',
    lore: 'Quen săn bắn yêu thú biên ải từ nhỏ, thông hiểu tập tính linh thú và bẫy rập dã ngoại.',
    starterItemId: 'orb_rare',
    starterGoldBonus: 120,
    extraStarterItems: [{ id: 'orb_rare', count: 2 }],
    permStatBonus: { agi: 3, luk: 3 },
  },
  {
    id: 'hoang_tu_luu_vong',
    name: 'Hoàng Tử Lưu Vong',
    icon: '👑',
    color: '#fbbf24',
    rank: 'B',
    rollWeight: 11,
    shortTag: 'Vương triều sụp đổ, mang theo ấn ký hoàng thất phục quốc',
    bonusSummary: '+280 LT, +4 CHA/+3 ATK/+3 DEF, Rương Báu B',
    lore: 'Vị hoàng tử cuối cùng của Cổ Triều bị phản tặc soán ngôi, nung nấu ý chí xây dựng thành trì mới.',
    starterItemId: 'chest_B',
    starterGoldBonus: 280,
    permStatBonus: { cha: 4, atk: 3, def: 3 },
    pctBonus: { goldPct: 8 },
  },
  {
    id: 'kiem_thanh_chuyen_the',
    name: 'Kiếm Thánh Chuyển Thế',
    icon: '⚔️',
    color: '#60a5fa',
    rank: 'S',
    rollWeight: 5,
    shortTag: 'Nhất kiếm khai thiên môn — Kiếm Thánh trọng sinh',
    bonusSummary: '+220 LT, +7 ATK/+5 AGI, +8% ATK, +5% Bạo, Rương A',
    lore: 'Đệ nhất Kiếm Thánh thời Thái Cổ tự trảm luân hồi trùng tu, kiếm ý bẩm sinh sắc bén vô song.',
    starterItemId: 'chest_A',
    starterGoldBonus: 220,
    extraStarterItems: [{ id: 'mat_ngo_dao', count: 3 }],
    permStatBonus: { atk: 7, agi: 5, int: 3 },
    pctBonus: { atkPct: 8, critPct: 5 },
  },
  {
    id: 'than_y_truyen_nhan',
    name: 'Thần Y Truyền Nhân',
    icon: '🪷',
    color: '#34d399',
    rank: 'A',
    rollWeight: 9,
    shortTag: 'Cải tử hoàn sinh, tinh thông bách thảo đan đạo',
    bonusSummary: '+180 LT, +6 SPI/+5 VIT, +12% HP/MP, 2 Kim Đan & Đại Hoàn Đan',
    lore: 'Đệ tử chân truyền của Y Thánh, mang y đức cứu thế nhưng cũng biết dùng độc hạ gục cường địch.',
    starterItemId: 'pill_kim_dan',
    starterGoldBonus: 180,
    extraStarterItems: [{ id: 'pot_dai_hoan', count: 2 }, { id: 'pill_bach_doc', count: 1 }],
    permStatBonus: { spi: 6, vit: 5, int: 4 },
    pctBonus: { hpPct: 12, mpPct: 12 },
  },
  {
    id: 'ac_ma_khiet_uoc',
    name: 'Ác Ma Khế Ước Giả',
    icon: '🕯️',
    color: '#c084fc',
    rank: 'S',
    rollWeight: 5,
    shortTag: 'Đổi tuổi thọ ký khế ước với Cổ Ma Thâm Uyên',
    bonusSummary: '+250 LT, +6 INT/+6 ATK, +10% Công, +6% Bạo, Tinh Huyết Ma Tộc',
    lore: 'Ký huyết khế cùng Ma Thần Cửu U để đổi lấy sức mạnh bùng nổ ngay từ điểm khởi đầu.',
    starterItemId: 'chest_A',
    starterGoldBonus: 250,
    extraStarterItems: [{ id: 'mat_ma_huyet', count: 3 }, { id: 'art_blood_jade', count: 1 }],
    permStatBonus: { atk: 6, int: 6, luk: 4 },
    pctBonus: { atkPct: 10, critPct: 6 },
  },
  {
    id: 'linh_thu_dong_hanh',
    name: 'Ngự Thú Thần Đồng',
    icon: '🦊',
    color: '#fb923c',
    rank: 'B',
    rollWeight: 11,
    shortTag: 'Được Bạch Hổ & Cửu Vĩ Hồ nuôi lớn giữa rừng thiêng',
    bonusSummary: '+160 LT, +5 SPI/+5 CHA, +2 Ngự Thú Hoàn Sử Thi (Tím)',
    lore: 'Sinh ra giữa Yêu Lâm và được Thánh Thú nuôi nấng, thấu hiểu ngôn ngữ vạn thú.',
    starterItemId: 'orb_epic',
    starterGoldBonus: 160,
    extraStarterItems: [{ id: 'orb_epic', count: 1 }, { id: 'orb_rare', count: 2 }],
    permStatBonus: { spi: 5, cha: 5, agi: 3 },
  },
  {
    id: 'gia_chu_bi_an',
    name: 'Gia Chủ Ẩn Thế Cổ Tộc',
    icon: '🏯',
    color: '#a78bfa',
    rank: 'S',
    rollWeight: 5,
    shortTag: 'Người kế thừa gia tộc ẩn thế ngàn năm tái xuất',
    bonusSummary: '+600 LT, +5 toàn bộ 8 chỉ số, +10% Vàng, Con Rối Thế Thân',
    lore: 'Gia tộc ẩn cư sau kết giới cổ đại nghìn năm nay mở cửa, tài phú và nội tình sâu không thấy đáy.',
    starterItemId: 'art_revive_doll',
    starterGoldBonus: 600,
    extraStarterItems: [{ id: 'chest_B', count: 2 }],
    permStatBonus: { atk: 5, def: 5, int: 5, agi: 5, vit: 5, luk: 5, spi: 5, cha: 5 },
    pctBonus: { goldPct: 10, hpPct: 8 },
  },
  {
    id: 'thien_co_cac_chu',
    name: 'Thiếu Chủ Thiên Cơ Các',
    icon: '🔮',
    color: '#22d3ee',
    rank: 'A',
    rollWeight: 8,
    shortTag: 'Tinh thông thiên cơ, bói toán khí vận & bảo tàng',
    bonusSummary: '+300 LT, +8 LUK/+6 INT, +12% EXP, Vé Gacha & Tàng Bảo Đồ',
    lore: 'Thế lực tình báo lớn nhất Vạn Giới, trong tay nắm giữ tọa độ bí cảnh và thiên cơ vận mệnh.',
    starterItemId: 'ticket_gacha',
    starterGoldBonus: 300,
    extraStarterItems: [{ id: 'ticket_gacha', count: 2 }, { id: 'map_treasure_wild', count: 1 }],
    permStatBonus: { luk: 8, int: 6, spi: 4 },
    pctBonus: { expPct: 12, critPct: 5 },
  },
  {
    id: 'vo_cuc_chien_than',
    name: 'Vô Cực Chiến Thần Tái Sinh',
    icon: '🛡️',
    color: '#f97316',
    rank: 'S',
    rollWeight: 3,
    shortTag: 'Bách chiến bất bại — Chiến Thần Cổ Chiến Trường',
    bonusSummary: '+350 LT, +8 ATK/+8 DEF/+8 VIT, +18% HP & +12% Công, Rương S',
    lore: 'Linh hồn vị Chiến Thần đánh nát tinh cầu trong đại chiến Thượng Cổ, vừa thức tỉnh đã mang sát khí ngập trời.',
    starterItemId: 'chest_S',
    starterGoldBonus: 350,
    extraStarterItems: [{ id: 'art_lotus_ward', count: 1 }],
    permStatBonus: { atk: 8, def: 8, vit: 8, agi: 5 },
    pctBonus: { hpPct: 18, atkPct: 12 },
  },
  {
    id: 'chu_thien_du_hanh',
    name: 'Lữ Khách Chư Thiên Vạn Giới',
    icon: '🌠',
    color: '#38bdf8',
    rank: 'S',
    rollWeight: 3,
    shortTag: 'Kẻ du hành xuyên 99 thế giới, mang theo dị bảo đa vũ trụ',
    bonusSummary: '+450 LT, +7 toàn bộ 8 chỉ số, +15% EXP/Vàng, Phá Cảnh Thần Đan',
    lore: 'Trải qua 99 thế giới mạt thế, khoa kỹ và tu tiên, mỗi bước chân là một lần vượt giới hạn nhân loại.',
    starterItemId: 'pill_pha_canh',
    starterGoldBonus: 450,
    extraStarterItems: [{ id: 'chest_S', count: 1 }, { id: 'ticket_gacha', count: 2 }],
    permStatBonus: { atk: 7, def: 7, int: 7, agi: 7, vit: 7, luk: 7, spi: 7, cha: 7 },
    pctBonus: { expPct: 15, goldPct: 15, hpPct: 12, mpPct: 12 },
  },
  {
    id: 'thien_dao_chi_tu',
    name: '👑 Thiên Đạo Chi Tử · Hồng Mông Chí Tôn',
    icon: '☀️',
    color: '#facc15',
    rank: 'SSS',
    rollWeight: 1,
    isSupreme: true,
    shortTag: '👑 SIÊU XUẤT THÂN SSS: Con ruột Thiên Đạo, khí vận nghịch thiên tuyệt đối!',
    bonusSummary:
      '👑 +2500 LT, +22 TOÀN BỘ 8 chỉ số, +35% HP/MP/EXP/Vàng, +30% Công, +15% Bạo, Rương SSS + Phượng Hoàng Vũ + 2 Phá Cảnh Đan!',
    lore: 'Được Thiên Đạo Vũ Trụ đích thân dựng thai tạo cốt từ thuở Hồng Mông. Vừa giáng thế đã mang bảo vật hồi sinh Phượng Hoàng Vũ và khí vận vô địch thiên hạ.',
    starterItemId: 'chest_SSS',
    starterGoldBonus: 2500,
    extraStarterItems: [
      { id: 'art_phoenix_feather', count: 1 },
      { id: 'pill_pha_canh', count: 2 },
    ],
    permStatBonus: { atk: 22, def: 22, int: 22, agi: 22, vit: 22, luk: 22, spi: 22, cha: 22 },
    pctBonus: { hpPct: 35, mpPct: 35, atkPct: 30, expPct: 35, goldPct: 35, critPct: 15 },
  },
];

export const CHARACTER_ORIGINS: OriginDef[] = [
  ...BASE_CHARACTER_ORIGINS,
  ...EXPANDED_ORIGINS,
].sort((a, b) => RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank));

export const ORIGIN_TIER_WEIGHTS: Record<RankTier, number> = {
  F: 38.0,
  D: 27.0,
  C: 17.0,
  B: 10.0,
  A: 5.5,
  S: 2.2,
  SSS: 0.3,
};

export function rollRandomOrigin(): OriginDef {
  const byTier: Partial<Record<RankTier, OriginDef[]>> = {};
  for (const org of CHARACTER_ORIGINS) {
    (byTier[org.rank] ??= []).push(org);
  }
  const activeTiers = RANK_ORDER.filter((rk) => (byTier[rk]?.length ?? 0) > 0);
  const totalWeight = activeTiers.reduce((sum, rk) => sum + ORIGIN_TIER_WEIGHTS[rk], 0);
  let r = Math.random() * totalWeight;
  let pickedTier: RankTier = activeTiers[0];
  for (const rk of activeTiers) {
    r -= ORIGIN_TIER_WEIGHTS[rk];
    if (r <= 0) {
      pickedTier = rk;
      break;
    }
  }
  const list = byTier[pickedTier] ?? CHARACTER_ORIGINS;
  return list[Math.floor(Math.random() * list.length)];
}

export const ORIGIN_MAP: Record<CharacterOriginId, OriginDef> = Object.fromEntries(
  CHARACTER_ORIGINS.map((o) => [o.id, o])
) as Record<CharacterOriginId, OriginDef>;

const NEMESIS_POOL = [
  'Nạp Lan Vô Tình',
  'Huyết Sát Ma Quân',
  'Lôi Phạt Thiên Tướng',
  'Độc Cô Bại Thiên',
  'Lâm Thiên Kiêu',
  'Cơ Vô Mệnh',
];

const RELIC_POOL = [
  'Thiên Đạo Ngọc Tỉ',
  'Thái Cổ Dược Đỉnh',
  'Huyết Long Ma Châu',
  'Cửu Tiêu Tiên Ấn',
  'Vạn Giới Tinh Bàn',
];

export function generatePersonalStoryline(params: {
  name: string;
  originId: CharacterOriginId;
  systemId: SystemId;
  bio?: CharacterBio;
}): CharacterStoryline {
  const origin = ORIGIN_MAP[params.originId] ?? CHARACTER_ORIGINS[0];
  const hash = [...params.name].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const nemesisName = NEMESIS_POOL[hash % NEMESIS_POOL.length];
  const relicName = RELIC_POOL[(hash * 3) % RELIC_POOL.length];

  const prologueByOrigin: Partial<Record<CharacterOriginId, string>> = {
    an_may_dau_duong: `Từ xó chợ đói khát, ${params.name} bị tay sai của ${nemesisName} đánh đuổi khỏi thành. Chút ánh sáng Hệ Thống lóe lên cạnh bát cơm mẻ giúp ngươi giữ mạng để tìm manh mối ${relicName}.`,
    no_le_bo_tron: `Sau nhiều năm bị ${nemesisName} xiềng xích trong hầm mỏ tối tăm, ${params.name} bẻ khóa trốn ra nhân gian và thề đoạt lại tự do cùng ${relicName}.`,
    con_no_chay_tron: `Mắc bẫy lừa của ${nemesisName} khiến gia sản tan nát, ${params.name} trắng tay bỏ trốn khỏi chủ nợ để tìm đường lật kèo nhờ ${relicName}.`,
    phe_nhan_kinh_mach: `Bị ${nemesisName} đánh đứt kinh mạch vứt ra bãi hoang, ${params.name} sống sót kỳ diệu và quyết tâm nối lại tu vi để đòi lại ${relicName}.`,
    ke_xui_xeo: `Vận đen đeo bám từ bé và tai họa từ ${nemesisName} khiến ${params.name} mất sạch mọi thứ, chỉ còn chút hy vọng mong manh vào ${relicName}.`,
    tieu_nhi_quan_tro: `Khi quán trọ bị người của ${nemesisName} đập phá, ${params.name} nhặt được mảnh mật thư dẫn tới ${relicName} và rời quê lập nghiệp.`,
    tieu_phu_don_cui: `Một lần vào rừng đốn củi, ${params.name} chứng kiến thủ hạ của ${nemesisName} cướp đi ${relicName} nên quyết định bước vào Vạn Giới.`,
    phu_khuon_vac: `Lúc bốc vác kiện hàng bí mật của ${nemesisName} tại bến cảng, ${params.name} bị cuốn vào vòng xoáy tranh đoạt ${relicName}.`,
    phe_sai: `${params.name} từng bị gia tộc ruồng bỏ và ${nemesisName} sỉ nhục trước toàn thành. Khi thức tỉnh Hệ Thống, ngươi thề sẽ đoạt lại ${relicName}!`,
    ma_ton_hau_due: `Dòng máu Ma Giới trong ${params.name} bị ${nemesisName} phong ấn suốt mười năm. Nay đường tới Huyết Ma Thâm Uyên mở ra, ngươi phải tìm lại ${relicName}.`,
    doa_tien: `${params.name} bị ${nemesisName} hãm hại rơi khỏi Cửu Trọng Thiên Giới. Để đòi lại tiên vị và ${relicName}, ngươi phải sống sót qua nhân gian hiểm ác.`,
    duoc_dong: `Sư môn bị ${nemesisName} phóng hỏa cướp mất ${relicName}. ${params.name} mang theo tàn phương Dược Đỉnh bước vào Vạn Giới tìm đường phục hưng.`,
    mat_the_sinh_ton: `Sau đại thảm họa do ${nemesisName} gây ra, ${params.name} là người hiếm hoi thoát khỏi phế thổ cùng manh mối về ${relicName}.`,
    lang_khach: `Thanh kiếm gãy trên lưng ${params.name} vang vọng mỗi khi nhắc tới ${nemesisName} và bảo vật ${relicName}.`,
    thuong_nhan: `Thương đoàn của ${params.name} bị ${nemesisName} phục kích trên đường mòn biên giới. Ngươi bắt đầu lại từ hai bàn tay trắng.`,
    tho_san: `${params.name} lần theo dấu vết con ác thú của ${nemesisName} đi xuyên 7 giới vực để thu hồi ${relicName}.`,
    hoang_tu_luu_vong: `Cố quốc bị ${nemesisName} thiêu rụi. ${params.name} ôm theo ấn tín hoàng thất thề ngày trùng hưng giang sơn và đoạt lại ${relicName}.`,
    kiem_thanh_chuyen_the: `Kiếp trước ngã xuống dưới tay ${nemesisName}, nay ${params.name} trọng sinh tay cầm tàn kiếm bước lại đỉnh phong kiếm đạo.`,
    than_y_truyen_nhan: `Y Các bị ${nemesisName} đồ sát để cướp cổ phương trường sinh. ${params.name} mang theo tàn quyển ${relicName} đi khắp chư thiên cứu người diệt ác.`,
    ac_ma_khiet_uoc: `Trong cơn tuyệt vọng trước ${nemesisName}, ${params.name} ký huyết khế cùng Cổ Ma Thâm Uyên để có sức mạnh đoạt lại ${relicName}.`,
    linh_thu_dong_hanh: `Khu rừng nơi ${params.name} cùng các Thánh Thú trưởng thành bị ${nemesisName} tàn phá. Ngươi bước ra thế giới đòi lại công đạo.`,
    gia_chu_bi_an: `Sau ngàn năm ẩn thế, gia tộc phát hiện dấu vết âm mưu của ${nemesisName} nhắm vào ${relicName}. ${params.name} đích thân xuất sơn.`,
    thien_co_cac_chu: `Thiên Cơ Bàn tiên tri tai kiếp từ ${nemesisName}. ${params.name} rời Thiên Cơ Các để tự tay nghịch chuyển kiếp số.`,
    vo_cuc_chien_than: `Chiến Thần ${params.name} tỉnh giấc sau vạn năm ngủ say ở Cổ Chiến Trường, tìm kiếm đối thủ truyền kiếp ${nemesisName} và ${relicName}.`,
    chu_thien_du_hanh: `Vượt qua 99 thế giới, ${params.name} dừng chân tại Vạn Giới Hệ Thống để truy tìm mảnh ghép cuối cùng của ${relicName} bị ${nemesisName} đánh cắp.`,
    thien_dao_chi_tu: `Mang trên mình ý chí tối cao của Thiên Đạo Vũ Trụ, ${params.name} giáng thế thanh trừng đại kiếp ${nemesisName} và thống nhất ${relicName}!`,
  };

  const chapters: StoryChapter[] = [
    {
      index: 0,
      title: 'Chương I: Ánh Lửa Nơi Tiền Đồn',
      summary: 'Tìm và đặt chân vào 1 Thị Trấn hoặc Tiền Đồn ngoài Đại Thành.',
      lore: `Rời khỏi vùng an toàn đầu tiên, ${params.name} nhìn thấy những biển chỉ đường mòn dẫn vào sương mù. Cần tới một thị trấn gần nhất để tiếp tế nước uống và nghe ngóng tin tức về ${nemesisName}.`,
      objectiveType: 'visit_settlement',
      objectiveTarget: 1,
      objectiveLabel: 'Khám phá thành trì / thị trấn mới',
      progress: 0,
      completed: false,
      choices: [
        {
          id: 'ch1_map',
          label: 'Mua Chuộc Lính Gác Cổng',
          desc: 'Dùng khôn ngoan đổi lấy thông tin địa hình đường mòn.',
          rewardSummary: '+180 LT & +1 Bản Đồ Đại Lục',
          rewardGold: 180,
          rewardMapZone: 'open_world',
          titleGrant: 'Kẻ Dò Đường',
        },
        {
          id: 'ch1_train',
          label: 'Thức Trắng Canh Gác Đêm',
          desc: 'Tự rèn thể phách bên đống lửa trại giữa gió sương.',
          rewardSummary: '+3 VIT, +2 AGI vĩnh viễn',
          rewardPermStat: { vit: 3, agi: 2 },
          titleGrant: 'Người Gác Đêm',
        },
      ],
    },
    {
      index: 1,
      title: 'Chương II: Lửa Luyện Đan Đỉnh',
      summary: 'Điều chế 3 bình Dược Phẩm hoặc Đan Dược bằng nghề Dược Sư.',
      lore: `Ma lực ở Vạn Giới khô kiệt cực nhanh. ${params.name} hiểu rằng không tự tay nấu Dược Thủy & luyện Đan Dược thì không thể bước sâu vào vùng nguy hiểm.`,
      objectiveType: 'brew_alchemy',
      objectiveTarget: 3,
      objectiveLabel: 'Điều chế Dược / Đan ([K] → Dược & Đan)',
      progress: 0,
      completed: false,
      choices: [
        {
          id: 'ch2_scholar',
          label: 'Nghiên Cứu Cổ Phương Dược Đỉnh',
          desc: 'Ghi chép tỷ lệ lửa và linh tuyền để tăng ngộ tính.',
          rewardSummary: '+3 INT, +3 SPI & +1 Tụ Khí Đan',
          rewardPermStat: { int: 3, spi: 3 },
          rewardItemId: 'pill_tu_khi',
          titleGrant: 'Dược Sư Tập Sự',
        },
        {
          id: 'ch2_merchant',
          label: 'Đem Dược Phẩm Bán Kiếm Vốn',
          desc: 'Chuyển hóa dược thủy thành nguồn vốn thám hiểm.',
          rewardSummary: '+320 LT & +1 Thuốc Giải Độc',
          rewardGold: 320,
          rewardItemId: 'pot_detox',
          titleGrant: 'Thương Nhân Dược Liệu',
        },
      ],
    },
    {
      index: 2,
      title: 'Chương III: Dẫn Lối Vạn Giới Đồ',
      summary: 'Mua & tích hợp 1 Bản Đồ Vùng vào Hệ Thống ([M] → Bản Đồ).',
      lore: `Sương mù dày đặc che khuất mọi đường mòn. Thương Hội rao bán các mảnh địa đồ cổ ghi lại vị trí các thành trì xa xôi và manh mối của ${relicName}.`,
      objectiveType: 'buy_map',
      objectiveTarget: 1,
      objectiveLabel: 'Mua & tích hợp 1 Bản Đồ Vùng',
      progress: 0,
      completed: false,
      choices: [
        {
          id: 'ch3_treasure',
          label: 'Giải Mã Tọa Độ Kho Báu',
          desc: 'Đọc ký hiệu cổ sau tấm bản đồ vừa mua.',
          rewardSummary: '+1 Tàng Bảo Đồ Hoang Dã & +3 LUK',
          rewardPermStat: { luk: 3 },
          rewardItemId: 'map_treasure_wild',
          titleGrant: 'Thợ Săn Di Tích',
        },
        {
          id: 'ch3_diplomat',
          label: 'Gửi Tin Cho Đồng Minh Thành Trì',
          desc: 'Mở rộng danh tiếng tại các thành trì lân cận.',
          rewardSummary: '+4 CHA & +260 LT',
          rewardPermStat: { cha: 4 },
          rewardGold: 260,
          titleGrant: 'Sứ Giả Biên Ải',
        },
      ],
    },
    {
      index: 3,
      title: 'Chương IV: Huyết Chiến Hoang Dã',
      summary: 'Hạ 12 quái thú ngoài đường mòn sinh tồn.',
      lore: `Tay sai của ${nemesisName} bắt đầu xuất hiện dọc theo các vùng đầm lầy và phế tích. ${params.name} phải vừa giữ no/khát, vừa mài giũa sát chiêu.`,
      objectiveType: 'slay_monsters',
      objectiveTarget: 12,
      objectiveLabel: 'Hạ quái vật ngoài thế giới mở',
      progress: 0,
      completed: false,
      choices: [
        {
          id: 'ch4_blade',
          label: 'Rút Huyết Luyện Khí',
          desc: 'Tôi luyện sát khí sau 12 trận sinh tử.',
          rewardSummary: '+4 ATK, +3 DEF & +1 Rương B',
          rewardPermStat: { atk: 4, def: 3 },
          rewardItemId: 'chest_B',
          titleGrant: 'Chiến Binh Hoang Dã',
        },
        {
          id: 'ch4_alchemist',
          label: 'Thu Thập Yêu Đan Luyện Đan',
          desc: 'Dùng tinh hoa yêu thú bổ sung nội lực.',
          rewardSummary: '+1 Bách Độc Bất Xâm Đan & +200 LT',
          rewardGold: 200,
          rewardItemId: 'pill_bach_doc',
          titleGrant: 'Kẻ Sống Sót Kiên Cường',
        },
      ],
    },
    {
      index: 4,
      title: 'Chương V: Quyết Chiến Giới Vực',
      summary: 'Đặt chân vào Ma Giới hoặc Thiên Giới và hạ 1 Thủ Lĩnh / Boss!',
      lore: `Tin tức cuối cùng xác nhận ${nemesisName} đang ẩn náu ở Huyết Ma Thâm Uyên hoặc Cửu Trọng Thiên Giới cùng ${relicName}. Hãy chuẩn bị đầy đủ đan dược và bản đồ trước khi vượt cổng!`,
      objectiveType: 'slay_boss',
      objectiveTarget: 1,
      objectiveLabel: 'Hạ 1 Thủ Lĩnh / Boss',
      progress: 0,
      completed: false,
      choices: [
        {
          id: 'ch5_ma_ton',
          label: 'Hấp Thụ Ma Hồn & Đoạt Bảo Vật',
          desc: `Trở thành bá chủ bóng đêm, giẫm dưới chân ${nemesisName}.`,
          rewardSummary: '+6 ATK, +5 INT, +1 Rương S & Danh hiệu Ma Chủ',
          rewardPermStat: { atk: 6, int: 5 },
          rewardItemId: 'chest_S',
          titleGrant: 'Vạn Giới Ma Chủ',
        },
        {
          id: 'ch5_thien_de',
          label: 'Thanh Tẩy Vạn Giới & Khôi Phục Thần Vị',
          desc: `Giữ vững đạo tâm, phong ấn ${nemesisName} bằng chính khí.`,
          rewardSummary: '+6 VIT, +5 SPI, +1 Rương S & Danh hiệu Thiên Tôn',
          rewardPermStat: { vit: 6, spi: 5 },
          rewardItemId: 'chest_S',
          titleGrant: 'Cửu Thiên Đế Tôn',
        },
        {
          id: 'ch5_duoc_than',
          label: 'Hoàn Thiện Thần Đan Vô Cực',
          desc: 'Đem di sản cổ chiến trường chế thành linh đan cứu thế.',
          rewardSummary: '+1 Phá Cảnh Thần Đan, +5 LUK & +500 LT',
          rewardGold: 500,
          rewardPermStat: { luk: 5 },
          rewardItemId: 'pill_pha_canh',
          titleGrant: 'Vạn Cổ Dược Thần',
        },
      ],
    },
  ];

  const bioObj = params.bio;
  const bgDef = bioObj ? BACKGROUND_MAP[bioObj.backgroundId] : undefined;
  const bioPrefix = bioObj
    ? `[${bioObj.gender === 'female' ? 'Nữ' : 'Nam'}, ${bioObj.age} tuổi (${bioObj.ageStageLabel}) · Xuất thân: ${bioObj.backgroundTitle} tại ${bioObj.birthplace}] ${bgDef?.storyHook ?? bioObj.traitNote} `
    : '';

  return {
    originId: origin.id,
    originName: origin.name,
    title: origin.name,
    nemesisName,
    relicName,
    prologue: `${bioPrefix}${
      prologueByOrigin[origin.id] ??
      `${params.name} mang thân phận ${origin.name}: ${origin.lore} Trước âm mưu của ${nemesisName}, ngươi quyết tâm đoạt lại ${relicName}!`
    }`,
    currentChapter: 0,
    chapters,
    journal: [
      bioObj
        ? `[Khởi Đầu] ${params.name} (${bioObj.gender === 'female' ? 'Nữ' : 'Nam'}, ${bioObj.age} tuổi · ${bioObj.backgroundTitle} tại ${bioObj.birthplace}) bước vào Vạn Giới.`
        : `[Khởi Đầu] ${params.name} (${origin.name}) bước vào Vạn Giới.`,
    ],
  };
}

export function advanceStoryProgress(
  story: CharacterStoryline,
  type: StoryChapter['objectiveType'],
  amount = 1,
  realm?: RealmId
): { next: CharacterStoryline; chapterJustCompletedTitle?: string } {
  const idx = story.currentChapter;
  const ch = story.chapters[idx];
  if (!ch || ch.completed || ch.objectiveType !== type) {
    return { next: story };
  }
  if (ch.objectiveRealm && realm && ch.objectiveRealm !== realm) {
    return { next: story };
  }

  const nextProg = Math.min(ch.objectiveTarget, ch.progress + amount);
  const completed = nextProg >= ch.objectiveTarget;
  const chapters = story.chapters.map((c, i) =>
    i === idx ? { ...c, progress: nextProg, completed } : c
  );

  return {
    chapterJustCompletedTitle: completed ? ch.title : undefined,
    next: {
      ...story,
      chapters,
      journal: completed
        ? [...story.journal, `✓ Hoàn thành ${ch.title}! Hãy mở [H] → Cốt Truyện để chọn nhánh phần thưởng.`]
        : story.journal,
    },
  };
}
