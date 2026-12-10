import type { CharacterState, CharacterStats, ProfessionId, StatKey } from './types';

export interface ProfessionDef {
  id: ProfessionId;
  name: string;
  icon: string;
  color: string;
  shortDesc: string;
  benefitSummary: string;
  requirements: Partial<Record<StatKey, number>>;
  titleGrantId: string;
  bonuses: {
    mpPct?: number;
    mpRegenFlat?: number;
    physAtkPct?: number;
    defPct?: number;
    critPct?: number;
    dodgePct?: number;
    capturePct?: number;
    petPowerPct?: number;
    tradeSellPct?: number;
    tradeBuyDiscountPct?: number;
    goldPct?: number;
    farmSpeedPct?: number;
    mutationPct?: number;
    craftTierBonus?: number;
  };
}

export const PROFESSIONS: ProfessionDef[] = [
  {
    id: 'alchemist',
    name: 'Luyện Đan / Dược Sư',
    icon: '⚗️',
    color: '#34d399',
    shortDesc: 'Điều chế dược thủy cao cấp và đan dược sinh tồn.',
    benefitSummary: '+10% MP, +1.5 MP/s, +1 bậc phẩm chất luyện đan, mở công thức đan hiếm.',
    requirements: { int: 16, spi: 16 },
    titleGrantId: 'title_dai_duoc_su',
    bonuses: { mpPct: 10, mpRegenFlat: 1.5, craftTierBonus: 1 },
  },
  {
    id: 'blacksmith',
    name: 'Thợ Rèn Thần Binh',
    icon: '⚒️',
    color: '#fb923c',
    shortDesc: 'Rèn trang bị tinh xảo & thần binh bậc cao.',
    benefitSummary: '+8% Công vật lý, +6% DEF, +1 bậc hiếm rèn vũ khí, mở Rèn Tuyệt Tác.',
    requirements: { atk: 18, vit: 15 },
    titleGrantId: 'title_than_tuong',
    bonuses: { physAtkPct: 8, defPct: 6, craftTierBonus: 1 },
  },
  {
    id: 'tamer',
    name: 'Ngự Thú Sư',
    icon: '🐾',
    color: '#a78bfa',
    shortDesc: 'Thu phục và bồi dưỡng Linh Thú chiến đấu.',
    benefitSummary: '+15% tỷ lệ bắt quái, +15% sức mạnh toàn bộ Linh Thú.',
    requirements: { spi: 15, cha: 15 },
    titleGrantId: 'title_van_thu_vuong',
    bonuses: { capturePct: 15, petPowerPct: 15 },
  },
  {
    id: 'merchant',
    name: 'Thương Gia Chợ Đen',
    icon: '💰',
    color: '#facc15',
    shortDesc: 'Giao thương hàng hiếm, né tuần tra chợ đen.',
    benefitSummary: '+15% giá bán, giảm 8% giá mua, +12% vàng rơi, thông hành Chợ Đen.',
    requirements: { cha: 16, luk: 14 },
    titleGrantId: 'title_tai_phu_thuong_nhan',
    bonuses: { tradeSellPct: 15, tradeBuyDiscountPct: 8, goldPct: 12 },
  },
  {
    id: 'botanist',
    name: 'Linh Nông Thảo Sư',
    icon: '🌿',
    color: '#4ade80',
    shortDesc: 'Canh tác linh thảo quý & thụ mộc đột biến.',
    benefitSummary: '+25% tốc độ trồng cây, +12% tỷ lệ đột biến, mở khóa gieo hạt giống hiếm.',
    requirements: { spi: 14, vit: 14 },
    titleGrantId: 'title_moc_linh_vuong',
    bonuses: { farmSpeedPct: 25, mutationPct: 12 },
  },
  {
    id: 'angler',
    name: 'Ngư Ông Hải Vực',
    icon: '🎣',
    color: '#38bdf8',
    shortDesc: 'Thả câu tại vùng biển sâu và bí cảnh linh thủy.',
    benefitSummary: '+6% Bạo kích, +8% Né tránh nhờ sự kiên nhẫn tuyệt đối.',
    requirements: { agi: 15, luk: 15 },
    titleGrantId: 'title_an_si_cau_ca',
    bonuses: { critPct: 6, dodgePct: 8 },
  },
];

export const PROFESSION_MAP: Record<ProfessionId, ProfessionDef> = Object.fromEntries(
  PROFESSIONS.map((p) => [p.id, p])
) as Record<ProfessionId, ProfessionDef>;

export function getCharacterBaseStatsTotal(
  char: Pick<CharacterState, 'baseStats' | 'allocatedStats' | 'permBonusStats'>
): CharacterStats {
  return {
    atk: (char.baseStats?.atk ?? 0) + (char.allocatedStats?.atk ?? 0) + (char.permBonusStats?.atk ?? 0),
    def: (char.baseStats?.def ?? 0) + (char.allocatedStats?.def ?? 0) + (char.permBonusStats?.def ?? 0),
    int: (char.baseStats?.int ?? 0) + (char.allocatedStats?.int ?? 0) + (char.permBonusStats?.int ?? 0),
    agi: (char.baseStats?.agi ?? 0) + (char.allocatedStats?.agi ?? 0) + (char.permBonusStats?.agi ?? 0),
    vit: (char.baseStats?.vit ?? 0) + (char.allocatedStats?.vit ?? 0) + (char.permBonusStats?.vit ?? 0),
    luk: (char.baseStats?.luk ?? 0) + (char.allocatedStats?.luk ?? 0) + (char.permBonusStats?.luk ?? 0),
    spi: (char.baseStats?.spi ?? 0) + (char.allocatedStats?.spi ?? 0) + (char.permBonusStats?.spi ?? 0),
    cha: (char.baseStats?.cha ?? 0) + (char.allocatedStats?.cha ?? 0) + (char.permBonusStats?.cha ?? 0),
  };
}

export function checkProfessionRequirement(
  char: Pick<CharacterState, 'baseStats' | 'allocatedStats' | 'permBonusStats'>,
  profId: ProfessionId
): { ok: boolean; missing: Array<{ stat: StatKey; required: number; current: number }> } {
  const def = PROFESSION_MAP[profId];
  if (!def) return { ok: false, missing: [] };
  const total = getCharacterBaseStatsTotal(char);
  const missing: Array<{ stat: StatKey; required: number; current: number }> = [];

  for (const [k, reqVal] of Object.entries(def.requirements) as Array<[StatKey, number]>) {
    const curVal = total[k] ?? 0;
    if (curVal < reqVal) {
      missing.push({ stat: k, required: reqVal, current: curVal });
    }
  }

  return { ok: missing.length === 0, missing };
}
