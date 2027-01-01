import type { CombatClassId, ProfessionId } from './types';

export const CLASS_CHANGE_FEE = 300;

export interface CombatClassDef {
  id: CombatClassId;
  name: string;
  roleLabel: string;
  color: string;
  shortDesc: string;
  soloBonusText: string;
  partyAuraText: string;
  roleSkillName: string;
  roleSkillDesc: string;
  roleSkillCdTurns: number;
  passive: {
    hpPct?: number;
    mpPct?: number;
    physAtkPct?: number;
    magAtkPct?: number;
    defPct?: number;
    critRate?: number;
    critMult?: number;
    dodgeRate?: number;
    moveSpeedPct?: number;
    reflectPct?: number;
    cooldownReduction?: number;
    petPowerMult?: number;
    maxActivePets?: number;
    captureBonus?: number;
    flatHpRegen?: number;
    flatMpRegen?: number;
  };
}

export const COMBAT_CLASSES: CombatClassDef[] = [
  {
    id: 'sword_vanguard',
    name: 'Kiếm Khách',
    roleLabel: 'Sát thương vật lý',
    color: '#ef4444',
    shortDesc: 'Tiên phong phá tuyến, chuyên xuyên giáp mục tiêu cứng.',
    soloBonusText: '+14% Công vật lý · +8% Bạo kích · +10% ST bạo',
    partyAuraText: '+10% Công toàn đội',
    roleSkillName: 'Phá Giáp Trảm',
    roleSkillDesc: 'Gây 1.65x sát thương và phá giáp địch trong 2 lượt (+20% ST nhận vào).',
    roleSkillCdTurns: 2,
    passive: { physAtkPct: 0.14, critRate: 0.08, critMult: 0.1 },
  },
  {
    id: 'iron_guardian',
    name: 'Hộ Vệ Huyền Giáp',
    roleLabel: 'Đỡ đòn / Che chở',
    color: '#3b82f6',
    shortDesc: 'Lá chắn thép của tổ đội, giảm mạnh sát thương Boss.',
    soloBonusText: '+22% HP · +20% DEF · +10% Phản đòn',
    partyAuraText: '-15% sát thương toàn đội gánh chịu',
    roleSkillName: 'Khiên Thành Hộ Đội',
    roleSkillDesc: 'Tạo khiên giảm 45% sát thương toàn đội trong 2 lượt và gây đòn khiêu khích.',
    roleSkillCdTurns: 2,
    passive: { hpPct: 0.22, defPct: 0.2, reflectPct: 0.1 },
  },
  {
    id: 'element_mage',
    name: 'Nguyên Tố Pháp Sư',
    roleLabel: 'Phép thuật / Khắc chế',
    color: '#a855f7',
    shortDesc: 'Làm chủ nguyên tố, áp chế môi trường khắc nghiệt 7 Giới.',
    soloBonusText: '+16% Công phép · +15% MP · +10% Giảm hồi chiêu',
    partyAuraText: '-50% sát thương môi trường 7 Giới',
    roleSkillName: 'Nguyên Tố Bùng Nổ',
    roleSkillDesc: 'Gây 1.75x sát thương phép chuẩn và hóa giải chướng khí ải hiện tại.',
    roleSkillCdTurns: 2,
    passive: { magAtkPct: 0.16, mpPct: 0.15, cooldownReduction: 0.1 },
  },
  {
    id: 'shadow_scout',
    name: 'Thích Khách Thám Tử',
    roleLabel: 'Bạo kích / Săn kho báu',
    color: '#10b981',
    shortDesc: 'Chí mạng hiểm hóc, dò rương ẩn tăng chiến lợi phẩm đội.',
    soloBonusText: '+12% Bạo kích · +12% Né · +12% Tốc độ',
    partyAuraText: '+18% tỉ lệ rớt đồ & rương thưởng đội',
    roleSkillName: 'Ám Sát Điểm Yếu',
    roleSkillDesc: 'Chắc chắn bạo kích chí mạng và cộng thêm +15% thưởng vật phẩm chuyến đi.',
    roleSkillCdTurns: 2,
    passive: { critRate: 0.12, dodgeRate: 0.12, moveSpeedPct: 0.12 },
  },
  {
    id: 'spirit_healer',
    name: 'Đan Y Linh Sư',
    roleLabel: 'Hồi phục / Thanh tẩy',
    color: '#2dd4bf',
    shortDesc: 'Giữ mạch sống cho toàn đội trong các ải thám hiểm dài hơi.',
    soloBonusText: '+16% MP · +2.5 HP/s · +2.0 MP/s · +10% DEF',
    partyAuraText: '+15% hiệu quả hồi phục & giải chấn thương',
    roleSkillName: 'Linh Dược Hồi Xuân',
    roleSkillDesc: 'Hồi ngay 35% HP tối đa cho toàn bộ thành viên và thanh tẩy độc/thương tích.',
    roleSkillCdTurns: 2,
    passive: { mpPct: 0.16, flatHpRegen: 2.5, flatMpRegen: 2.0, defPct: 0.1 },
  },
  {
    id: 'beast_summoner',
    name: 'Triệu Hồi Ngự Thú',
    roleLabel: 'Linh thú / Hỗ trợ',
    color: '#f59e0b',
    shortDesc: 'Chỉ huy bầy linh thú phối công, làm suy yếu đòn Boss.',
    soloBonusText: '+25% Sức mạnh Pet · +1 Pet xuất chiến · +10% Bắt thú',
    partyAuraText: '+12% sát thương phối hợp & +10% EXP đội',
    roleSkillName: 'Vạn Thú Tề Công',
    roleSkillDesc: 'Triệu hồi linh thú vây đánh (1.45x ST) và làm yếu 25% công Boss lượt kế.',
    roleSkillCdTurns: 2,
    passive: { petPowerMult: 0.25, maxActivePets: 1, captureBonus: 0.1 },
  },
];

export const COMBAT_CLASS_MAP: Record<CombatClassId, CombatClassDef> = Object.fromEntries(
  COMBAT_CLASSES.map((c) => [c.id, c])
) as Record<CombatClassId, CombatClassDef>;

export interface CoopSynergyItem {
  id: string;
  name: string;
  desc: string;
  source: 'class' | 'profession';
}

export interface CoopSynergyResult {
  activeSynergies: CoopSynergyItem[];
  atkBonusPct: number;
  defReductionPct: number;
  expBonusPct: number;
  goldBonusPct: number;
  lootBonusPct: number;
  healBonusPct: number;
  hazardMitigationPct: number;
}

export function computeCoopSynergy(
  memberClasses: Array<CombatClassId | null | undefined>,
  memberProfessions: ProfessionId[]
): CoopSynergyResult {
  const clsSet = new Set(memberClasses.filter((c): c is CombatClassId => Boolean(c)));
  const profSet = new Set(memberProfessions);

  const activeSynergies: CoopSynergyItem[] = [];
  let atkBonusPct = 0;
  let defReductionPct = 0;
  let expBonusPct = 0;
  let goldBonusPct = 0;
  let lootBonusPct = 0;
  let healBonusPct = 0;
  let hazardMitigationPct = 0;

  // Individual class auras
  if (clsSet.has('sword_vanguard')) {
    atkBonusPct += 10;
    activeSynergies.push({ id: 'aura_vanguard', name: 'Kiếm Khí Hộ Công', desc: '+10% Công toàn đội', source: 'class' });
  }
  if (clsSet.has('iron_guardian')) {
    defReductionPct += 15;
    activeSynergies.push({ id: 'aura_guardian', name: 'Huyền Giáp Kết Trận', desc: '-15% ST đội gánh chịu', source: 'class' });
  }
  if (clsSet.has('element_mage')) {
    hazardMitigationPct += 50;
    activeSynergies.push({ id: 'aura_mage', name: 'Ngũ Hành Kháng Chướng', desc: '-50% ST môi trường 7 Giới', source: 'class' });
  }
  if (clsSet.has('shadow_scout')) {
    lootBonusPct += 18;
    activeSynergies.push({ id: 'aura_scout', name: 'Mắt Ưng Tầm Bảo', desc: '+18% tỉ lệ rớt đồ & rương', source: 'class' });
  }
  if (clsSet.has('spirit_healer')) {
    healBonusPct += 15;
    activeSynergies.push({ id: 'aura_healer', name: 'Hương Đan Hồi Sinh', desc: '+15% hồi phục & thanh tẩy', source: 'class' });
  }
  if (clsSet.has('beast_summoner')) {
    atkBonusPct += 12;
    expBonusPct += 10;
    activeSynergies.push({ id: 'aura_summoner', name: 'Bách Thú Trợ Chiến', desc: '+12% Công & +10% EXP đội', source: 'class' });
  }

  // Class combos
  if (clsSet.has('iron_guardian') && clsSet.has('spirit_healer')) {
    defReductionPct += 10;
    healBonusPct += 15;
    activeSynergies.push({ id: 'combo_immortal', name: 'Trận Hình Bất Diệt', desc: 'Hộ Vệ + Đan Y: -10% ST & +15% hồi phục', source: 'class' });
  }
  if (clsSet.has('sword_vanguard') && clsSet.has('shadow_scout')) {
    atkBonusPct += 10;
    lootBonusPct += 12;
    activeSynergies.push({ id: 'combo_raid', name: 'Đột Kích Săn Kho Báu', desc: 'Kiếm Khách + Thích Khách: +10% Công & +12% rớt đồ', source: 'class' });
  }
  if (clsSet.size >= 3) {
    expBonusPct += 15;
    atkBonusPct += 8;
    activeSynergies.push({ id: 'combo_harmony', name: 'Ngũ Hành Tương Sinh', desc: '≥3 Class khác nhau: +15% EXP & +8% Công', source: 'class' });
  }

  // Cross-feature Profession Co-op synergies
  if (profSet.has('blacksmith')) {
    atkBonusPct += 10;
    activeSynergies.push({ id: 'prof_blacksmith', name: 'Thợ Rèn Bảo Dưỡng', desc: '+10% Công chiến cụ đội', source: 'profession' });
  }
  if (profSet.has('alchemist')) {
    healBonusPct += 20;
    hazardMitigationPct += 25;
    activeSynergies.push({ id: 'prof_alchemist', name: 'Dược Sư Tiếp Tế', desc: '+20% hồi phục & -25% độc/môi trường', source: 'profession' });
  }
  if (profSet.has('botanist')) {
    healBonusPct += 15;
    activeSynergies.push({ id: 'prof_botanist', name: 'Linh Thảo Dưỡng Khí', desc: '+15% hồi máu giữa các chặng', source: 'profession' });
  }
  if (profSet.has('angler')) {
    healBonusPct += 12;
    lootBonusPct += 15;
    activeSynergies.push({ id: 'prof_angler', name: 'Ngư Ông Tiếp Lương', desc: '+12% hồi phục & +15% vật phẩm', source: 'profession' });
  }
  if (profSet.has('tamer')) {
    atkBonusPct += 10;
    activeSynergies.push({ id: 'prof_tamer', name: 'Ngự Thú Cộng Hưởng', desc: '+10% sát thương đồng hành', source: 'profession' });
  }
  if (profSet.has('merchant')) {
    goldBonusPct += 18;
    activeSynergies.push({ id: 'prof_merchant', name: 'Thương Hội Chia Lời', desc: '+18% Linh Thạch chiến lợi phẩm', source: 'profession' });
  }

  return {
    activeSynergies,
    atkBonusPct: Math.min(80, atkBonusPct),
    defReductionPct: Math.min(50, defReductionPct),
    expBonusPct: Math.min(60, expBonusPct),
    goldBonusPct: Math.min(60, goldBonusPct),
    lootBonusPct: Math.min(80, lootBonusPct),
    healBonusPct: Math.min(80, healBonusPct),
    hazardMitigationPct: Math.min(85, hazardMitigationPct),
  };
}
