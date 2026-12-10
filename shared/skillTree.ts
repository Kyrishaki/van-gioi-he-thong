import type { RaceId, SkillTreeBranchId, StatKey, SystemId } from './types';
import { SYSTEM_MAP } from './systems';

export interface SkillTreeBranchDef {
  id: SkillTreeBranchId;
  name: string;
  icon: string;
  color: string;
  shortDesc: string;
  preferredRaces: RaceId[];
}

export interface SkillTreeNodeDef {
  id: string;
  branchId: SkillTreeBranchId;
  tier: 1 | 2 | 3 | 4 | 5;
  name: string;
  icon: string;
  costSp: number;
  requires: string[];
  unlockSkillId?: string;
  statBonuses?: Partial<Record<StatKey, number>>;
  pctBonuses?: {
    hpPct?: number;
    mpPct?: number;
    atkPct?: number;
    defPct?: number;
    speedPct?: number;
    critPct?: number;
    critDmgPct?: number;
    dodgePct?: number;
    lifestealPct?: number;
    skillDmgPct?: number;
    hpRegenFlat?: number;
    mpRegenFlat?: number;
  };
  desc: string;
}

export const SKILL_TREE_BRANCHES: Record<SkillTreeBranchId, SkillTreeBranchDef> = {
  sword_martial: {
    id: 'sword_martial',
    name: 'Kiếm Đạo & Vũ Kỹ',
    icon: '⚔️',
    color: '#ef4444',
    shortDesc: 'Tăng ATK, Bạo Kích, Kiếm Hoàn phản trả & Thiên Kiếm hộ thân.',
    preferredRaces: ['human', 'ancient_god'],
  },
  element_space: {
    id: 'element_space',
    name: 'Nguyên Tố & Thời Không',
    icon: '⚡',
    color: '#38bdf8',
    shortDesc: 'Lôi chuỗi, Lưu tinh, Hư vô hút quái & Ngưng đọng thời gian.',
    preferredRaces: ['celestial', 'mechanoid', 'frost_kin'],
  },
  demon_blood: {
    id: 'demon_blood',
    name: 'Ma Đạo & Huyết Sát',
    icon: '🩸',
    color: '#dc2626',
    shortDesc: 'Bùng nổ Huyết Ba hút máu, Né tránh Quỷ Ảnh & Hố Đen Cổ Thần.',
    preferredRaces: ['demon', 'ghost', 'ancient_god'],
  },
  divine_ward: {
    id: 'divine_ward',
    name: 'Thần Thông & Thủ Hộ',
    icon: '🛡️',
    color: '#fbbf24',
    shortDesc: 'Giáp trâu, Thủy luân hộ thể, Hàn băng tĩnh vực & Thiên phạt.',
    preferredRaces: ['sea_folk', 'frost_kin', 'celestial', 'mechanoid'],
  },
  beast_alchemy: {
    id: 'beast_alchemy',
    name: 'Đan Độc & Ngự Thú',
    icon: '🧪',
    color: '#84cc16',
    shortDesc: 'Mưa Đan Độc, Triệu hồi linh thú, Hồi MP & Sáng Thế Phạt.',
    preferredRaces: ['human', 'ghost', 'sea_folk'],
  },
};

export const SKILL_TREE_BRANCH_ORDER: SkillTreeBranchId[] = [
  'sword_martial',
  'element_space',
  'demon_blood',
  'divine_ward',
  'beast_alchemy',
];

export const SKILL_TREE_NODES: SkillTreeNodeDef[] = [
  // === 1. KIẾM ĐẠO & VŨ KỸ ===
  {
    id: 'sw_1',
    branchId: 'sword_martial',
    tier: 1,
    name: 'Sơ Nhập Kiếm Tâm',
    icon: '🗡️',
    costSp: 1,
    requires: [],
    unlockSkillId: 'kiem_hoan_phan_tra',
    statBonuses: { atk: 4, agi: 2 },
    desc: 'Mở kỹ năng Kiếm Hoàn Phản Trả (Boomerang), +4 ATK & +2 AGI.',
  },
  {
    id: 'sw_2',
    branchId: 'sword_martial',
    tier: 2,
    name: 'Kiếm Khí Xuyên Vân',
    icon: '🌀',
    costSp: 1,
    requires: ['sw_1'],
    unlockSkillId: 'nhan_kiem_hop_nhat',
    pctBonuses: { atkPct: 5, critPct: 4 },
    desc: 'Mở Nhân Kiếm Hợp Nhất, +5% ATK & +4% Tỷ lệ bạo kích.',
  },
  {
    id: 'sw_3',
    branchId: 'sword_martial',
    tier: 3,
    name: 'Ngự Kiếm Hộ Thân',
    icon: '⚔️',
    costSp: 2,
    requires: ['sw_2'],
    unlockSkillId: 'thien_kiem_ho_than',
    statBonuses: { atk: 6 },
    pctBonuses: { critDmgPct: 12 },
    desc: 'Mở Thiên Kiếm Hộ Thân (6 kiếm xoay quanh người), +6 ATK & +12% ST Bạo.',
  },
  {
    id: 'sw_4',
    branchId: 'sword_martial',
    tier: 4,
    name: 'Vạn Kiếm Tề Phát',
    icon: '🌠',
    costSp: 2,
    requires: ['sw_3'],
    unlockSkillId: 'van_kiem_quy_tong',
    pctBonuses: { atkPct: 8, speedPct: 6 },
    desc: 'Mở Vạn Kiếm Quy Tông, +8% ATK & +6% Tốc độ di chuyển.',
  },
  {
    id: 'sw_5',
    branchId: 'sword_martial',
    tier: 5,
    name: 'Độc Cô Kiếm Tôn',
    icon: '👑',
    costSp: 3,
    requires: ['sw_4'],
    unlockSkillId: 'doc_co_cuu_kiem',
    pctBonuses: { atkPct: 12, critPct: 8, skillDmgPct: 10 },
    desc: 'Mở tuyệt kỹ Độc Cô Cửu Kiếm, +12% ATK, +8% Bạo & +10% ST Kỹ Năng.',
  },

  // === 2. NGUYÊN TỐ & THỜI KHÔNG ===
  {
    id: 'el_1',
    branchId: 'element_space',
    tier: 1,
    name: 'Lôi Mạch Dẫn Dắt',
    icon: '⚡',
    costSp: 1,
    requires: [],
    unlockSkillId: 'mach_xung_lien_kich',
    statBonuses: { int: 4, spi: 4 },
    desc: 'Mở Mạch Xung Liên Kích (sét nảy chuỗi), +4 INT & +4 SPI.',
  },
  {
    id: 'el_2',
    branchId: 'element_space',
    tier: 2,
    name: 'Trọng Lực Hư Vô',
    icon: '🕳️',
    costSp: 1,
    requires: ['el_1'],
    unlockSkillId: 'hu_vo_hap_dan',
    pctBonuses: { mpPct: 8, mpRegenFlat: 1.5 },
    desc: 'Mở Hư Vô Hấp Dẫn (hố đen gom quái), +8% MP & +1.5 MP/s.',
  },
  {
    id: 'el_3',
    branchId: 'element_space',
    tier: 3,
    name: 'Lưu Tinh Diệt Thế',
    icon: '☄️',
    costSp: 2,
    requires: ['el_2'],
    unlockSkillId: 'luu_tinh_hoan_vu',
    pctBonuses: { skillDmgPct: 8, mpPct: 6 },
    desc: 'Mở Lưu Tinh Hoàn Vũ (6 thiên thạch rơi liên hoàn), +8% ST Kỹ Năng.',
  },
  {
    id: 'el_4',
    branchId: 'element_space',
    tier: 4,
    name: 'Cửu Tiêu Lôi Vực',
    icon: '🌩️',
    costSp: 2,
    requires: ['el_3'],
    unlockSkillId: 'lien_hoan_cuu_loi',
    pctBonuses: { skillDmgPct: 10, mpPct: 10 },
    desc: 'Mở Liên Hoàn Cửu Lôi (nảy 8 mục tiêu), +10% MP & +10% ST Kỹ Năng.',
  },
  {
    id: 'el_5',
    branchId: 'element_space',
    tier: 5,
    name: 'Pháp Tắc Thời Không',
    icon: '⏳',
    costSp: 3,
    requires: ['el_4'],
    unlockSkillId: 'thoi_khong_ngung_ket',
    pctBonuses: { skillDmgPct: 14, speedPct: 10, mpRegenFlat: 3 },
    desc: 'Mở Thời Không Ngưng Kết (đóng băng diện rộng), +14% ST Kỹ Năng & +3 MP/s.',
  },

  // === 3. MA ĐẠO & HUYẾT SÁT ===
  {
    id: 'dm_1',
    branchId: 'demon_blood',
    tier: 1,
    name: 'Tu La Sát Ý',
    icon: '🩸',
    costSp: 1,
    requires: [],
    unlockSkillId: 'tu_la_huyet_tran',
    statBonuses: { atk: 4, vit: 3 },
    desc: 'Mở Tu La Huyết Trận (bùng nổ hút máu), +4 ATK & +3 VIT.',
  },
  {
    id: 'dm_2',
    branchId: 'demon_blood',
    tier: 2,
    name: 'Ma Huyết Cuồng Nộ',
    icon: '😈',
    costSp: 1,
    requires: ['dm_1'],
    unlockSkillId: 'huyet_sat_cuong_no',
    pctBonuses: { lifestealPct: 5, hpPct: 6 },
    desc: 'Mở Huyết Sát Cuồng Nộ, +5% Hút Máu & +6% HP tối đa.',
  },
  {
    id: 'dm_3',
    branchId: 'demon_blood',
    tier: 3,
    name: 'Quỷ Ảnh Đoạt Phách',
    icon: '👻',
    costSp: 2,
    requires: ['dm_2'],
    unlockSkillId: 'u_hon_luot_bong',
    pctBonuses: { dodgePct: 6, critPct: 5 },
    desc: 'Mở U Hồn Đoạt Phách, +6% Né Tránh & +5% Tỷ lệ bạo kích.',
  },
  {
    id: 'dm_4',
    branchId: 'demon_blood',
    tier: 4,
    name: 'Huyết Nguyệt Thôn Phệ',
    icon: '🌑',
    costSp: 2,
    requires: ['dm_3'],
    unlockSkillId: 'huyet_nguyet_hoi_quy',
    pctBonuses: { lifestealPct: 7, atkPct: 8 },
    desc: 'Mở Huyết Nguyệt Hồi Quy (hút 40% HP), +7% Hút Máu & +8% ATK.',
  },
  {
    id: 'dm_5',
    branchId: 'demon_blood',
    tier: 5,
    name: 'Cổ Thần Thôn Tinh',
    icon: '🧿',
    costSp: 3,
    requires: ['dm_4'],
    unlockSkillId: 'ho_den_nuot_troi',
    pctBonuses: { atkPct: 12, hpPct: 10, lifestealPct: 6 },
    desc: 'Mở Hố Đen Nuốt Trời, +12% ATK, +10% HP & +6% Hút Máu.',
  },

  // === 4. THẦN THÔNG & THỦ HỘ ===
  {
    id: 'dv_1',
    branchId: 'divine_ward',
    tier: 1,
    name: 'Kim Chung Hộ Thể',
    icon: '🔔',
    costSp: 1,
    requires: [],
    unlockSkillId: 'kim_chung_ho_the',
    statBonuses: { def: 5, vit: 4 },
    desc: 'Mở/cường hóa Kim Chung Hộ Thể, +5 DEF & +4 VIT.',
  },
  {
    id: 'dv_2',
    branchId: 'divine_ward',
    tier: 2,
    name: 'Thủy Luân Tị Hải',
    icon: '🔱',
    costSp: 1,
    requires: ['dv_1'],
    unlockSkillId: 'hai_vuong_xoay_luoi',
    pctBonuses: { defPct: 8, hpPct: 6 },
    desc: 'Mở Hải Vương Thủy Luân (giúp vượt Long Cung Hải Vực), +8% DEF & +6% HP.',
  },
  {
    id: 'dv_3',
    branchId: 'divine_ward',
    tier: 3,
    name: 'Hàn Băng Kết Giới',
    icon: '❄️',
    costSp: 2,
    requires: ['dv_2'],
    unlockSkillId: 'han_bang_tinh_vuc',
    pctBonuses: { defPct: 10, hpRegenFlat: 2.2 },
    desc: 'Mở Hàn Băng Tĩnh Vực (đóng băng quanh thân), +10% DEF & +2.2 HP/s.',
  },
  {
    id: 'dv_4',
    branchId: 'divine_ward',
    tier: 4,
    name: 'Thiên Phạt Chấp Pháp',
    icon: '🪽',
    costSp: 2,
    requires: ['dv_3'],
    unlockSkillId: 'thien_phat_than_phap',
    pctBonuses: { mpPct: 10, speedPct: 8 },
    desc: 'Mở Thiên Phạt Thần Pháp (mở đường vào Thiên Giới), +10% MP & +8% Tốc.',
  },
  {
    id: 'dv_5',
    branchId: 'divine_ward',
    tier: 5,
    name: 'Tinh Vẫn Bất Hoại',
    icon: '🛡️',
    costSp: 3,
    requires: ['dv_4'],
    unlockSkillId: 'van_thien_thien_thach',
    pctBonuses: { hpPct: 15, defPct: 15 },
    desc: 'Mở Vạn Thiên Thạch Mưa, +15% HP & +15% DEF tối đa.',
  },

  // === 5. ĐAN ĐỘC & NGỰ THÚ ===
  {
    id: 'ba_1',
    branchId: 'beast_alchemy',
    tier: 1,
    name: 'Ngự Linh Khai Mở',
    icon: '🐾',
    costSp: 1,
    requires: [],
    unlockSkillId: 'trieu_hoan_u_linh',
    statBonuses: { spi: 4, cha: 4 },
    desc: 'Mở/cường hóa Triệu Hồi U Linh, +4 SPI & +4 CHA.',
  },
  {
    id: 'ba_2',
    branchId: 'beast_alchemy',
    tier: 2,
    name: 'Dược Thảo Bạo Vũ',
    icon: '🌿',
    costSp: 1,
    requires: ['ba_1'],
    unlockSkillId: 'linh_thao_bao_vu',
    pctBonuses: { skillDmgPct: 6, mpRegenFlat: 2.0 },
    desc: 'Mở Linh Thảo Độc Vũ (mưa đan độc), +6% ST Kỹ Năng & +2.0 MP/s.',
  },
  {
    id: 'ba_3',
    branchId: 'beast_alchemy',
    tier: 3,
    name: 'Vạn Độc Thiên La',
    icon: '☠️',
    costSp: 2,
    requires: ['ba_2'],
    unlockSkillId: 'van_doc_thien_la',
    pctBonuses: { mpPct: 8, dodgePct: 6 },
    desc: 'Mở Vạn Độc Thiên La (vào Đầm Lầy Vạn Độc), +8% MP & +6% Né Tránh.',
  },
  {
    id: 'ba_4',
    branchId: 'beast_alchemy',
    tier: 4,
    name: 'Thiên Quái Đồng Tâm',
    icon: '🐉',
    costSp: 2,
    requires: ['ba_3'],
    unlockSkillId: 'thien_quai_dong_tam',
    statBonuses: { cha: 8 },
    pctBonuses: { skillDmgPct: 10 },
    desc: 'Mở Thiên Quái Đồng Tâm, +8 CHA & +10% ST Kỹ Năng.',
  },
  {
    id: 'ba_5',
    branchId: 'beast_alchemy',
    tier: 5,
    name: 'Sáng Thế Dược Đạo',
    icon: '✨',
    costSp: 3,
    requires: ['ba_4'],
    unlockSkillId: 'genesis_judgment',
    pctBonuses: { hpPct: 12, skillDmgPct: 12, mpRegenFlat: 3.0 },
    desc: 'Mở Thiên Đạo Sáng Thế Phạt, +12% HP, +12% ST Kỹ Năng & +3 MP/s.',
  },
];

export const SKILL_TREE_NODE_MAP: Record<string, SkillTreeNodeDef> = Object.fromEntries(
  SKILL_TREE_NODES.map((n) => [n.id, n])
);

export function getRecommendedBranchesForCharacter(
  raceId: RaceId | undefined,
  systemId: SystemId
): SkillTreeBranchId[] {
  const rec = new Set<SkillTreeBranchId>();
  const rId = raceId ?? 'human';
  for (const b of SKILL_TREE_BRANCH_ORDER) {
    if (SKILL_TREE_BRANCHES[b].preferredRaces.includes(rId)) {
      rec.add(b);
    }
  }
  const sys = SYSTEM_MAP[systemId];
  if (sys) {
    if (sys.genre === 'doi_thuong') {
      rec.add('beast_alchemy');
      rec.add('sword_martial');
    }
    if (sys.genre === 'mat_the') {
      rec.add('element_space');
      rec.add('divine_ward');
    }
    if (sys.genre === 'tu_tien') {
      rec.add('sword_martial');
      rec.add('element_space');
    }
    if (sys.genre === 'hac_am') {
      rec.add('demon_blood');
    }
    if (sys.genre === 'chu_thien') {
      rec.add('divine_ward');
      rec.add('element_space');
    }
  }
  return Array.from(rec);
}
