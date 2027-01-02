import { getEquipmentPriceLevel } from './leveling';
import type {
  Affix,
  CharacterStats,
  EquipSlot,
  ItemInstance,
  RankTier,
  Rarity,
  RecipeDef,
  StatKey,
  WeaponStyle,
} from './types';
import { RARITY_COLOR, RARITY_ORDER, STAT_KEYS, STAT_META } from './stats';
import { RANK_META, RANK_ORDER, rankToLegacyRarity, rollRankTier, toRankTier } from './ranks';
import { WORLD_MAP_ITEMS } from './realms';
import { PASS_ITEMS } from './races';
import { SKILLS } from './skills';

export interface SeedDef {
  id: string;
  name: string;
  cropId: string;
  cropName: string;
  rarity: Rarity;
  growSec: number;
  seedPrice: number;
  cropPrice: number;
  icon: string;
  color: string;
  isTree?: boolean;
  woodDrop?: number;
  desc: string;
}

export const SEEDS: SeedDef[] = [
  {
    id: 'seed_linh_thao',
    name: 'Hạt Giống Thanh Linh Thảo',
    cropId: 'crop_linh_thao',
    cropName: 'Thanh Linh Thảo',
    rarity: 'common',
    growSec: 32,
    seedPrice: 28,
    cropPrice: 44,
    icon: '🌿',
    color: '#4ade80',
    desc: 'Linh thảo cơ bản mọc cực nhanh, dùng luyện đan hồi máu.',
  },
  {
    id: 'seed_huyet_sam',
    name: 'Hạt Giống Huyết Sâm',
    cropId: 'crop_huyet_sam',
    cropName: 'Thiên Niên Huyết Sâm',
    rarity: 'uncommon',
    growSec: 55,
    seedPrice: 55,
    cropPrice: 95,
    icon: '🌺',
    color: '#f87171',
    desc: 'Rễ sâm đỏ rực giàu khí huyết, tăng thể phách & hồi sinh lực.',
  },
  {
    id: 'seed_tu_linh_hoa',
    name: 'Hạt Giống Tụ Linh Hoa',
    cropId: 'crop_tu_linh_hoa',
    cropName: 'Tụ Linh Hoa',
    rarity: 'rare',
    growSec: 75,
    seedPrice: 105,
    cropPrice: 180,
    icon: '💠',
    color: '#38bdf8',
    desc: 'Hấp thụ linh khí trời đất, nguyên liệu luyện đan tăng Linh Lực.',
  },
  {
    id: 'seed_long_viem_qua',
    name: 'Hạt Giống Long Viêm Quả',
    cropId: 'crop_long_viem_qua',
    cropName: 'Long Viêm Quả',
    rarity: 'epic',
    growSec: 60,
    seedPrice: 95,
    cropPrice: 260,
    icon: '🔥',
    color: '#fb923c',
    desc: 'Trái cây rực lửa, nguyên liệu rèn vũ khí hỏa hệ và nấu món cay.',
  },
  {
    id: 'seed_bang_tuyet_lien',
    name: 'Hạt Giống Băng Tuyết Liên',
    cropId: 'crop_bang_tuyet_lien',
    cropName: 'Băng Tuyết Liên',
    rarity: 'epic',
    growSec: 65,
    seedPrice: 105,
    cropPrice: 285,
    icon: '❄️',
    color: '#22d3ee',
    desc: 'Sen tuyết ngàn năm giúp tăng Trí Tuệ & giảm hồi chiêu.',
  },
  {
    id: 'seed_hon_don_lien',
    name: 'Hạt Giống Hỗn Độn Thanh Liên',
    cropId: 'crop_hon_don_lien',
    cropName: 'Hỗn Độn Thanh Liên',
    rarity: 'mythic',
    growSec: 90,
    seedPrice: 240,
    cropPrice: 720,
    icon: '🪷',
    color: '#e879f9',
    desc: 'Thần thảo khai thiên, luyện ra đan dược tăng vĩnh viễn chỉ số!',
  },
  // 4 Giống Cây Cổ Thụ (Cho cả Quả quý + Gỗ Linh Mộc để Rèn Vũ Khí & Cần Câu!)
  {
    id: 'seed_linh_moc_thu',
    name: 'Cây Giống Linh Mộc Thụ',
    cropId: 'crop_linh_moc_qua',
    cropName: 'Quả Linh Mộc',
    rarity: 'uncommon',
    growSec: 24,
    seedPrice: 25,
    cropPrice: 58,
    icon: '🌳',
    color: '#22c55e',
    isTree: true,
    woodDrop: 2,
    desc: 'Cây gỗ linh khí: thu hoạch cho Quả Linh Mộc + 2 Gỗ Linh Mộc rèn vũ khí & cần câu.',
  },
  {
    id: 'seed_bo_de_thu',
    name: 'Cây Giống Bồ Đề Cổ Thụ',
    cropId: 'crop_bo_de_qua',
    cropName: 'Trái Bồ Đề Ngộ Đạo',
    rarity: 'rare',
    growSec: 48,
    seedPrice: 80,
    cropPrice: 210,
    icon: '🌲',
    color: '#38bdf8',
    isTree: true,
    woodDrop: 3,
    desc: 'Cây cổ thụ trí tuệ: thu hoạch cho Trái Bồ Đề + 3 Gỗ Linh Mộc.',
  },
  {
    id: 'seed_hoang_kim_thu',
    name: 'Cây Giống Hoàng Kim Thần Thụ',
    cropId: 'crop_hoang_kim_qua',
    cropName: 'Quả Hoàng Kim',
    rarity: 'epic',
    growSec: 62,
    seedPrice: 140,
    cropPrice: 420,
    icon: '🌴',
    color: '#facc15',
    isTree: true,
    woodDrop: 2,
    desc: 'Cây vàng hiếm: Quả Hoàng Kim làm xúc tác rèn vũ khí hoặc bán Chợ Đen siêu lời + 2 Gỗ.',
  },
  {
    id: 'seed_huyet_long_thu',
    name: 'Cây Giống Huyết Long Cổ Thụ',
    cropId: 'crop_huyet_long_qua',
    cropName: 'Huyết Long Quả',
    rarity: 'legendary',
    growSec: 82,
    seedPrice: 220,
    cropPrice: 680,
    icon: '🎋',
    color: '#f43f5e',
    isTree: true,
    woodDrop: 4,
    desc: 'Cổ thụ huyết mạch rồng: cho Huyết Long Quả ép dòng Dị Năng + 4 Gỗ Linh Mộc.',
  },
];

export const SEED_MAP: Record<string, SeedDef> = Object.fromEntries(SEEDS.map((s) => [s.id, s]));

interface StaticItemDef {
  templateId: string;
  name: string;
  category: ItemInstance['category'];
  rarity: Rarity;
  icon: string;
  color: string;
  basePrice: number;
  weightKg?: number;
  description: string;
  effect?: ItemInstance['effect'];
}

export const STATIC_ITEMS: Record<string, StaticItemDef> = {
  // Consumables & Orbs
  pot_hp_small: {
    templateId: 'pot_hp_small',
    name: 'Hồi Huyết Đan (Sơ)',
    category: 'consumable',
    rarity: 'common',
    icon: '🧪',
    color: '#ef4444',
    basePrice: 38,
    description: 'Hồi phục ngay 140 HP.',
    effect: { healHp: 140 },
  },
  pot_mp_small: {
    templateId: 'pot_mp_small',
    name: 'Tụ Linh Đan (Sơ)',
    category: 'consumable',
    rarity: 'common',
    icon: '💧',
    color: '#38bdf8',
    basePrice: 38,
    description: 'Hồi phục ngay 90 MP.',
    effect: { healMp: 90 },
  },
  pot_dai_hoan: {
    templateId: 'pot_dai_hoan',
    name: 'Thập Toàn Đại Bổ Đan',
    category: 'consumable',
    rarity: 'epic',
    icon: '💊',
    color: '#f59e0b',
    basePrice: 240,
    description: 'Hồi 450 HP + 220 MP và tăng +18 ATK/INT trong 90 giây.',
    effect: { healHp: 450, healMp: 220, buffAtk: 18, buffDuration: 90000 },
  },
  pot_tay_tuy: {
    templateId: 'pot_tay_tuy',
    name: 'Hỗn Độn Tẩy Tủy Đan',
    category: 'consumable',
    rarity: 'mythic',
    icon: '🌟',
    color: '#f43f5e',
    basePrice: 480,
    description: 'Uống vào tăng vĩnh viễn +3 cho cả ATK, INT, VIT, LUK!',
    effect: { permStat: { atk: 3, int: 3, vit: 3, luk: 3 }, healHp: 300 },
  },
  orb_basic: {
    templateId: 'orb_basic',
    name: 'Ngự Thú Hoàn (Thường)',
    category: 'capture_orb',
    rarity: 'common',
    icon: '🔮',
    color: '#34d399',
    basePrice: 48,
    description: 'Dùng để bắt quái vật làm Linh Thú (khó bắt nếu quái còn nhiều máu).',
    effect: { capturePower: 0.05 },
  },
  orb_rare: {
    templateId: 'orb_rare',
    name: 'Khốn Yêu Cầu (Huyền)',
    category: 'capture_orb',
    rarity: 'rare',
    icon: '🟣',
    color: '#38bdf8',
    basePrice: 135,
    description: 'Bắt quái vật mạnh với +25% tỷ lệ thành công.',
    effect: { capturePower: 0.25 },
  },
  orb_epic: {
    templateId: 'orb_epic',
    name: 'Thần Thú Bảo Châu (Địa)',
    category: 'capture_orb',
    rarity: 'epic',
    icon: '🟠',
    color: '#c084fc',
    basePrice: 310,
    description: 'Chuyên dụng bắt Tinh Anh và Boss (+45% tỷ lệ bắt).',
    effect: { capturePower: 0.45 },
  },
  ticket_gacha: {
    templateId: 'ticket_gacha',
    name: 'Vé Quay Vạn Giới',
    category: 'ticket',
    rarity: 'legendary',
    icon: '🎫',
    color: '#ec4899',
    basePrice: 150,
    description: 'Vé quay Gacha Vạn Giới hoặc đổi tại Hệ Thống.',
  },

  // Materials
  mat_thao_duoc: {
    templateId: 'mat_thao_duoc',
    name: 'Dã Ngoại Thảo Dược',
    category: 'material',
    rarity: 'common',
    icon: '🌱',
    color: '#4ade80',
    basePrice: 14,
    description: 'Nguyên liệu luyện đan cơ bản.',
  },
  mat_quai_hach: {
    templateId: 'mat_quai_hach',
    name: 'Yêu Đan Tinh Hạch',
    category: 'material',
    rarity: 'uncommon',
    icon: '💎',
    color: '#38bdf8',
    basePrice: 32,
    description: 'Kết tinh năng lượng trong cơ thể quái vật, dùng rèn & xúc tác.',
  },
  mat_yeu_thu_nhuc: {
    templateId: 'mat_yeu_thu_nhuc',
    name: 'Yêu Thú Linh Nhục',
    category: 'material',
    rarity: 'common',
    icon: '🍖',
    color: '#fb7185',
    basePrice: 20,
    description: 'Thịt yêu thú giàu linh khí để nấu Mỹ Thực hoặc cho Linh Thú ăn.',
  },
  mat_huyen_thiet: {
    templateId: 'mat_huyen_thiet',
    name: 'Huyền Thiết Tinh Khoáng',
    category: 'material',
    rarity: 'rare',
    icon: '⛏️',
    color: '#94a3b8',
    basePrice: 48,
    description: 'Kim loại rắn chắc dùng rèn binh khí & giáp trụ.',
  },
  mat_hoa_tinh: {
    templateId: 'mat_hoa_tinh',
    name: 'Xích Diễm Hỏa Tinh',
    category: 'material',
    rarity: 'epic',
    icon: '🔥',
    color: '#f97316',
    basePrice: 85,
    description: 'Khoáng tinh nóng rực vùng núi lửa, xúc tác cực phẩm.',
  },
  mat_bang_tam: {
    templateId: 'mat_bang_tam',
    name: 'Vạn Niên Băng Tâm',
    category: 'material',
    rarity: 'epic',
    icon: '🧊',
    color: '#22d3ee',
    basePrice: 90,
    description: 'Băng ngọc không tan, tăng trí tuệ và xuyên giáp khi rèn.',
  },
  mat_linh_ngoc: {
    templateId: 'mat_linh_ngoc',
    name: 'Thái Cổ Linh Ngọc',
    category: 'material',
    rarity: 'legendary',
    icon: '💠',
    color: '#f59e0b',
    basePrice: 175,
    description: 'Bảo ngọc hiếm chứa đạo vận, dùng chế tạo Thần Khí.',
  },
  mat_hu_khong_tinh: {
    templateId: 'mat_hu_khong_tinh',
    name: 'Hư Không Tinh Thạch',
    category: 'material',
    rarity: 'legendary',
    icon: '🌌',
    color: '#c084fc',
    basePrice: 210,
    description: 'Tinh thạch Bí Cảnh ép dòng Dị Năng.',
  },
  mat_ngo_dao: {
    templateId: 'mat_ngo_dao',
    name: 'Đá Ngộ Đạo',
    category: 'material',
    rarity: 'rare',
    icon: '💠',
    color: '#38bdf8',
    basePrice: 95,
    description: 'Tăng +45 thuần thục & tiến hóa kỹ năng F→SSS.',
  },
  mat_linh_moc: {
    templateId: 'mat_linh_moc',
    name: 'Gỗ Linh Mộc',
    category: 'material',
    rarity: 'uncommon',
    icon: '🪵',
    color: '#4ade80',
    basePrice: 36,
    description: 'Thu được khi trồng Cây Cổ Thụ. Dùng để rèn vũ khí, đóng cán cung/trượng & nâng cấp cần câu.',
  },
  mat_vay_long_ngu: {
    templateId: 'mat_vay_long_ngu',
    name: 'Vảy Long Ngư',
    category: 'material',
    rarity: 'epic',
    icon: '🐉',
    color: '#06b6d4',
    basePrice: 145,
    description: 'Vảy cá long tộc câu từ biển sâu. Xúc tác cực phẩm ép chỉ số khi rèn vũ khí!',
  },
  mat_nuoc_suoi: {
    templateId: 'mat_nuoc_suoi',
    name: 'Nước Suối Linh Tuyền',
    category: 'material',
    rarity: 'common',
    icon: '💧',
    color: '#38bdf8',
    basePrice: 10,
    description: 'Nguồn nước tinh khiết thu từ suối hoang dã, thiết yếu để pha chế dược thủy & giải khát.',
  },
  mat_doc_thao: {
    templateId: 'mat_doc_thao',
    name: 'Hắc Độc Thảo',
    category: 'material',
    rarity: 'uncommon',
    icon: '🥀',
    color: '#a3e635',
    basePrice: 28,
    description: 'Mọc ở đầm lầy độc, dùng lấy độc trị độc để điều chế Thuốc Giải Độc & Bách Độc Đan.',
  },
  mat_ma_huyet: {
    templateId: 'mat_ma_huyet',
    name: 'Tinh Huyết Ma Tộc',
    category: 'material',
    rarity: 'epic',
    icon: '🩸',
    color: '#ef4444',
    basePrice: 135,
    description: 'Tinh huyết đậm đặc rớt tại Ma Giới, dùng luyện Phá Cảnh Thần Đan.',
  },
  mat_tien_lo: {
    templateId: 'mat_tien_lo',
    name: 'Cam Lộ Thiên Giới',
    category: 'material',
    rarity: 'legendary',
    icon: '✨',
    color: '#fde047',
    basePrice: 185,
    description: 'Giọt sương thần thánh tại Cửu Trọng Thiên, luyện Kim Đan Cửu Chuyển.',
  },

  // Survival & Alchemy Potions / Pills
  pot_hp_medium: {
    templateId: 'pot_hp_medium',
    name: 'Dược Thủy Hồi Huyết Trung',
    category: 'consumable',
    rarity: 'rare',
    icon: '🩸',
    color: '#fb7185',
    basePrice: 85,
    description: 'Hồi ngay +260 HP khi giao tranh sinh tử.',
    effect: { healHp: 260 },
  },
  pot_mp_medium: {
    templateId: 'pot_mp_medium',
    name: 'Dược Thủy Hồi Pháp Trung',
    category: 'consumable',
    rarity: 'rare',
    icon: '🔷',
    color: '#38bdf8',
    basePrice: 92,
    description: 'Hồi ngay +150 MP & +30 Thể Lực.',
    effect: { healMp: 150, restoreStamina: 30 },
  },
  pot_mp_large: {
    templateId: 'pot_mp_large',
    name: 'Tinh Hoa Hồi Linh Đại',
    category: 'consumable',
    rarity: 'epic',
    icon: '💠',
    color: '#60a5fa',
    basePrice: 210,
    description: 'Hồi ngay +340 MP & +60 Thể Lực để tung chiêu liên hoàn.',
    effect: { healMp: 340, restoreStamina: 60 },
  },
  pot_detox: {
    templateId: 'pot_detox',
    name: 'Thuốc Giải Độc & Tẩy Chướng',
    category: 'consumable',
    rarity: 'uncommon',
    icon: '🧪',
    color: '#4ade80',
    basePrice: 68,
    description: 'Xóa sạch Độc, Thiêu Đốt, Hàn Băng, Chảy Máu & Ma Khí, hồi +40 HP.',
    effect: { cureAilments: true, healHp: 40 },
  },
  food_ration: {
    templateId: 'food_ration',
    name: 'Lương Khô Hành Quân',
    category: 'consumable',
    rarity: 'common',
    icon: '🥖',
    color: '#f59e0b',
    basePrice: 36,
    description: 'Hồi +55 No & +30 HP khi thám hiểm xa thành trì.',
    effect: { restoreHunger: 55, healHp: 30 },
  },
  water_flask: {
    templateId: 'water_flask',
    name: 'Bình Linh Tuyền Tinh Khiết',
    category: 'consumable',
    rarity: 'uncommon',
    icon: '🫙',
    color: '#22d3ee',
    basePrice: 40,
    description: 'Hồi +65 Khát & +40 MP.',
    effect: { restoreThirst: 65, healMp: 40 },
  },
  pill_tu_khi: {
    templateId: 'pill_tu_khi',
    name: 'Tụ Khí Đan',
    category: 'pill',
    rarity: 'rare',
    icon: '🔵',
    color: '#38bdf8',
    basePrice: 95,
    description: 'Hồi +180 MP & nhận buff +7 MP/s liên tục trong 90 giây.',
    effect: { healMp: 180, mpRegenBonus: 7, buffDuration: 90000 },
  },
  pill_tich_coc: {
    templateId: 'pill_tich_coc',
    name: 'Tịch Cốc Đan',
    category: 'pill',
    rarity: 'epic',
    icon: '🟢',
    color: '#4ade80',
    basePrice: 130,
    description: 'Hồi 100% No & Khát cùng +120 HP & +120 MP.',
    effect: { restoreHunger: 100, restoreThirst: 100, healHp: 120, healMp: 120 },
  },
  pill_bach_doc: {
    templateId: 'pill_bach_doc',
    name: 'Bách Độc Bất Xâm Đan',
    category: 'pill',
    rarity: 'epic',
    icon: '🟣',
    color: '#c084fc',
    basePrice: 155,
    description: 'Giải sạch mọi trạng thái xấu và miễn nhiễm Độc/Cháy/Băng/Ma Khí 180 giây!',
    effect: { cureAilments: true, immuneAilmentsSec: 180, healHp: 140 },
  },
  pill_kim_dan: {
    templateId: 'pill_kim_dan',
    name: 'Kim Đan Cửu Chuyển',
    category: 'pill',
    rarity: 'legendary',
    icon: '🟡',
    color: '#facc15',
    basePrice: 320,
    description: 'Hồi +520 HP/MP và tăng vĩnh viễn +2 Trí Tuệ, +2 Linh Lực!',
    effect: { healHp: 520, healMp: 520, permStat: { int: 2, spi: 2 } },
  },
  pill_pha_canh: {
    templateId: 'pill_pha_canh',
    name: 'Phá Cảnh Thần Đan',
    category: 'pill',
    rarity: 'mythic',
    icon: '🌟',
    color: '#fde047',
    basePrice: 480,
    description: 'Cộng ngay +350 EXP và tăng vĩnh viễn +3 Công Kích, +3 Thể Phách!',
    effect: { expGrant: 350, permStat: { atk: 3, vit: 3 } },
  },

  // Fishing Baits
  bait_worm: {
    templateId: 'bait_worm',
    name: 'Mồi Giun Linh Khí',
    category: 'bait',
    rarity: 'common',
    icon: '🪱',
    color: '#94a3b8',
    basePrice: 12,
    description: 'Mồi câu cơ bản (+4 May Mắn khi câu cá).',
  },
  bait_herb: {
    templateId: 'bait_herb',
    name: 'Mồi Thảo Dược Thơm',
    category: 'bait',
    rarity: 'uncommon',
    icon: '🌿',
    color: '#4ade80',
    basePrice: 35,
    description: 'Mồi câu thơm thu hút cá C–B (+14 May Mắn, +15% Cân Nặng).',
  },
  bait_meat: {
    templateId: 'bait_meat',
    name: 'Mồi Yêu Thú Thịt Tươi',
    category: 'bait',
    rarity: 'rare',
    icon: '🥩',
    color: '#fb7185',
    basePrice: 75,
    description: 'Dùng săn cá săn mồi B–S (+26 May Mắn, +32% Cân Nặng).',
  },
  bait_golden: {
    templateId: 'bait_golden',
    name: 'Mồi Hoàng Kim Long Vương',
    category: 'bait',
    rarity: 'legendary',
    icon: '✨',
    color: '#fde047',
    basePrice: 170,
    description: 'Thần mồi câu Giao Long & Côn Bằng SSS (+45 May Mắn, +60% Cân Nặng).',
  },

  // Reusable Fishing Lures (Durability-based, predatory fish attraction)
  lure_spoon: {
    templateId: 'lure_spoon',
    name: 'Mồi Lure Thìa Đồng',
    category: 'lure',
    rarity: 'uncommon',
    icon: '🥄',
    color: '#d4a853',
    basePrice: 90,
    description: 'Lure kim loại tái sử dụng 18 lần, thu hút cá săn mồi nhỏ (+10 LUK, +45% cá săn mồi).',
  },
  lure_minnow: {
    templateId: 'lure_minnow',
    name: 'Mồi Lure Cá Sắt (Minnow)',
    category: 'lure',
    rarity: 'rare',
    icon: '🪝',
    color: '#38bdf8',
    basePrice: 210,
    description: 'Mồi giả lặn lửng tái sử dụng 25 lần (+22 LUK, +75% cá săn mồi).',
  },
  lure_crank: {
    templateId: 'lure_crank',
    name: 'Mồi Lure Huyền Thiết',
    category: 'lure',
    rarity: 'epic',
    icon: '⚙️',
    color: '#c084fc',
    basePrice: 460,
    description: 'Lure lặn sâu tái sử dụng 32 lần (+38 LUK, +110% cá săn mồi).',
  },
  lure_dragon: {
    templateId: 'lure_dragon',
    name: 'Mồi Lure Long Lân',
    category: 'lure',
    rarity: 'mythic',
    icon: '🐲',
    color: '#fde047',
    basePrice: 980,
    description: 'Lure vảy giao long tái sử dụng 45 lần (+60 LUK, +160% cá săn mồi).',
  },

  // Pet Foods
  pet_kibble: {
    templateId: 'pet_kibble',
    name: 'Lương Khô Linh Thú',
    category: 'consumable',
    rarity: 'common',
    icon: '🦴',
    color: '#d4a853',
    basePrice: 18,
    description: 'Thức ăn khô cho Linh Thú: +35 Độ no, +25 EXP, +5 Thân thiện.',
  },
  pet_elixir_treat: {
    templateId: 'pet_elixir_treat',
    name: 'Linh Đan Dưỡng Thú',
    category: 'consumable',
    rarity: 'rare',
    icon: '🍡',
    color: '#3ea875',
    basePrice: 75,
    description: 'Đan dược thượng hạng cho Linh Thú: +80 Độ no, +110 EXP, +15 Thân thiện, hồi 100% HP.',
  },

  // 7 Ranked Treasure Chests (F -> SSS)
  chest_F: {
    templateId: 'chest_F',
    name: 'Rương Báu Cấp F',
    category: 'chest',
    rarity: 'common',
    icon: '🧰',
    color: RANK_META.F.color,
    basePrice: 60,
    description: 'Mở nhận Linh Thạch, Đan & Trang bị F–D.',
    effect: { chestRank: 'F' },
  },
  chest_D: {
    templateId: 'chest_D',
    name: 'Rương Báu Cấp D',
    category: 'chest',
    rarity: 'uncommon',
    icon: '🧰',
    color: RANK_META.D.color,
    basePrice: 120,
    description: 'Mở nhận Linh Thạch, Đá Ngộ Đạo & Trang bị D–C.',
    effect: { chestRank: 'D' },
  },
  chest_C: {
    templateId: 'chest_C',
    name: 'Rương Báu Cấp C',
    category: 'chest',
    rarity: 'rare',
    icon: '🎁',
    color: RANK_META.C.color,
    basePrice: 240,
    description: 'Mở nhận Trang bị C–B, Đá Ngộ Đạo & Vé Gacha.',
    effect: { chestRank: 'C' },
  },
  chest_B: {
    templateId: 'chest_B',
    name: 'Rương Báu Cấp B',
    category: 'chest',
    rarity: 'epic',
    icon: '🎁',
    color: RANK_META.B.color,
    basePrice: 420,
    description: 'Mở nhận Trang bị B–A, Ngọc & Bí Kíp kỹ năng.',
    effect: { chestRank: 'B' },
  },
  chest_A: {
    templateId: 'chest_A',
    name: 'Rương Báu Cấp A',
    category: 'chest',
    rarity: 'legendary',
    icon: '👑',
    color: RANK_META.A.color,
    basePrice: 750,
    description: 'Mở nhận Trang bị A–S, Tẩy Tủy Đan & Bí Kíp.',
    effect: { chestRank: 'A' },
  },
  chest_S: {
    templateId: 'chest_S',
    name: 'Rương Báu Cấp S',
    category: 'chest',
    rarity: 'legendary',
    icon: '👑',
    color: RANK_META.S.color,
    basePrice: 1300,
    description: 'Mở nhận Trang bị S–SSS, Đá Ngộ Đạo & Chỉ Số Vĩnh Viễn.',
    effect: { chestRank: 'S' },
  },
  chest_SSS: {
    templateId: 'chest_SSS',
    name: 'Thần Tàng Cấp SSS',
    category: 'chest',
    rarity: 'mythic',
    icon: '💎',
    color: RANK_META.SSS.color,
    basePrice: 2500,
    description: 'Chắc chắn ra Trang bị SSS + Điểm Chỉ Số Vĩnh Viễn!',
    effect: { chestRank: 'SSS' },
  },

  // Dishes
  dish_thit_nuong: {
    templateId: 'dish_thit_nuong',
    name: 'Yêu Thú Xiên Nướng Mật Thảo',
    category: 'dish',
    rarity: 'uncommon',
    icon: '🍢',
    color: '#fb923c',
    basePrice: 55,
    description: 'Hồi 260 HP và tăng +15 ATK, +15 Tốc Chạy trong 2 phút.',
    effect: { healHp: 260, buffAtk: 15, buffSpeed: 15, buffDuration: 120000 },
  },
  dish_canh_sam: {
    templateId: 'dish_canh_sam',
    name: 'Canh Huyết Sâm Hầm Đuôi Rồng',
    category: 'dish',
    rarity: 'epic',
    icon: '🍲',
    color: '#f43f5e',
    basePrice: 165,
    description: 'Hồi 500 HP + 250 MP và tăng +25 DEF, +22 ATK trong 3 phút.',
    effect: { healHp: 500, healMp: 250, buffAtk: 22, buffDef: 25, buffDuration: 180000 },
  },
  dish_tra_bang: {
    templateId: 'dish_tra_bang',
    name: 'Trà Sen Băng Tuyết Thanh Tâm',
    category: 'dish',
    rarity: 'rare',
    icon: '🍵',
    color: '#22d3ee',
    basePrice: 110,
    description: 'Hồi 300 MP và tăng +25 Tốc Chạy +8% Bạo Kích trong 3 phút.',
    effect: { healMp: 300, buffSpeed: 25, buffDuration: 180000 },
  },
  dish_ca_nuong_linh: {
    templateId: 'dish_ca_nuong_linh',
    name: 'Cá Chép Linh Khí Nướng Mỡ Hành',
    category: 'dish',
    rarity: 'uncommon',
    icon: '🐟',
    color: '#34d399',
    basePrice: 75,
    description: 'Hồi 340 HP + 160 MP và tăng +18 ATK trong 2 phút.',
    effect: { healHp: 340, healMp: 160, buffAtk: 18, buffDuration: 120000 },
  },
  dish_lau_long_ngu: {
    templateId: 'dish_lau_long_ngu',
    name: 'Lẩu Vảy Long Ngư Bồi Nguyên',
    category: 'dish',
    rarity: 'legendary',
    icon: '🥘',
    color: '#06b6d4',
    basePrice: 290,
    description: 'Hồi 700 HP + 380 MP và tăng +38 ATK, +30 DEF trong 4 phút.',
    effect: { healHp: 700, healMp: 380, buffAtk: 38, buffDef: 30, buffDuration: 240000 },
  },

  // === BẢO VẬT HỘ MỆNH & HỒI SINH (1 MẠNG SỐNG) ===
  art_substitute_talisman: {
    templateId: 'art_substitute_talisman',
    name: 'Bùa Thế Mạng Thần Mộc',
    category: 'artifact',
    rarity: 'rare',
    icon: '🧿',
    color: '#38bdf8',
    basePrice: 260,
    description: '[Hộ Mệnh Cận Tử] Tự động vỡ thay thế khi HP ≤ 20%, hồi 45% HP & miễn thương 3.5 giây!',
    effect: { nearDeathTriggerPct: 0.2, nearDeathHealPct: 0.45, invulnSec: 3.5 },
  },
  art_lotus_ward: {
    templateId: 'art_lotus_ward',
    name: 'Thanh Liên Hộ Tâm Ngọc',
    category: 'artifact',
    rarity: 'epic',
    icon: '🪷',
    color: '#34d399',
    basePrice: 680,
    description: '[Hộ Mệnh Cận Tử] Khi HP ≤ 25%, lập tức hồi 65% HP, hồi 50% MP & kết giới bất tử 4.5 giây!',
    effect: { nearDeathTriggerPct: 0.25, nearDeathHealPct: 0.65, invulnSec: 4.5 },
  },
  art_blood_jade: {
    templateId: 'art_blood_jade',
    name: 'Huyết Ngọc Bất Diệt Ấn',
    category: 'artifact',
    rarity: 'legendary',
    icon: '🩸',
    color: '#f43f5e',
    basePrice: 1100,
    description: '[Hộ Mệnh Cận Tử] Khi HP ≤ 22%, hồi 80% HP & kích hoạt 5 giây Vô Địch Kim Thân!',
    effect: { nearDeathTriggerPct: 0.22, nearDeathHealPct: 0.8, invulnSec: 5.0 },
  },
  art_revive_doll: {
    templateId: 'art_revive_doll',
    name: 'Con Rối Thế Thân (Hồi Sinh)',
    category: 'artifact',
    rarity: 'epic',
    icon: '🎎',
    color: '#c084fc',
    basePrice: 520,
    description: '[HỒI SINH] Khi HP chạm 0 (chết), tự hủy con rối để hồi sinh với 60% HP/MP & 4 giây bất tử!',
    effect: { reviveHpPct: 0.6, invulnSec: 4.0 },
  },
  art_phoenix_feather: {
    templateId: 'art_phoenix_feather',
    name: 'Phượng Hoàng Niết Bàn Vũ',
    category: 'artifact',
    rarity: 'legendary',
    icon: '🪶',
    color: '#fb923c',
    basePrice: 1450,
    description: '[HỒI SINH] Khi tử vong, Niết Bàn Trùng Sinh ngay lập tức với 85% HP/MP & 5 giây bất tử!',
    effect: { reviveHpPct: 0.85, invulnSec: 5.0 },
  },
  art_nine_turn_soul: {
    templateId: 'art_nine_turn_soul',
    name: 'Cửu Chuyển Hồi Hồn Châu (SSS)',
    category: 'artifact',
    rarity: 'mythic',
    icon: '🔮',
    color: '#fde047',
    basePrice: 2600,
    description: '[HỒI SINH CHÍ TÔN] Đảo ngược sinh tử khi chết: hồi 100% HP/MP & 6 giây Vô Địch!',
    effect: { reviveHpPct: 1.0, invulnSec: 6.0 },
  },

  // === CÔNG CỤ & BÍ KÍP MỞ KHÓA KỸ NĂNG ĐỜI SỐNG ===
  tool_fishing_rod: {
    templateId: 'tool_fishing_rod',
    name: 'Cần Câu Trúc Tân Thủ',
    category: 'tool',
    rarity: 'uncommon',
    icon: '🎣',
    color: '#38bdf8',
    basePrice: 60,
    description: 'Cần câu cơ bản. Sở hữu trong túi sẽ mở khóa tính năng Câu Cá [N] tại bờ hồ và biển.',
  },
  tool_smith_hammer: {
    templateId: 'tool_smith_hammer',
    name: 'Búa Rèn & Đồ Phổ Đúc Binh',
    category: 'tool',
    rarity: 'uncommon',
    icon: '⚒️',
    color: '#fb923c',
    basePrice: 80,
    description: 'Công cụ & bí kíp rèn cơ bản. Sở hữu trong túi sẽ mở khóa Lò Rèn Vũ Khí & Cường Hóa trong Chế Tạo [K].',
  },
  tool_alchemy_cauldron: {
    templateId: 'tool_alchemy_cauldron',
    name: 'Đan Đỉnh & Dược Điển Sơ Cấp',
    category: 'tool',
    rarity: 'uncommon',
    icon: '⚗️',
    color: '#34d399',
    basePrice: 75,
    description: 'Lò luyện đan nhập môn. Sở hữu trong túi sẽ mở khóa Luyện Đan, Chế Dược & Nấu Ăn trong Chế Tạo [K].',
  },
  tool_farm_hoe: {
    templateId: 'tool_farm_hoe',
    name: 'Cuốc Linh Điền & Nông Thư',
    category: 'tool',
    rarity: 'uncommon',
    icon: '🌾',
    color: '#84cc16',
    basePrice: 65,
    description: 'Nông cụ khai khẩn đất linh. Sở hữu trong túi sẽ mở khóa Linh Điền [G] để gieo trồng thảo dược & cổ thụ.',
  },
  book_appraisal: {
    templateId: 'book_appraisal',
    name: 'Bí Kíp: Thẩm Định Chi Nhãn',
    category: 'tool',
    rarity: 'rare',
    icon: '👁️',
    color: '#38bdf8',
    basePrice: 120,
    description:
      'Bí kíp kỹ năng Thẩm Định. Sở hữu trong túi sẽ mở khóa nút Kỹ Năng Thẩm Định [Tab] để soi chỉ số, cấp bậc và phần thưởng của quái vật.',
  },

  // === VẬT PHẨM SINH TỒN THỦ CÔNG (PROJECT ZOMBOID STYLE) ===
  bandage_cloth: {
    templateId: 'bandage_cloth',
    name: 'Vải Băng Sạch',
    category: 'consumable',
    rarity: 'common',
    icon: '🩹',
    color: '#f5f2eb',
    basePrice: 18,
    weightKg: 0.15,
    description: 'Băng bó thủ công để cầm máu vết thương (-40 độ chảy máu, giảm đau & bảo vệ vết thương 90s).',
    effect: { reduceBleed: 40, reducePain: 12, healHp: 25 },
  },
  alcohol_antiseptic: {
    templateId: 'alcohol_antiseptic',
    name: 'Rượu Thuốc Sát Trùng',
    category: 'consumable',
    rarity: 'common',
    icon: '🧴',
    color: '#60a5fa',
    basePrice: 28,
    weightKg: 0.35,
    description: 'Rửa vết thương nhiễm trùng (-65 độ nhiễm trùng, ngừa hoại tử).',
    effect: { cureInfection: true, healHp: 15 },
  },
  splint_wood: {
    templateId: 'splint_wood',
    name: 'Nẹp Gỗ Cố Định',
    category: 'consumable',
    rarity: 'uncommon',
    icon: '🪵',
    color: '#d97706',
    basePrice: 34,
    weightKg: 0.6,
    description: 'Nẹp giữ xương khi bị chấn thương nặng hoặc đau khớp, phục hồi tốc độ di chuyển.',
    effect: { cureFracture: true, reducePain: 30 },
  },
  raw_water_flask: {
    templateId: 'raw_water_flask',
    name: 'Nước Suối Chưa Đun',
    category: 'consumable',
    rarity: 'common',
    icon: '🫗',
    color: '#93c5fd',
    basePrice: 6,
    weightKg: 0.5,
    description: 'Nước múc trực tiếp từ suối/hồ. Nên đun sôi cạnh Lửa Trại trước khi uống để tránh nhiễm khuẩn!',
    effect: { restoreThirst: 28 },
  },
  firewood_bundle: {
    templateId: 'firewood_bundle',
    name: 'Bó Củi Khô & Đá Lửa',
    category: 'material',
    rarity: 'common',
    icon: '🪵',
    color: '#f59e0b',
    basePrice: 14,
    weightKg: 1.2,
    description: 'Đốt lửa trại dã chiến thủ công để sưởi ấm, đun sôi nước và nướng chín thịt.',
  },
  cooked_meat: {
    templateId: 'cooked_meat',
    name: 'Thịt Nướng Nóng Hổi',
    category: 'consumable',
    rarity: 'uncommon',
    icon: '🍖',
    color: '#fb923c',
    basePrice: 36,
    weightKg: 0.4,
    description: 'Thịt yêu thú đã nướng chín kỹ trên lửa trại. Ăn thủ công hồi 48 Độ no và 60 HP.',
    effect: { restoreHunger: 48, healHp: 60, restoreStamina: 18 },
  },
};

export const STARTER_TOOL_IDS = [
  'tool_fishing_rod',
  'tool_smith_hammer',
  'tool_alchemy_cauldron',
  'tool_farm_hoe',
  'book_appraisal',
] as const;

export const LIFE_ARTIFACT_IDS = [
  'art_substitute_talisman',
  'art_lotus_ward',
  'art_blood_jade',
  'art_revive_doll',
  'art_phoenix_feather',
  'art_nine_turn_soul',
] as const;

// Also register seeds and crops into STATIC_ITEMS lookup
for (const s of SEEDS) {
  STATIC_ITEMS[s.id] = {
    templateId: s.id,
    name: s.name,
    category: 'seed',
    rarity: s.rarity,
    icon: s.icon,
    color: s.color,
    basePrice: s.seedPrice,
    description: `${s.desc} (Thời gian lớn: ${s.growSec}s)`,
    effect: { seedId: s.id },
  };
  STATIC_ITEMS[s.cropId] = {
    templateId: s.cropId,
    name: s.cropName,
    category: 'crop',
    rarity: s.rarity,
    icon: s.icon,
    color: s.color,
    basePrice: s.cropPrice,
    description: `Nông sản thu hoạch từ Linh Điền. Dùng để bán, luyện đan, nấu ăn hoặc cường hóa.`,
  };
}

// Register integrated World Maps into STATIC_ITEMS
for (const wm of WORLD_MAP_ITEMS) {
  STATIC_ITEMS[wm.id] = {
    templateId: wm.id,
    name: wm.name,
    category: 'map',
    rarity: rankToLegacyRarity(wm.rank),
    icon: wm.icon,
    color: wm.color,
    basePrice: wm.price,
    description: wm.desc,
    effect:
      wm.zone === 'treasure'
        ? { treasureMap: true }
        : { unlockMapZone: wm.zone },
  };
}

// Register Regional Entry Passes into STATIC_ITEMS
for (const p of PASS_ITEMS) {
  STATIC_ITEMS[p.id] = {
    templateId: p.id,
    name: p.name,
    category: 'pass',
    rarity: rankToLegacyRarity(p.rank),
    icon: p.icon,
    color: p.color,
    basePrice: p.price,
    description: p.desc,
  };
}

export function createStaticItem(templateId: string, quantity = 1): ItemInstance {
  const def = STATIC_ITEMS[templateId] ?? STATIC_ITEMS.pot_hp_small;
  const rank = def.effect?.chestRank ?? toRankTier(def.rarity);
  return {
    uid: `itm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    templateId: def.templateId,
    name: def.name,
    category: def.category,
    rarity: def.rarity,
    rank,
    quantity,
    icon: def.icon,
    color: def.color,
    basePrice: def.basePrice,
    weightKg: def.weightKg,
    description: def.description,
    effect: def.effect ? { ...def.effect } : undefined,
  };
}

const WEAPON_TEMPLATES: Array<{ name: string; style: WeaponStyle; icon: string }> = [
  { name: 'Thanh Phong Kiếm', style: 'melee', icon: '⚔️' },
  { name: 'Trọng Phủ Phá Thiên', style: 'melee', icon: '🪓' },
  { name: 'Linh Tiêu Pháp Trượng', style: 'ranged', icon: '🪄' },
  { name: 'Phi Vũ Thần Cung', style: 'spread', icon: '🏹' },
  { name: 'Hắc Khoa Kỹ Laser Thương', style: 'beam', icon: '🔫' },
  { name: 'Vạn Hồn Phiên', style: 'ranged', icon: '🏮' },
  { name: 'Hỗn Độn Song Đao', style: 'melee', icon: '🗡️' },
];

const SLOT_TEMPLATES: Record<Exclude<EquipSlot, 'weapon'>, Array<{ name: string; icon: string }>> = {
  offhand: [
    { name: 'Bát Quái Linh Thuẫn', icon: '🛡️' },
    { name: 'Thiên Cơ Ngọc Bội', icon: '🧿' },
    { name: 'Cổ Kiếm Vỏ Bọc', icon: '📜' },
  ],
  armor: [
    { name: 'Huyền Thiết Chiến Giáp', icon: '🦺' },
    { name: 'Thanh Vân Đạo Bào', icon: '👘' },
    { name: 'Long Lân Hộ Giáp', icon: '🥋' },
  ],
  helm: [
    { name: 'Tử Kim Quan Miện', icon: '👑' },
    { name: 'Tinh Thần Mũ Giáp', icon: '🪖' },
  ],
  boots: [
    { name: 'Lăng Ba Thần Ngoa', icon: '🥾' },
    { name: 'Tật Phong Chiến Hài', icon: '👢' },
  ],
  accessory: [
    { name: 'Trữ Vật Giới Chỉ', icon: '💍' },
    { name: 'Hỗn Độn Hộ Tâm Kính', icon: '🔮' },
    { name: 'Dép Lào Hồng Mông', icon: '🩴' },
  ],
};

const RARITY_PREFIX: Record<Rarity, string[]> = {
  common: ['Phàm Thiết', 'Cơ Bản', 'Mộc Mạc'],
  uncommon: ['Linh Khí', 'Thanh Phong', 'Tinh Luyện'],
  rare: ['Huyền Ảnh', 'Tinh Vân', 'Lôi Động'],
  epic: ['Địa Sát', 'Thiên Huyền', 'Tử Tiêu'],
  legendary: ['Thái Cổ', 'Cửu Thiên', 'Hoang Cổ'],
  mythic: ['Hồng Mông', 'Sáng Thế', 'Vô Thượng'],
};

const AFFIX_POOL: Array<{
  id: string;
  make: (power: number) => Affix;
}> = [
  ...STAT_KEYS.map((stat: StatKey) => ({
    id: `stat_${stat}`,
    make: (power: number): Affix => {
      const val = Math.max(2, Math.round(power * 0.22 + Math.random() * 5));
      return {
        id: `af_${stat}`,
        label: `+${val} ${STAT_META[stat].short}`,
        stat,
        value: val,
      };
    },
  })),
  {
    id: 'crit_rate',
    make: (power) => {
      const val = Number((0.03 + Math.min(0.14, power * 0.0015)).toFixed(3));
      return { id: 'af_crit', label: `+${Math.round(val * 100)}% Bạo Kích`, derivedKey: 'critRate', value: val };
    },
  },
  {
    id: 'lifesteal',
    make: (power) => {
      const val = Number((0.02 + Math.min(0.08, power * 0.001)).toFixed(3));
      return { id: 'af_ls', label: `+${Math.round(val * 100)}% Hút Máu`, derivedKey: 'lifesteal', value: val };
    },
  },
  {
    id: 'reflect',
    make: (power) => {
      const val = Number((0.06 + Math.min(0.22, power * 0.0025)).toFixed(3));
      return { id: 'af_ref', label: `+${Math.round(val * 100)}% Phản Sát Thương`, derivedKey: 'reflectPct', value: val };
    },
  },
  {
    id: 'pet_power',
    make: (power) => {
      const val = Number((0.08 + Math.min(0.35, power * 0.0035)).toFixed(3));
      return { id: 'af_pet', label: `+${Math.round(val * 100)}% Sức Mạnh Linh Thú`, derivedKey: 'petPowerMult', value: val };
    },
  },
  {
    id: 'int_to_atk',
    make: () => ({
      id: 'af_i2a',
      label: 'Dị Năng: Chuyển 45% INT thành Công Vật Lý',
      derivedKey: 'intToPhysAtk',
      value: 0.45,
    }),
  },
  {
    id: 'def_to_atk',
    make: () => ({
      id: 'af_d2a',
      label: 'Dị Năng: Chuyển 55% DEF thành Công Vật Lý',
      derivedKey: 'defToPhysAtk',
      value: 0.55,
    }),
  },
  {
    id: 'pet_luk',
    make: () => ({
      id: 'af_pluk',
      label: 'Dị Năng: Linh Thú kế thừa Khí Vận chủ nhân',
      derivedKey: 'petInheritsLuk',
      value: 1,
    }),
  },
];

export function rollRarity(lukBonus = 0, tierBoost = 0): Rarity {
  const r = Math.random() * 100 - Math.min(25, lukBonus * 0.35);
  let idx = 0;
  if (r < 2.5) idx = 5;
  else if (r < 9) idx = 4;
  else if (r < 22) idx = 3;
  else if (r < 45) idx = 2;
  else if (r < 72) idx = 1;
  else idx = 0;

  idx = Math.min(RARITY_ORDER.length - 1, idx + tierBoost);
  return RARITY_ORDER[idx];
}

export function generateRandomEquipment(opts?: {
  level?: number;
  slot?: EquipSlot;
  weaponStyle?: WeaponStyle;
  rarity?: Rarity;
  rank?: RankTier;
  luk?: number;
  catalystTemplateId?: string;
}): ItemInstance {
  const level = Math.max(1, opts?.level ?? 1);
  const slots: EquipSlot[] = ['weapon', 'offhand', 'armor', 'helm', 'boots', 'accessory'];
  const slot = opts?.slot ?? slots[Math.floor(Math.random() * slots.length)];
  const rank: RankTier =
    opts?.rank ?? (opts?.rarity ? toRankTier(opts.rarity) : rollRankTier(opts?.luk ?? 10));
  const rarity = opts?.rarity ?? rankToLegacyRarity(rank);
  const rankIdx = RANK_ORDER.indexOf(rank);
  const rarityIdx = RARITY_ORDER.indexOf(rarity);

  const rankMult = RANK_META[rank].powerMult;
  const basePower = Math.round((10 + level * 4.5) * rankMult);

  let name = '';
  let icon = '⚔️';
  let weaponStyle: WeaponStyle | undefined;

  const prefixList = RARITY_PREFIX[rarity];
  const prefix = prefixList[Math.floor(Math.random() * prefixList.length)];

  if (slot === 'weapon') {
    const filteredWeapons = opts?.weaponStyle
      ? WEAPON_TEMPLATES.filter((t) => t.style === opts.weaponStyle)
      : WEAPON_TEMPLATES;
    const wPool = filteredWeapons.length > 0 ? filteredWeapons : WEAPON_TEMPLATES;
    const w = wPool[Math.floor(Math.random() * wPool.length)];
    name = `${prefix} ${w.name}`;
    icon = w.icon;
    weaponStyle = w.style;
  } else {
    const list = SLOT_TEMPLATES[slot];
    const picked = list[Math.floor(Math.random() * list.length)];
    name = `${prefix} ${picked.name}`;
    icon = picked.icon;
  }

  const affixCount = Math.min(4, 1 + Math.floor((rankIdx + 1) / 2) + (rank === 'SSS' ? 1 : 0));
  const affixes: Affix[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < affixCount; i++) {
    const entry = AFFIX_POOL[Math.floor(Math.random() * AFFIX_POOL.length)];
    if (usedIds.has(entry.id)) continue;
    usedIds.add(entry.id);
    affixes.push(entry.make(basePower));
  }

  // Catalyst injection special bonus!
  if (opts?.catalystTemplateId) {
    if (opts.catalystTemplateId === 'mat_hu_khong_tinh') {
      affixes.push(AFFIX_POOL[AFFIX_POOL.length - 3].make(basePower));
    } else if (opts.catalystTemplateId === 'mat_hoa_tinh') {
      affixes.push({ id: 'af_cat_atk', label: `+${Math.round(basePower * 0.35)} ATK`, stat: 'atk', value: Math.round(basePower * 0.35) });
    } else if (opts.catalystTemplateId === 'mat_bang_tam') {
      affixes.push({ id: 'af_cat_int', label: `+${Math.round(basePower * 0.35)} INT`, stat: 'int', value: Math.round(basePower * 0.35) });
    } else if (opts.catalystTemplateId === 'mat_linh_ngoc') {
      affixes.push({ id: 'af_cat_luk', label: `+${Math.round(basePower * 0.3)} LUK`, stat: 'luk', value: Math.round(basePower * 0.3) });
    } else if (opts.catalystTemplateId === 'mat_linh_moc') {
      affixes.push({ id: 'af_cat_agi', label: `+${Math.round(basePower * 0.32)} AGI`, stat: 'agi', value: Math.round(basePower * 0.32) });
    } else if (opts.catalystTemplateId === 'mat_vay_long_ngu') {
      affixes.push({ id: 'af_cat_ls', label: '+6% Hút Máu (Vảy Long Ngư)', derivedKey: 'lifesteal', value: 0.06 });
    } else if (opts.catalystTemplateId === 'crop_hoang_kim_qua') {
      affixes.push({ id: 'af_cat_crit', label: '+10% Bạo Kích (Quả Hoàng Kim)', derivedKey: 'critRate', value: 0.1 });
    } else if (opts.catalystTemplateId === 'crop_huyet_long_qua') {
      affixes.push({ id: 'af_cat_vit', label: `+${Math.round(basePower * 0.42)} VIT (Huyết Long)`, stat: 'vit', value: Math.round(basePower * 0.42) });
    }
  }

  const pricePower = Math.round((10 + getEquipmentPriceLevel(level) * 4.5) * rankMult);
  const basePrice = Math.round(pricePower * (3.2 + rarityIdx * 1.4));

  return {
    uid: `eq_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    templateId: `equip_${slot}_${rank}`,
    name,
    category: 'equipment',
    rarity,
    rank,
    quantity: 1,
    slot,
    weaponStyle,
    levelReq: Math.max(1, level - 2),
    enhanceLevel: 0,
    basePower,
    affixes,
    icon,
    color: RANK_META[rank].color,
    basePrice,
    description:
      slot === 'weapon'
        ? `${weaponStyle === 'melee' ? 'Cận Chiến' : weaponStyle === 'spread' ? 'Đa Tia' : weaponStyle === 'beam' ? 'Laser' : 'Phép'} • LC ${basePower}`
        : `Trang bị ${slot} • LC ${basePower}`,
  };
}

export const RECIPES: RecipeDef[] = [
  {
    id: 'rec_forge_weapon',
    name: 'Rèn Vũ Khí Ngẫu Nhiên (Tự Do Phong Cách)',
    station: 'forge',
    rarity: 'rare',
    description: 'Dùng Huyền Thiết & Yêu Đan để rèn 1 vũ khí với chỉ số & dòng Dị Năng ngẫu nhiên.',
    ingredients: [
      { templateId: 'mat_huyen_thiet', name: 'Huyền Thiết Tinh Khoáng', count: 2 },
      { templateId: 'mat_quai_hach', name: 'Yêu Đan Tinh Hạch', count: 2 },
    ],
    goldCost: 60,
    outputTemplateId: 'random_weapon',
    outputSlot: 'weapon',
    outputCategory: 'equipment',
  },
  {
    id: 'rec_forge_armor',
    name: 'Rèn Hộ Giáp / Trang Sức Vạn Giới',
    station: 'forge',
    rarity: 'rare',
    description: 'Rèn ngẫu nhiên Giáp, Mũ, Giày, Khiên hoặc Nhẫn với thuộc tính cực biến ảo.',
    ingredients: [
      { templateId: 'mat_huyen_thiet', name: 'Huyền Thiết Tinh Khoáng', count: 2 },
      { templateId: 'mat_thao_duoc', name: 'Dã Ngoại Thảo Dược', count: 2 },
    ],
    goldCost: 50,
    outputTemplateId: 'random_armor',
    outputCategory: 'equipment',
  },
  {
    id: 'rec_alchemy_hp',
    name: 'Luyện Hồi Huyết Đan (x3)',
    station: 'alchemy',
    rarity: 'common',
    description: 'Chế tạo 3 bình Hồi Huyết Đan dùng ngay bằng phím 1.',
    ingredients: [{ templateId: 'crop_linh_thao', name: 'Thanh Linh Thảo', count: 2 }],
    goldCost: 15,
    outputTemplateId: 'pot_hp_small',
    outputCategory: 'consumable',
  },
  {
    id: 'rec_alchemy_mp',
    name: 'Luyện Tụ Linh Đan (x3)',
    station: 'alchemy',
    rarity: 'common',
    description: 'Chế tạo 3 bình Tụ Linh Đan hồi MP nhanh.',
    ingredients: [{ templateId: 'mat_thao_duoc', name: 'Dã Ngoại Thảo Dược', count: 2 }],
    goldCost: 15,
    outputTemplateId: 'pot_mp_small',
    outputCategory: 'consumable',
  },
  {
    id: 'rec_alchemy_daihoan',
    name: 'Luyện Thập Toàn Đại Bổ Đan',
    station: 'alchemy',
    rarity: 'epic',
    description: 'Đan dược cao cấp hồi máu + mana + buff sức mạnh.',
    ingredients: [
      { templateId: 'crop_huyet_sam', name: 'Thiên Niên Huyết Sâm', count: 1 },
      { templateId: 'crop_tu_linh_hoa', name: 'Tụ Linh Hoa', count: 1 },
    ],
    goldCost: 45,
    outputTemplateId: 'pot_dai_hoan',
    outputCategory: 'consumable',
  },
  {
    id: 'rec_alchemy_taytuy',
    name: 'Luyện Hỗn Độn Tẩy Tủy Đan',
    station: 'alchemy',
    rarity: 'mythic',
    description: 'Thần đan tăng vĩnh viễn +3 ATK/INT/VIT/LUK!',
    ingredients: [
      { templateId: 'crop_hon_don_lien', name: 'Hỗn Độn Thanh Liên', count: 1 },
      { templateId: 'mat_linh_ngoc', name: 'Thái Cổ Linh Ngọc', count: 1 },
    ],
    goldCost: 180,
    outputTemplateId: 'pot_tay_tuy',
    outputCategory: 'consumable',
  },
  {
    id: 'rec_cook_skewer',
    name: 'Nướng Yêu Thú Xiên Mật Thảo',
    station: 'cooking',
    rarity: 'uncommon',
    description: 'Món ăn tăng ATK và tốc độ chạy suốt 2 phút.',
    ingredients: [
      { templateId: 'mat_yeu_thu_nhuc', name: 'Yêu Thú Linh Nhục', count: 2 },
      { templateId: 'crop_linh_thao', name: 'Thanh Linh Thảo', count: 1 },
    ],
    goldCost: 20,
    outputTemplateId: 'dish_thit_nuong',
    outputCategory: 'dish',
  },
  {
    id: 'rec_cook_soup',
    name: 'Nấu Canh Huyết Sâm Bồi Bổ',
    station: 'cooking',
    rarity: 'epic',
    description: 'Mỹ thực đại bổ tăng cả ATK lẫn DEF trong 3 phút.',
    ingredients: [
      { templateId: 'mat_yeu_thu_nhuc', name: 'Yêu Thú Linh Nhục', count: 2 },
      { templateId: 'crop_huyet_sam', name: 'Thiên Niên Huyết Sâm', count: 1 },
      { templateId: 'crop_long_viem_qua', name: 'Long Viêm Quả', count: 1 },
    ],
    goldCost: 55,
    outputTemplateId: 'dish_canh_sam',
    outputCategory: 'dish',
  },
  {
    id: 'rec_cook_tea',
    name: 'Pha Trà Sen Băng Tuyết',
    station: 'cooking',
    rarity: 'rare',
    description: 'Trà thanh tâm tăng tốc chạy & hồi 300 MP.',
    ingredients: [
      { templateId: 'crop_bang_tuyet_lien', name: 'Băng Tuyết Liên', count: 1 },
      { templateId: 'crop_tu_linh_hoa', name: 'Tụ Linh Hoa', count: 1 },
    ],
    goldCost: 35,
    outputTemplateId: 'dish_tra_bang',
    outputCategory: 'dish',
  },
  {
    id: 'rec_bait_herb',
    name: 'Chế Mồi Thảo Dược Thơm (x3)',
    station: 'alchemy',
    rarity: 'uncommon',
    description: 'Trộn Thanh Linh Thảo chế 3 gói mồi câu tăng +14 May Mắn.',
    ingredients: [
      { templateId: 'crop_linh_thao', name: 'Thanh Linh Thảo', count: 2 },
      { templateId: 'mat_thao_duoc', name: 'Dã Ngoại Thảo Dược', count: 1 },
    ],
    goldCost: 18,
    outputTemplateId: 'bait_herb',
    outputCategory: 'bait',
  },
  {
    id: 'rec_cook_meat_herb',
    name: 'Nướng Thịt Yêu Thú Tẩm Linh Thảo',
    station: 'cooking',
    rarity: 'uncommon',
    description: 'Kết hợp thịt săn được và thảo dược dã ngoại tạo món ăn hồi No, HP & Thể lực.',
    ingredients: [
      { templateId: 'mat_yeu_thu_nhuc', name: 'Thịt Yêu Thú Tươi', count: 1 },
      { templateId: 'mat_thao_duoc', name: 'Dã Ngoại Thảo Dược', count: 2 },
    ],
    goldCost: 16,
    outputTemplateId: 'cooked_meat',
    outputCategory: 'consumable',
  },
  {
    id: 'rec_alchemy_bandage',
    name: 'Điều Chế Vải Băng Thảo Dược',
    station: 'alchemy',
    rarity: 'common',
    description: 'Dùng thảo dược và nước suối chế băng gạc cầm máu, giảm đau do chấn thương.',
    ingredients: [
      { templateId: 'mat_thao_duoc', name: 'Dã Ngoại Thảo Dược', count: 2 },
      { templateId: 'mat_nuoc_suoi', name: 'Nước Suối Linh Tuyền', count: 1 },
    ],
    goldCost: 14,
    outputTemplateId: 'bandage_cloth',
    outputCategory: 'consumable',
  },
  {
    id: 'rec_cook_fish_grill',
    name: 'Nướng Cá Chép Linh Khí Mỡ Hành',
    station: 'cooking',
    rarity: 'uncommon',
    description: 'Dùng Thảo Dược & Quả Linh Mộc nướng cá tăng ATK và hồi HP/MP.',
    ingredients: [
      { templateId: 'crop_linh_moc_qua', name: 'Quả Linh Mộc', count: 1 },
      { templateId: 'crop_linh_thao', name: 'Thanh Linh Thảo', count: 1 },
    ],
    goldCost: 22,
    outputTemplateId: 'dish_ca_nuong_linh',
    outputCategory: 'dish',
  },
  {
    id: 'rec_cook_dragon_fish',
    name: 'Nấu Lẩu Vảy Long Ngư Bồi Nguyên',
    station: 'cooking',
    rarity: 'legendary',
    description: 'Dùng Vảy Long Ngư & Trái Bồ Đề hầm nồi lẩu tăng chỉ số chiến đấu 4 phút.',
    ingredients: [
      { templateId: 'mat_vay_long_ngu', name: 'Vảy Long Ngư', count: 1 },
      { templateId: 'crop_bo_de_qua', name: 'Trái Bồ Đề Ngộ Đạo', count: 1 },
    ],
    goldCost: 70,
    outputTemplateId: 'dish_lau_long_ngu',
    outputCategory: 'dish',
  },
  {
    id: 'rec_art_substitute_talisman',
    name: 'Chế Bùa Thế Mạng Thần Mộc',
    station: 'alchemy',
    rarity: 'rare',
    description: 'Chế tạo bảo vật tự động kích hoạt khi HP ≤ 20%, hồi 45% HP & bất tử 3.5 giây.',
    ingredients: [
      { templateId: 'mat_linh_moc', name: 'Gỗ Linh Mộc', count: 3 },
      { templateId: 'mat_thao_duoc', name: 'Dã Ngoại Thảo Dược', count: 3 },
      { templateId: 'mat_quai_hach', name: 'Yêu Đan Tinh Hạch', count: 1 },
    ],
    goldCost: 110,
    outputTemplateId: 'art_substitute_talisman',
    outputCategory: 'artifact',
  },
  {
    id: 'rec_art_revive_doll',
    name: 'Luyện Con Rối Thế Thân (Hồi Sinh)',
    station: 'forge',
    rarity: 'epic',
    description: 'Rèn bảo vật hồi sinh ngay lập tức với 60% HP & 4s miễn thương khi tử vong!',
    ingredients: [
      { templateId: 'mat_linh_moc', name: 'Gỗ Linh Mộc', count: 4 },
      { templateId: 'mat_huyen_thiet', name: 'Huyền Thiết Tinh Khoáng', count: 3 },
      { templateId: 'mat_linh_ngoc', name: 'Thái Cổ Linh Ngọc', count: 1 },
    ],
    goldCost: 260,
    outputTemplateId: 'art_revive_doll',
    outputCategory: 'artifact',
  },
  ...PASS_ITEMS.map((p): RecipeDef => ({
    id: `rec_${p.id}`,
    name: `Chế Lệnh Bài: ${p.name}`,
    station: 'forge',
    rarity: rankToLegacyRarity(p.rank),
    description: p.desc,
    ingredients: p.craftMaterials.map((m) => ({
      templateId: m.id,
      name: STATIC_ITEMS[m.id]?.name ?? m.id,
      count: m.count,
    })),
    goldCost: Math.round(p.price * 0.45),
    outputTemplateId: p.id,
    outputCategory: 'pass',
  })),
];

export function openTreasureChest(
  rank: RankTier,
  level: number,
  luk: number,
  unlockedSkills: string[]
): {
  gold: number;
  items: ItemInstance[];
  skillId?: string;
  permStat?: Partial<CharacterStats>;
} {
  const rankIdx = RANK_ORDER.indexOf(rank);
  const gold = Math.round((55 + rankIdx * 110 + Math.random() * 80 * (rankIdx + 1)));
  const items: ItemInstance[] = [];

  // Guaranteed equipment at chest's rank (with chance to roll higher!)
  const gearRank = rollRankTier(luk + rankIdx * 10, 0, rank);
  items.push(generateRandomEquipment({ level: Math.max(level, rankIdx * 3 + 1), rank: gearRank, luk }));

  // Secondary equipment for B+
  if (rankIdx >= 3) {
    items.push(generateRandomEquipment({ level: Math.max(level, rankIdx * 3 + 1), rank, luk }));
  }

  // Đá Ngộ Đạo for skill evolution
  const stoneCount = rankIdx >= 4 ? 3 : rankIdx >= 2 ? 2 : 1;
  items.push(createStaticItem('mat_ngo_dao', stoneCount));

  // Consumable / Orb / Ticket bonuses
  if (rankIdx <= 1) {
    items.push(createStaticItem('pot_hp_small', 2));
    items.push(createStaticItem('orb_basic', 2));
  } else if (rankIdx <= 3) {
    items.push(createStaticItem('pot_dai_hoan', 2));
    items.push(createStaticItem('orb_rare', 2));
  } else {
    items.push(createStaticItem('pot_tay_tuy', 1));
    items.push(createStaticItem('ticket_gacha', rankIdx >= 5 ? 2 : 1));
  }

  // Skill book unlock chance (100% for S/SSS if any remain)
  let skillId: string | undefined;
  const locked = SKILLS.filter((s) => !unlockedSkills.includes(s.id));
  if (locked.length > 0 && (rankIdx >= 5 || Math.random() < 0.15 + rankIdx * 0.12)) {
    skillId = locked[Math.floor(Math.random() * locked.length)].id;
  }

  // Permanent stat bonus for S / SSS chests
  let permStat: Partial<CharacterStats> | undefined;
  if (rank === 'S') {
    const k = STAT_KEYS[Math.floor(Math.random() * STAT_KEYS.length)];
    permStat = { [k]: 2 };
  } else if (rank === 'SSS') {
    permStat = { atk: 2, int: 2, vit: 2, luk: 2 };
  }

  return { gold, items, skillId, permStat };
}

export function openBlindBox(level: number, luk: number): {
  title: string;
  gold?: number;
  item?: ItemInstance;
  permStat?: Partial<CharacterStats>;
} {
  const r = Math.random() + Math.min(0.25, luk * 0.004);
  if (r > 0.92) {
    const item = generateRandomEquipment({ level, rank: 'S', luk });
    return { title: 'Đổ Thạch Xuất Thần Quang (Cấp S)!', item };
  }
  if (r > 0.7) {
    const item = generateRandomEquipment({ level, rank: 'B', luk });
    return { title: 'Mở Ra Pháp Bảo Cấp B!', item };
  }
  if (r > 0.48) {
    return {
      title: 'Ngọc Tủy Khai Khiếu (+4 LUK vĩnh viễn)!',
      permStat: { luk: 4 },
    };
  }
  const gold = 80 + Math.floor(Math.random() * 240);
  return {
    title: `Tích Tụ Linh Thạch (+${gold} LT)`,
    gold,
  };
}
