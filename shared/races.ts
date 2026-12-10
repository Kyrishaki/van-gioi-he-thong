import { RANK_ORDER, type RankTier } from './ranks';
import { EXPANDED_RACES } from './racesExpanded';
import type {
  CharacterState,
  RaceId,
  StatKey,
  SurvivalAilmentKind,
  ZoneId,
} from './types';

export interface RaceDef {
  id: RaceId;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  rank: RankTier;
  rollWeight: number;
  isSupreme?: boolean;
  title: string;
  homeZones: ZoneId[];
  signatureSkillId: string;
  statBonuses: Partial<Record<StatKey, number>>;
  pctBonuses: {
    hpPct?: number;
    mpPct?: number;
    atkPct?: number;
    defPct?: number;
    speedPct?: number;
    critPct?: number;
    dodgePct?: number;
    lifestealPct?: number;
    mpRegenFlat?: number;
  };
  survivalBonuses: {
    hungerDrainMult?: number;
    thirstDrainMult?: number;
    immuneAilments?: SurvivalAilmentKind[];
  };
  shortDesc: string;
  lore: string;
}

export interface PassItemDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  rank: RankTier;
  price: number;
  grantsZones: ZoneId[];
  desc: string;
  craftMaterials: Array<{ id: string; count: number }>;
}

export interface ZoneEntryGate {
  zoneId: ZoneId;
  nativeRaces: RaceId[];
  requiredPassIds: string[];
  allowedSkillIds: string[];
  gateTitle: string;
  gateReason: string;
}

export interface ZoneAccessResult {
  allowed: boolean;
  reason: string;
  matchedBy?: 'open' | 'admin' | 'native_race' | 'pass_item' | 'skill';
  gate?: ZoneEntryGate;
}

const BASE_RACES: Record<RaceId, RaceDef> = {
  // =========================================================================
  // CẤP F — PHẾ VẬT (Tỉ lệ rơi cao, bất lợi bẩm sinh)
  // =========================================================================
  mortal_cripple: {
    id: 'mortal_cripple',
    name: 'Phàm Nhân Khuyết Mạch',
    shortName: 'Khuyết Mạch',
    icon: '🩹',
    color: '#94a3b8',
    rank: 'F',
    rollWeight: 1,
    title: 'Kinh Mạch Tắc Nghẽn · Phế Vật',
    homeZones: ['hub', 'open_world'],
    signatureSkillId: 'pham_nhan_vung_gay',
    statBonuses: { spi: -3, atk: -2, agi: -2, vit: 1 },
    pctBonuses: { mpPct: -8 },
    survivalBonuses: { hungerDrainMult: 1.15, thirstDrainMult: 1.15 },
    shortDesc: '💀 PHẾ VẬT F: -3 SPI, -2 ATK/AGI, -8% MP, hao đói/khát +15%. Phải khổ luyện cực nhọc.',
    lore: 'Đan điền nứt vỡ từ thuở lọt lòng, kinh mạch nghẽn đặc khiến linh khí khó tụ lại trong thân.',
  },
  slime_kin: {
    id: 'slime_kin',
    name: 'Tạp Linh Nhầy Nhụa',
    shortName: 'Tạp Linh Nhầy',
    icon: '🫧',
    color: '#84cc16',
    rank: 'F',
    rollWeight: 1,
    title: 'Hạ Đẳng Nhuyễn Thể · Phế Vật',
    homeZones: ['hub', 'open_world'],
    signatureSkillId: 'nhot_nhay_ban',
    statBonuses: { atk: -3, def: -3, cha: -2, vit: 2 },
    pctBonuses: { speedPct: -10 },
    survivalBonuses: { thirstDrainMult: 1.1 },
    shortDesc: '💀 PHẾ VẬT F: -3 ATK/DEF, -2 CHA, -10% Tốc chạy, chỉ biết phun nhớt loãng tự vệ.',
    lore: 'Sinh vật tạp linh kết tinh từ bùn lầy hạ giới, thân thể mềm nhũn yếu ớt và chậm chạp.',
  },
  goblin_runt: {
    id: 'goblin_runt',
    name: 'Tiểu Yêu Còi Cọc',
    shortName: 'Tiểu Yêu Yếu',
    icon: '👺',
    color: '#a3a3a3',
    rank: 'F',
    rollWeight: 1,
    title: 'Thấp Bé Nhát Gan · Phế Vật',
    homeZones: ['hub', 'open_world'],
    signatureSkillId: 'nem_da_bo_chay',
    statBonuses: { vit: -3, def: -3, spi: -2, luk: 2 },
    pctBonuses: { hpPct: -10 },
    survivalBonuses: { hungerDrainMult: 1.12 },
    shortDesc: '💀 PHẾ VẬT F: -3 VIT/DEF, -2 SPI, -10% HP tối đa, thể trạng còi cọc dễ gục ngã.',
    lore: 'Tộc tiểu yêu bé nhỏ bị cả bầy ruồng bỏ, chỉ giỏi nhặt sỏi ném trộm rồi chạy biến.',
  },
  broken_puppet: {
    id: 'broken_puppet',
    name: 'Khôi Lỗi Hư Hỏng',
    shortName: 'Khôi Lỗi Cũ',
    icon: '🪵',
    color: '#a16207',
    rank: 'F',
    rollWeight: 1,
    title: 'Gỗ Mục Rỉ Sét · Phế Vật',
    homeZones: ['hub', 'open_world'],
    signatureSkillId: 'khop_go_keo_ket',
    statBonuses: { agi: -4, cha: -3, luk: -2, def: 2 },
    pctBonuses: { speedPct: -12 },
    survivalBonuses: { thirstDrainMult: 0.95 },
    shortDesc: '💀 PHẾ VẬT F: -4 AGI, -3 CHA, -2 LUK, -12% Tốc chạy do khớp gỗ mục kêu kẽo kẹt.',
    lore: 'Con rối gỗ cũ kỹ bị vứt bỏ sau trận chiến ngàn năm trước, linh hạch bên trong đã gần cạn.',
  },
  cursed_husk: {
    id: 'cursed_husk',
    name: 'Xác Khô Khí Hư',
    shortName: 'Xác Khô',
    icon: '🦴',
    color: '#71717a',
    rank: 'F',
    rollWeight: 1,
    title: 'Thân Xác Khô Kiệt · Phế Vật',
    homeZones: ['hub', 'open_world'],
    signatureSkillId: 'hoi_tho_yeu_ot',
    statBonuses: { vit: -3, atk: -3, int: -2 },
    pctBonuses: { hpPct: -10, mpPct: -10 },
    survivalBonuses: { thirstDrainMult: 1.2 },
    shortDesc: '💀 PHẾ VẬT F: -3 VIT/ATK, -2 INT, -10% HP/MP & khát nước nhanh hơn 20%.',
    lore: 'Kẻ suýt hóa thành bộ xương khô trong cổ mộ, giữ được chút thần trí nhưng thể xác rệu rã.',
  },

  // =========================================================================
  // CẤP D — HẠ ĐẲNG
  // =========================================================================
  wild_stray: {
    id: 'wild_stray',
    name: 'Dã Nhân Du Mục',
    shortName: 'Dã Nhân',
    icon: '🏕️',
    color: '#22c55e',
    rank: 'D',
    rollWeight: 1,
    title: 'Kẻ Sống Nơi Rừng Hoang',
    homeZones: ['hub', 'open_world', 'forest'],
    signatureSkillId: 'nem_da_bo_chay',
    statBonuses: { vit: 2, atk: 1, int: -1, cha: -1 },
    pctBonuses: { hpPct: 2 },
    survivalBonuses: { hungerDrainMult: 0.95 },
    shortDesc: 'Cấp D: +2 VIT, +1 ATK (nhưng -1 INT/CHA), thông thạo lối mòn rừng rậm.',
    lore: 'Lớn lên nơi biên thùy hoang dã, quen chịu gió sương nhưng ít tiếp xúc chữ nghĩa lễ nghi.',
  },
  cave_dweller: {
    id: 'cave_dweller',
    name: 'Địa Huyệt Tộc',
    shortName: 'Địa Huyệt',
    icon: '🪨',
    color: '#4ade80',
    rank: 'D',
    rollWeight: 1,
    title: 'Thợ Đào Hang Cổ',
    homeZones: ['hub', 'open_world'],
    signatureSkillId: 'hoi_tho_yeu_ot',
    statBonuses: { agi: 2, def: 1, cha: -1, spi: -1 },
    pctBonuses: { defPct: 3 },
    survivalBonuses: { thirstDrainMult: 0.95 },
    shortDesc: 'Cấp D: +2 AGI, +1 DEF, +3% DEF (nhưng -1 CHA/SPI), quen ẩn nấp trong hang tối.',
    lore: 'Bộ tộc sống sâu dưới các hang đá ẩm thấp, tránh ánh sáng mặt trời và ít giao tiếp bên ngoài.',
  },

  human: {
    id: 'human',
    name: 'Nhân Tộc Bách Biến',
    shortName: 'Nhân Tộc',
    icon: '🧑',
    color: '#4ade80',
    rank: 'C',
    rollWeight: 22,
    title: 'Thích Nghi Vạn Pháp',
    homeZones: ['hub', 'open_world', 'forest', 'sword_grave'],
    signatureSkillId: 'nhan_kiem_hop_nhat',
    statBonuses: { atk: 3, def: 3, int: 3, agi: 3, vit: 3, luk: 4, spi: 3, cha: 4 },
    pctBonuses: { hpPct: 5, mpRegenFlat: 1.2 },
    survivalBonuses: { hungerDrainMult: 0.9, thirstDrainMult: 0.9 },
    shortDesc: 'Cân bằng 8 chỉ số (+4 LUK/CHA), giảm 10% hao đói khát, mở sẵn Nhân Giới & Rừng.',
    lore: 'Tuy thể chất sơ sinh bình thường nhưng ngộ tính cực cao, dễ dung hợp kiếm đạo lẫn hệ thống.',
  },
  demon: {
    id: 'demon',
    name: 'Huyết Ma Tộc',
    shortName: 'Ma Tộc',
    icon: '😈',
    color: '#ef4444',
    rank: 'A',
    rollWeight: 10,
    title: 'Thôn Phệ Chiến Cuồng',
    homeZones: ['poison_swamp', 'demon_realm'],
    signatureSkillId: 'huyet_sat_cuong_no',
    statBonuses: { atk: 9, vit: 6, agi: 4 },
    pctBonuses: { lifestealPct: 6, critPct: 6, atkPct: 8 },
    survivalBonuses: { immuneAilments: ['miasma', 'poison'], thirstDrainMult: 1.05 },
    shortDesc: '+9 ATK, +6% Hút Máu & Bạo, miễn Ma Khí & Độc Tố, tự do vào Ma Giới.',
    lore: 'Hậu duệ Thái Cổ Ma Hoàng, lấy ma khí làm dưỡng chất, càng thương tích chiến ý càng cuồng bạo.',
  },
  celestial: {
    id: 'celestial',
    name: 'Thái Cổ Thiên Tộc',
    shortName: 'Thiên Tộc',
    icon: '🪽',
    color: '#fbbf24',
    rank: 'A',
    rollWeight: 9,
    title: 'Ngự Lôi Chấp Pháp',
    homeZones: ['thunder_plains', 'heaven_realm', 'sky_islands'],
    signatureSkillId: 'thien_phat_than_phap',
    statBonuses: { spi: 10, int: 7, cha: 5 },
    pctBonuses: { mpPct: 14, mpRegenFlat: 2.5, speedPct: 6 },
    survivalBonuses: { hungerDrainMult: 0.78, thirstDrainMult: 0.8 },
    shortDesc: '+10 SPI/+7 INT, +14% MP & hồi mana nhanh, miễn nhập cảnh Thiên Giới & Lôi Vực.',
    lore: 'Sinh linh đản sinh nơi Cửu Trùng Thiên, thân mang Thánh Ấn Lôi Đình và linh lực thuần khiết.',
  },
  ghost: {
    id: 'ghost',
    name: 'U Minh Quỷ Tộc',
    shortName: 'Quỷ Tộc',
    icon: '👻',
    color: '#a855f7',
    rank: 'A',
    rollWeight: 10,
    title: 'Đoạt Hồn Ẩn Ảnh',
    homeZones: ['ghost_nether'],
    signatureSkillId: 'u_hon_luot_bong',
    statBonuses: { agi: 9, int: 6, luk: 4 },
    pctBonuses: { dodgePct: 8, critPct: 7, speedPct: 10 },
    survivalBonuses: { hungerDrainMult: 0.5, immuneAilments: ['miasma', 'chill'] },
    shortDesc: '+8% Né, +10% Tốc, giảm 50% đói, miễn Hàn Độc & Ma Khí, tự do vào U Minh.',
    lore: 'Linh thể ẩn hiện giữa ranh giới sinh tử ở U Minh Địa Phủ, thân pháp quỷ mị khó lường.',
  },
  sea_folk: {
    id: 'sea_folk',
    name: 'Thương Hải Giao Tộc',
    shortName: 'Hải Tộc',
    icon: '🧜',
    color: '#06b6d4',
    rank: 'B',
    rollWeight: 12,
    title: 'Long Cung Ngự Thủy',
    homeZones: ['deep_ocean'],
    signatureSkillId: 'hai_vuong_xoay_luoi',
    statBonuses: { vit: 8, spi: 7, def: 4 },
    pctBonuses: { hpPct: 10, mpPct: 10, mpRegenFlat: 1.8 },
    survivalBonuses: { thirstDrainMult: 0.35, immuneAilments: ['burn'] },
    shortDesc: 'Giảm 65% khát nước, miễn Say Nắng, +10% HP/MP, tự do vào Long Cung Hải Vực.',
    lore: 'Con dân Long Cung chưởng khống thủy triều, hơi thở thông với đại dương sâu thẳm.',
  },
  mechanoid: {
    id: 'mechanoid',
    name: 'Thiên Công Cơ Giới Tộc',
    shortName: 'Cơ Giới Tộc',
    icon: '🤖',
    color: '#38bdf8',
    rank: 'B',
    rollWeight: 12,
    title: 'Lõi Lượng Tử Bất Hoại',
    homeZones: ['urban_ruins', 'desert_waste', 'volcano'],
    signatureSkillId: 'mach_xung_lien_kich',
    statBonuses: { def: 9, int: 7, vit: 5 },
    pctBonuses: { defPct: 12, hpPct: 6 },
    survivalBonuses: { hungerDrainMult: 0.4, thirstDrainMult: 0.45, immuneAilments: ['poison', 'burn'] },
    shortDesc: '+12% DEF, -60% đói/khát, miễn Độc & Say Nắng, mở khóa Đô Thị Mạt Thế & Hỏa Sơn.',
    lore: 'Thực thể nửa người nửa cơ khí từ kỷ nguyên Mạt Thế, thân vỏ titan chống chịu bức xạ cực hạn.',
  },
  frost_kin: {
    id: 'frost_kin',
    name: 'Cực Bắc Băng Tộc',
    shortName: 'Băng Tộc',
    icon: '❄️',
    color: '#93c5fd',
    rank: 'B',
    rollWeight: 12,
    title: 'Vĩnh Đống Chi Hồn',
    homeZones: ['glacier'],
    signatureSkillId: 'han_bang_tinh_vuc',
    statBonuses: { spi: 8, def: 6, int: 5 },
    pctBonuses: { defPct: 8, mpPct: 10, hpPct: 6 },
    survivalBonuses: { immuneAilments: ['chill'], thirstDrainMult: 0.7 },
    shortDesc: 'Miễn Tê Cóng, +8% DEF / +10% MP, khống chế hàn khí, tự do vào Băng Tinh Tuyệt Vực.',
    lore: 'Tộc nhân canh giữ Băng Tinh Tuyệt Vực ngàn năm, huyết mạch chảy dòng hàn băng bất diệt.',
  },
  ancient_god: {
    id: 'ancient_god',
    name: 'Hỗn Độn Cổ Thần Tộc',
    shortName: 'Cổ Thần',
    icon: '🧿',
    color: '#f43f5e',
    rank: 'S',
    rollWeight: 3,
    title: 'Thôn Tinh Diệt Giới',
    homeZones: ['chaos_abyss', 'rift', 'dungeon'],
    signatureSkillId: 'ho_den_nuot_troi',
    statBonuses: { atk: 11, int: 11, vit: 10, spi: 10 },
    pctBonuses: { hpPct: 18, mpPct: 15, atkPct: 14, critPct: 8 },
    survivalBonuses: { immuneAilments: ['miasma', 'chill', 'burn'] },
    shortDesc: '+11 ATK/INT & +10 VIT/SPI, +18% HP, +14% ATK, miễn nhiệt/hàn/ma khí, tự do vào Hỗn Độn Vực.',
    lore: 'Tàn dư chủng tộc khai thiên lập địa, mỗi đòn đánh đều mang uy áp hắc động thôn phệ vạn vật.',
  },
  dragon_kin: {
    id: 'dragon_kin',
    name: 'Thái Cổ Chân Long Tộc',
    shortName: 'Chân Long Tộc',
    icon: '🐉',
    color: '#f59e0b',
    rank: 'S',
    rollWeight: 5,
    title: 'Vạn Thú Chí Tôn',
    homeZones: ['deep_ocean', 'sky_islands', 'volcano'],
    signatureSkillId: 'chan_long_giao_thien',
    statBonuses: { atk: 12, def: 10, vit: 10, spi: 8 },
    pctBonuses: { hpPct: 18, atkPct: 14, defPct: 10, critPct: 6 },
    survivalBonuses: { immuneAilments: ['burn', 'poison'], hungerDrainMult: 0.8 },
    shortDesc: '+12 ATK, +10 DEF/VIT, +18% HP & +14% Công, miễn Hỏa/Độc, tự do vào Long Cung, Đảo Trời & Hỏa Sơn.',
    lore: 'Long mạch vạn cổ tối thượng, long lân bất hoại và long tức đủ sức trấn áp quần hùng.',
  },
  phoenix_kin: {
    id: 'phoenix_kin',
    name: 'Bất Tử Phượng Hoàng Tộc',
    shortName: 'Phượng Hoàng',
    icon: '🔥',
    color: '#fb7185',
    rank: 'S',
    rollWeight: 5,
    title: 'Dục Hỏa Trọng Sinh',
    homeZones: ['volcano', 'heaven_realm', 'sky_islands'],
    signatureSkillId: 'phuong_hoang_niet_ban',
    statBonuses: { int: 12, spi: 11, agi: 8, cha: 8 },
    pctBonuses: { hpPct: 14, mpPct: 18, critPct: 10, mpRegenFlat: 3.2 },
    survivalBonuses: { immuneAilments: ['burn', 'chill'], thirstDrainMult: 0.65 },
    shortDesc: '+12 INT/+11 SPI, +18% MP & +10% Bạo, miễn Say Nắng & Tê Cóng, tự do vào Hỏa Sơn & Thiên Giới.',
    lore: 'Thánh điểu mang Tam Muội Chân Hỏa bất diệt, niết bàn từ tro tàn với linh lực vô tận.',
  },
  spirit_elf: {
    id: 'spirit_elf',
    name: 'Thế Giới Thụ Tinh Linh Tộc',
    shortName: 'Tinh Linh Tộc',
    icon: '🌿',
    color: '#22c55e',
    rank: 'B',
    rollWeight: 14,
    title: 'Thiên Nhiên Sủng Nhi',
    homeZones: ['forest', 'open_world', 'poison_swamp'],
    signatureSkillId: 'moc_linh_van_sinh',
    statBonuses: { spi: 9, agi: 7, cha: 7, luk: 5 },
    pctBonuses: { mpPct: 14, dodgePct: 8, speedPct: 8, mpRegenFlat: 2.2 },
    survivalBonuses: { immuneAilments: ['poison'], hungerDrainMult: 0.55, thirstDrainMult: 0.55 },
    shortDesc: '+9 SPI, +8% Né/Tốc, -45% đói/khát, miễn Độc Tố, tự do vào Rừng & Đầm Độc.',
    lore: 'Con cưng của Thế Giới Thụ, vạn mộc đều cúi đầu dâng hiến sinh lực thanh khiết.',
  },
  beast_kin: {
    id: 'beast_kin',
    name: 'Hoang Cổ Man Thú Tộc',
    shortName: 'Thú Tộc',
    icon: '🐺',
    color: '#eab308',
    rank: 'B',
    rollWeight: 14,
    title: 'Bách Thú Cuồng Chiến',
    homeZones: ['forest', 'desert_waste', 'sword_grave'],
    signatureSkillId: 'van_thu_cuong_trao',
    statBonuses: { atk: 9, agi: 8, vit: 7 },
    pctBonuses: { atkPct: 10, speedPct: 10, critPct: 7, lifestealPct: 4 },
    survivalBonuses: { immuneAilments: ['bleed'], hungerDrainMult: 0.85 },
    shortDesc: '+9 ATK/+8 AGI/+7 VIT, +10% Công/Tốc & +4% Hút máu, miễn Chảy Máu.',
    lore: 'Mang huyết mạch Sư Vương & Lang Thần nơi hoang dã, giác quan săn mồi bén nhạy cực độ.',
  },
  void_walker: {
    id: 'void_walker',
    name: 'Hư Không Hành Giả Tộc',
    shortName: 'Hư Không Tộc',
    icon: '🕳️',
    color: '#818cf8',
    rank: 'A',
    rollWeight: 8,
    title: 'Xuyên Thấu Chiều Không Gian',
    homeZones: ['rift', 'ghost_nether', 'chaos_abyss'],
    signatureSkillId: 'hu_khong_thuan_sat',
    statBonuses: { agi: 11, int: 9, luk: 6 },
    pctBonuses: { dodgePct: 12, speedPct: 12, critPct: 9 },
    survivalBonuses: { immuneAilments: ['miasma', 'chill'], hungerDrainMult: 0.5 },
    shortDesc: '+11 AGI/+9 INT, +12% Né & Tốc, +9% Bạo, tự do xuyên khe nứt & Hỗn Độn Vực.',
    lore: 'Lữ khách sinh ra giữa kẽ nứt đa vũ trụ, thân xác bán hư ảo né tránh mọi định luật vật lý.',
  },
  star_titan: {
    id: 'star_titan',
    name: 'Tinh Thần Cự Linh Tộc',
    shortName: 'Tinh Linh Cự Tộc',
    icon: '🪐',
    color: '#60a5fa',
    rank: 'A',
    rollWeight: 8,
    title: 'Bất Động Như Sơn',
    homeZones: ['urban_ruins', 'thunder_plains', 'sword_grave'],
    signatureSkillId: 'tinh_than_chan_dia',
    statBonuses: { def: 13, vit: 12, atk: 6 },
    pctBonuses: { hpPct: 20, defPct: 20 },
    survivalBonuses: { immuneAilments: ['burn', 'bleed'], hungerDrainMult: 0.6, thirstDrainMult: 0.6 },
    shortDesc: '+13 DEF/+12 VIT, +20% HP & +20% DEF, miễn Đốt & Chảy Máu, giáp dày bất khả phá.',
    lore: 'Cự nhân rèn từ mảnh vỡ sao chổi, mỗi bước chân làm rung chuyển địa mạch đại lục.',
  },
  blood_vampire: {
    id: 'blood_vampire',
    name: 'Huyết Tổ Vĩnh Dạ Tộc',
    shortName: 'Huyết Tộc',
    icon: '🧛',
    color: '#dc2626',
    rank: 'S',
    rollWeight: 5,
    title: 'Bất Tử Huyết Hoàng',
    homeZones: ['ghost_nether', 'demon_realm', 'poison_swamp'],
    signatureSkillId: 'huyet_to_thon_thien',
    statBonuses: { atk: 10, int: 10, agi: 9, cha: 8 },
    pctBonuses: { lifestealPct: 12, critPct: 9, speedPct: 9, mpPct: 12 },
    survivalBonuses: { immuneAilments: ['bleed', 'poison', 'miasma'], hungerDrainMult: 0.35 },
    shortDesc: '+12% Hút Máu, +10 ATK/INT, +9% Tốc/Bạo, -65% đói, tự do vào U Minh & Ma Giới.',
    lore: 'Quý tộc bóng đêm bất tử trường tồn, càng hút máu càng mạnh mẽ vô song.',
  },
  primordial_chaos: {
    id: 'primordial_chaos',
    name: '👑 Hồng Mông Đạo Tổ Tộc',
    shortName: 'Hồng Mông Tộc',
    icon: '🌌',
    color: '#facc15',
    rank: 'SSS',
    rollWeight: 1,
    isSupreme: true,
    title: 'Chí Tôn Khai Thiên · Vạn Tộc Cộng Chủ',
    homeZones: [
      'hub',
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
      'rift',
      'dungeon',
    ],
    signatureSkillId: 'hong_mong_khai_thien',
    statBonuses: { atk: 28, def: 28, int: 28, agi: 28, vit: 28, luk: 28, spi: 28, cha: 28 },
    pctBonuses: {
      hpPct: 45,
      mpPct: 45,
      atkPct: 35,
      defPct: 25,
      speedPct: 18,
      critPct: 18,
      dodgePct: 15,
      lifestealPct: 15,
      mpRegenFlat: 8,
    },
    survivalBonuses: {
      hungerDrainMult: 0.25,
      thirstDrainMult: 0.25,
      immuneAilments: ['poison', 'bleed', 'burn', 'chill', 'miasma'],
    },
    shortDesc:
      '👑 SIÊU TỘC SSS: +28 toàn bộ 8 chỉ số, +45% HP/MP, +35% Công, +18% Bạo/Tốc, +15% Hút máu/Né, miễn MỌI bệnh & thông hành TẤT CẢ 18 vùng!',
    lore: 'Chủng tộc thần thoại đản sinh trước khi vũ trụ phân chia Âm Dương. Vạn giới quy phục, không một phong ấn hay địa hình hiểm ác nào có thể cản bước.',
  },
};

export const RACES: Record<RaceId, RaceDef> = {
  ...BASE_RACES,
  ...Object.fromEntries(EXPANDED_RACES.map((r) => [r.id, r])),
};

export const RACE_ORDER: RaceId[] = Object.values(RACES)
  .sort((a, b) => RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank))
  .map((r) => r.id);

export const RACE_TIER_WEIGHTS: Record<RankTier, number> = {
  F: 38.0,
  D: 27.0,
  C: 17.0,
  B: 10.0,
  A: 5.5,
  S: 2.2,
  SSS: 0.3,
};

export function rollRandomRace(): RaceId {
  const byTier: Partial<Record<RankTier, RaceId[]>> = {};
  for (const rid of RACE_ORDER) {
    const rk = RACES[rid].rank;
    (byTier[rk] ??= []).push(rid);
  }
  const activeTiers = RANK_ORDER.filter((rk) => (byTier[rk]?.length ?? 0) > 0);
  const totalWeight = activeTiers.reduce((sum, rk) => sum + RACE_TIER_WEIGHTS[rk], 0);
  let r = Math.random() * totalWeight;
  let pickedTier: RankTier = activeTiers[0];
  for (const rk of activeTiers) {
    r -= RACE_TIER_WEIGHTS[rk];
    if (r <= 0) {
      pickedTier = rk;
      break;
    }
  }
  const list = byTier[pickedTier] ?? ['human'];
  return list[Math.floor(Math.random() * list.length)];
}

export const PASS_ITEMS: PassItemDef[] = [
  {
    id: 'pass_cyber_core',
    name: 'Mã Khóa Phế Tích Cơ Giới',
    icon: '🪪',
    color: '#38bdf8',
    rank: 'D',
    price: 180,
    grantsZones: ['urban_ruins', 'desert_waste'],
    desc: 'Thẻ căn cước lượng tử giúp người ngoài vượt tường lửa vào Đô Thị Mạt Thế & Hoang Mạc.',
    craftMaterials: [
      { id: 'mat_huyen_thiet', count: 3 },
      { id: 'mat_quai_hach', count: 2 },
    ],
  },
  {
    id: 'pass_frost_cloak',
    name: 'Hàn Băng Hộ Tâm Phù',
    icon: '🧊',
    color: '#93c5fd',
    rank: 'C',
    price: 260,
    grantsZones: ['glacier', 'volcano'],
    desc: 'Phù văn điều hòa băng hỏa giúp ngoại tộc chịu được Băng Tinh Tuyệt Vực & Hỏa Diệm Long Cốc.',
    craftMaterials: [
      { id: 'mat_bang_tam', count: 2 },
      { id: 'mat_thao_duoc', count: 4 },
    ],
  },
  {
    id: 'pass_sea_pearl',
    name: 'Tị Thủy Long Châu',
    icon: '🫧',
    color: '#06b6d4',
    rank: 'C',
    price: 300,
    grantsZones: ['deep_ocean'],
    desc: 'Bảo châu của Giao Tộc rẽ nước tạo kết giới thở sâu 10.000m dưới Long Cung Hải Vực.',
    craftMaterials: [
      { id: 'mat_quai_hach', count: 3 },
      { id: 'mat_vay_long_ngu', count: 1 },
    ],
  },
  {
    id: 'pass_ghost_lantern',
    name: 'U Minh Dẫn Hồn Đăng',
    icon: '🏮',
    color: '#a855f7',
    rank: 'B',
    price: 380,
    grantsZones: ['ghost_nether'],
    desc: 'Chiếc đèn lồng cháy lửa âm phủ giúp dương nhân không bị Quỷ Môn Quan xé nát linh hồn.',
    craftMaterials: [
      { id: 'mat_ma_huyet', count: 2 },
      { id: 'mat_quai_hach', count: 4 },
    ],
  },
  {
    id: 'pass_demon_seal',
    name: 'Ma Tộc Huyết Ấn',
    icon: '🩸',
    color: '#ef4444',
    rank: 'B',
    price: 420,
    grantsZones: ['poison_swamp', 'demon_realm'],
    desc: 'Ấn ký giả lập Ma Khí thuần chủng để qua ải Đầm Lầy Vạn Độc & Vạn Ma Huyết Vực.',
    craftMaterials: [
      { id: 'mat_ma_huyet', count: 3 },
      { id: 'mat_doc_thao', count: 3 },
    ],
  },
  {
    id: 'pass_celestial_edict',
    name: 'Thiên Đình Sắc Lệnh',
    icon: '📜',
    color: '#fbbf24',
    rank: 'A',
    price: 620,
    grantsZones: ['thunder_plains', 'heaven_realm', 'sky_islands'],
    desc: 'Kim bài sắc phong mở Nam Thiên Môn cho người ngoại tộc đặt chân tới Lôi Đình & Thiên Giới.',
    craftMaterials: [
      { id: 'mat_linh_ngoc', count: 3 },
      { id: 'mat_tien_lo', count: 2 },
    ],
  },
  {
    id: 'pass_chaos_sigil',
    name: 'Hỗn Độn Đạo Ấn',
    icon: '🌀',
    color: '#f43f5e',
    rank: 'S',
    price: 900,
    grantsZones: ['chaos_abyss'],
    desc: 'Ấn thạch Cổ Thần kháng hư vô, điều kiện nhập cảnh Hỗn Độn Chung Cực Vực.',
    craftMaterials: [
      { id: 'mat_hu_khong_tinh', count: 4 },
      { id: 'mat_linh_ngoc', count: 4 },
    ],
  },
];

export const PASS_ITEM_MAP: Record<string, PassItemDef> = Object.fromEntries(
  PASS_ITEMS.map((p) => [p.id, p])
);

export const ZONE_ENTRY_GATES: Partial<Record<ZoneId, ZoneEntryGate>> = {
  urban_ruins: {
    zoneId: 'urban_ruins',
    nativeRaces: ['mechanoid'],
    requiredPassIds: ['pass_cyber_core'],
    allowedSkillIds: ['mach_xung_lien_kich', 'mecha_salvo', 'thap_phao_laser', 'nuclear_beam'],
    gateTitle: 'Tường Lửa Đô Thị Mạt Thế',
    gateReason: 'Khu Cơ Giới phong tỏa! Cần thuộc Cơ Giới Tộc, có Mã Khóa Phế Tích hoặc kỹ năng Cơ Giới/Laser.',
  },
  desert_waste: {
    zoneId: 'desert_waste',
    nativeRaces: ['mechanoid'],
    requiredPassIds: ['pass_cyber_core'],
    allowedSkillIds: ['mach_xung_lien_kich', 'toai_thach_xung_phong', 'scrap_bomb'],
    gateTitle: 'Vành Đai Bức Xạ Sa Mạc',
    gateReason: 'Khu Cơ Giới phong tỏa! Cần Cơ Giới Tộc, Mã Khóa Phế Tích hoặc kỹ năng Cơ Giới/Bão Cát.',
  },
  volcano: {
    zoneId: 'volcano',
    nativeRaces: ['mechanoid', 'demon'],
    requiredPassIds: ['pass_frost_cloak'],
    allowedSkillIds: ['hoa_lien_no', 'luu_tinh_hoan_vu', 'hoa_cau_thuat'],
    gateTitle: 'Kết Giới Dung Nham Khắc Nghiệt',
    gateReason: 'Nhiệt độ thiêu đốt! Cần Cơ Giới/Ma Tộc, Hàn Băng Hộ Tâm Phù hoặc Hỏa Pháp hộ thể.',
  },
  glacier: {
    zoneId: 'glacier',
    nativeRaces: ['frost_kin'],
    requiredPassIds: ['pass_frost_cloak'],
    allowedSkillIds: ['han_bang_tinh_vuc', 'bang_phong_van_ly', 'thoi_khong_ngung_ket'],
    gateTitle: 'Kết Giới Cực Hàn Băng Tộc',
    gateReason: 'Lãnh địa Băng Tộc! Cần thuộc Băng Tộc, có Hàn Băng Hộ Tâm Phù hoặc kỹ năng Băng/Thời Không.',
  },
  deep_ocean: {
    zoneId: 'deep_ocean',
    nativeRaces: ['sea_folk'],
    requiredPassIds: ['pass_sea_pearl'],
    allowedSkillIds: ['hai_vuong_xoay_luoi', 'ship_ram', 'bang_phong_van_ly'],
    gateTitle: 'Kết Giới Áp Suất Thâm Hải',
    gateReason: 'Lãnh địa Hải Tộc! Cần thuộc Hải Tộc, mang Tị Thủy Long Châu hoặc học kỹ năng Thủy/Hải Chiến.',
  },
  ghost_nether: {
    zoneId: 'ghost_nether',
    nativeRaces: ['ghost'],
    requiredPassIds: ['pass_ghost_lantern'],
    allowedSkillIds: ['u_hon_luot_bong', 'trieu_hoan_u_linh', 'u_minh_quy_trao'],
    gateTitle: 'Quỷ Môn Quan Âm Giới',
    gateReason: 'Lãnh địa Quỷ Tộc! Cần Quỷ Tộc, mang U Minh Dẫn Hồn Đăng hoặc tinh thông U Minh Quỷ Pháp.',
  },
  poison_swamp: {
    zoneId: 'poison_swamp',
    nativeRaces: ['demon'],
    requiredPassIds: ['pass_demon_seal'],
    allowedSkillIds: ['huyet_sat_cuong_no', 'van_doc_thien_la', 'virus_nova'],
    gateTitle: 'Chướng Khí Vạn Độc Ma Vực',
    gateReason: 'Ngoại vi Ma Tộc! Cần Ma Tộc, mang Ma Tộc Huyết Ấn hoặc kỹ năng Huyết/Độc.',
  },
  demon_realm: {
    zoneId: 'demon_realm',
    nativeRaces: ['demon'],
    requiredPassIds: ['pass_demon_seal'],
    allowedSkillIds: ['huyet_sat_cuong_no', 'huyet_nguyet_hoi_quy', 'thon_phe_huyet_quang'],
    gateTitle: 'Huyết Môn Ma Hoàng Điện',
    gateReason: 'Thánh địa Ma Tộc! Cần Ma Tộc, mang Ma Tộc Huyết Ấn hoặc bí thuật Huyết Đạo/Thôn Phệ.',
  },
  thunder_plains: {
    zoneId: 'thunder_plains',
    nativeRaces: ['celestial'],
    requiredPassIds: ['pass_celestial_edict'],
    allowedSkillIds: ['thien_phat_than_phap', 'lien_hoan_cuu_loi', 'cuu_tieu_than_loi'],
    gateTitle: 'Lôi Trì Phong Ấn Thiên Đình',
    gateReason: 'Vùng cấm Thiên Tộc! Cần Thiên Tộc, Thiên Đình Sắc Lệnh hoặc Lôi Pháp chân truyền.',
  },
  heaven_realm: {
    zoneId: 'heaven_realm',
    nativeRaces: ['celestial'],
    requiredPassIds: ['pass_celestial_edict'],
    allowedSkillIds: ['thien_phat_than_phap', 'thien_kiem_ho_than', 'kim_chung_ho_the'],
    gateTitle: 'Nam Thiên Môn Kết Giới',
    gateReason: 'Thượng Giới Thiên Tộc! Cần Thiên Tộc, Thiên Đình Sắc Lệnh hoặc Thần Thông Hộ Thể.',
  },
  sky_islands: {
    zoneId: 'sky_islands',
    nativeRaces: ['celestial'],
    requiredPassIds: ['pass_celestial_edict'],
    allowedSkillIds: ['thien_phat_than_phap', 'tuc_anh_thien_hanh', 'lien_hoan_cuu_loi'],
    gateTitle: 'Thiên Không Phù Đảo Phong Ấn',
    gateReason: 'Lãnh địa Thiên Tộc! Cần Thiên Tộc, Thiên Đình Sắc Lệnh hoặc Thần Tốc/Lôi Đình.',
  },
  chaos_abyss: {
    zoneId: 'chaos_abyss',
    nativeRaces: ['ancient_god'],
    requiredPassIds: ['pass_chaos_sigil'],
    allowedSkillIds: ['ho_den_nuot_troi', 'hon_don_pha_toai', 'genesis_judgment'],
    gateTitle: 'Vực Thẳm Hư Vô Cổ Thần',
    gateReason: 'Chung Cực Cổ Thần Vực! Cần Cổ Thần Tộc, Hỗn Độn Đạo Ấn hoặc Đại Đạo Hỗn Độn/Hố Đen.',
  },
};

export function checkZoneAccess(
  char: Pick<CharacterState, 'raceId' | 'inventory' | 'unlockedSkills'>,
  zoneId: ZoneId,
  adminBypass = false
): ZoneAccessResult {
  if (adminBypass) {
    return {
      allowed: true,
      reason: 'Admin Bypass đang bật — thông hành toàn cõi.',
      matchedBy: 'admin',
      gate: ZONE_ENTRY_GATES[zoneId],
    };
  }
  const gate = ZONE_ENTRY_GATES[zoneId];
  if (!gate) {
    return {
      allowed: true,
      reason: 'Vùng tự do — mọi tộc đều có thể tiến nhập.',
      matchedBy: 'open',
    };
  }
  const raceId = char.raceId ?? 'human';
  if (gate.nativeRaces.includes(raceId) || RACES[raceId]?.homeZones.includes(zoneId)) {
    return {
      allowed: true,
      reason: `Miễn kiểm nhập cảnh: Bạn thuộc tộc bản địa ${RACES[raceId].shortName}.`,
      matchedBy: 'native_race',
      gate,
    };
  }
  const hasPass = (char.inventory ?? []).some(
    (item) => gate.requiredPassIds.includes(item.templateId)
  );
  if (hasPass) {
    const passName = gate.requiredPassIds.map((id) => PASS_ITEM_MAP[id]?.name ?? id).join(' / ');
    return {
      allowed: true,
      reason: `Đủ điều kiện nhờ vật phẩm: ${passName}.`,
      matchedBy: 'pass_item',
      gate,
    };
  }
  const unlockedSet = new Set(char.unlockedSkills ?? []);
  const matchedSkillId = gate.allowedSkillIds.find((sid) => unlockedSet.has(sid));
  if (matchedSkillId) {
    return {
      allowed: true,
      reason: `Đủ điều kiện nhờ lĩnh ngộ kỹ năng thông hành (${matchedSkillId}).`,
      matchedBy: 'skill',
      gate,
    };
  }
  return {
    allowed: false,
    reason: gate.gateReason,
    gate,
  };
}
