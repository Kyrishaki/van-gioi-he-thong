import type { RankTier, ZoneId } from './types';

/**
 * Tiến trình cấp 1–9999: nhịp cày, cảnh giới, độ kiếp và các trọng thiên.
 *
 * Nguyên tắc: lượng EXP cần cho một cấp = số quái phải hạ × EXP của một quái chuẩn cùng cấp.
 * Muốn cày nhanh hay chậm hơn thì chỉ sửa getKillsPerLevel; mọi nguồn EXP khác đều quy đổi theo quái chuẩn.
 */

export const MAX_LEVEL = 9999;

const STANDARD_KILL_BASE_EXP = 16;

function clampLevel(level: number): number {
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor(level || 1)));
}

/** Số quái chuẩn cần hạ để lên cấp kế tiếp: 56 ở cấp 1, khoảng 340 ở cấp 10, 1.500 ở cấp 150 và 2.950 ở cấp 9998. */
export function getKillsPerLevel(level: number): number {
  const x = clampLevel(level) - 1;
  return 56.25 + 1400 * (1 - Math.exp(-x / 40)) + 1500 * Math.pow(x / (MAX_LEVEL - 1), 0.7);
}

/** Hệ số quy đổi thưởng EXP theo cấp (cấp 1 = 1). */
export function getExpScale(level: number): number {
  return 1 + (clampLevel(level) - 1) * 0.06;
}

export function getStandardKillExp(level: number): number {
  return STANDARD_KILL_BASE_EXP * getExpScale(level);
}

export function getExpToNextForLevel(level: number): number {
  return Math.round(getKillsPerLevel(level) * getStandardKillExp(level));
}

/**
 * Thưởng EXP của nội dung lặp lại được (nhiệm vụ, phó bản, viễn chinh, đan dược…).
 * baseExp là giá trị ở cấp 1, tăng theo EXP quái và một phần theo độ dài của cấp; từ cấp 10 một lần nhận không vượt quá 35% một cấp.
 */
export function scaleActivityExp(baseExp: number, level: number): number {
  const scaled = Math.max(0, baseExp) * getExpScale(level) * Math.pow(getKillsPerLevel(level) / getKillsPerLevel(1), 0.35);
  const cap = level >= 10 ? getExpToNextForLevel(level) * 0.35 : Number.MAX_SAFE_INTEGER;
  return Math.round(Math.min(scaled, cap));
}

// === CẢNH GIỚI & ĐỘ KIẾP ===

export interface CultivationRealm {
  name: string;
  startLevel: number;
}

export const CULTIVATION_REALMS: CultivationRealm[] = [
  { name: 'Phàm Nhân', startLevel: 1 },
  { name: 'Luyện Khí Kỳ', startLevel: 10 },
  { name: 'Trúc Cơ Kỳ', startLevel: 30 },
  { name: 'Kim Đan Kỳ', startLevel: 60 },
  { name: 'Nguyên Anh Kỳ', startLevel: 100 },
  { name: 'Hóa Thần Kỳ', startLevel: 150 },
  { name: 'Luyện Hư Kỳ', startLevel: 230 },
  { name: 'Hợp Thể Kỳ', startLevel: 340 },
  { name: 'Đại Thừa Kỳ', startLevel: 480 },
  { name: 'Độ Kiếp Kỳ', startLevel: 660 },
  { name: 'Chân Tiên', startLevel: 880 },
  { name: 'Kim Tiên', startLevel: 1150 },
  { name: 'Đại La Kim Tiên', startLevel: 1480 },
  { name: 'Chuẩn Thánh', startLevel: 1880 },
  { name: 'Hồng Mông Chí Tôn', startLevel: 2350 },
  { name: 'Hỗn Độn Chúa Tể', startLevel: 2900 },
  { name: 'Thái Cổ Đạo Tổ', startLevel: 3550 },
  { name: 'Chư Thiên Đế Tôn', startLevel: 4300 },
  { name: 'Vạn Giới Sáng Thế Thần', startLevel: 5150 },
  { name: 'Vô Thượng Đại Đạo', startLevel: 6100 },
  { name: 'Siêu Thoát Hư Vô', startLevel: 7150 },
  { name: 'Vĩnh Hằng Chí Cao', startLevel: 8250 },
  { name: 'Vạn Giới Độc Tôn', startLevel: 9300 },
];

export const REALM_SUB_STAGES = ['Sơ Kỳ', 'Trung Kỳ', 'Hậu Kỳ', 'Đỉnh Phong'] as const;

export function getRealmIndex(level: number): number {
  const lvl = clampLevel(level);
  let idx = 0;
  for (let i = 0; i < CULTIVATION_REALMS.length; i++) {
    if (lvl >= CULTIVATION_REALMS[i].startLevel) idx = i;
  }
  return idx;
}

export function getRealmName(level: number): string {
  const lvl = clampLevel(level);
  if (lvl >= MAX_LEVEL) return 'Vạn Giới Độc Tôn · Cực Hạn';
  const idx = getRealmIndex(lvl);
  const start = CULTIVATION_REALMS[idx].startLevel;
  const end = CULTIVATION_REALMS[idx + 1]?.startLevel ?? MAX_LEVEL;
  const stage = Math.min(3, Math.floor(((lvl - start) / (end - start)) * 4));
  return `${CULTIVATION_REALMS[idx].name} · ${REALM_SUB_STAGES[stage]}`;
}

/** Cấp cuối của một cảnh giới: EXP dừng ở mức đầy cho tới khi vượt thiên kiếp. */
export function isBreakthroughLevel(level: number): boolean {
  const lvl = clampLevel(level);
  return CULTIVATION_REALMS.some((r, i) => i > 0 && r.startLevel === lvl + 1);
}

export function isAwaitingTribulation(level: number, exp: number): boolean {
  return isBreakthroughLevel(level) && exp >= getExpToNextForLevel(level);
}

export function getNextRealm(level: number): CultivationRealm | null {
  return CULTIVATION_REALMS[getRealmIndex(level) + 1] ?? null;
}

export function applyExpGain(
  level: number,
  exp: number,
  _storedExpToNext: number,
  expGain: number
): { level: number; exp: number; expToNext: number; gainedLevels: number } {
  let nextLevel = clampLevel(level);
  let nextExp = Math.max(0, (Number.isFinite(exp) ? exp : 0) + Math.max(0, Number.isFinite(expGain) ? expGain : 0));
  let nextReq = getExpToNextForLevel(nextLevel);
  let gainedLevels = 0;

  while (nextExp >= nextReq && nextLevel < MAX_LEVEL) {
    if (isBreakthroughLevel(nextLevel)) {
      nextExp = nextReq;
      break;
    }
    nextExp -= nextReq;
    nextLevel += 1;
    gainedLevels += 1;
    nextReq = getExpToNextForLevel(nextLevel);
  }
  if (nextLevel >= MAX_LEVEL) nextExp = 0;

  return { level: nextLevel, exp: Math.floor(nextExp), expToNext: nextReq, gainedLevels };
}

/** Đổi thanh EXP của bản lưu cũ sang đường cong mới, giữ nguyên cấp và phần trăm đã cày. */
export function migrateExpProgress(
  level: number,
  exp: number,
  storedExpToNext: unknown
): { exp: number; expToNext: number } {
  const req = getExpToNextForLevel(level);
  const old = typeof storedExpToNext === 'number' && Number.isFinite(storedExpToNext) && storedExpToNext > 0 ? storedExpToNext : req;
  if (Math.floor(old) === req) return { exp, expToNext: req };
  return { exp: Math.floor(Math.min(1, exp / old) * req), expToNext: req };
}

export const TRIBULATION_FAIL_EXP_LOSS = 0.15;
export const TRIBULATION_BONUS_STAT_POINTS = 20;
const TRIBULATION_INSIGHT_PER_FAIL = 0.08;
export const TRIBULATION_MAX_INSIGHT = 0.48;

/** Mỗi lần thất bại giúp ngộ ra thiên kiếp: kiếp sau yếu đi 8%, tối đa 48%. */
export function getTribulationInsight(fails: number | undefined): number {
  return Math.min(TRIBULATION_MAX_INSIGHT, Math.max(0, fails ?? 0) * TRIBULATION_INSIGHT_PER_FAIL);
}

// === TRỌNG THIÊN & HÀNH TRÌNH ===

export interface HeavenTier {
  index: number;
  name: string;
  startLevel: number;
  trait: string;
  hpMult: number;
  atkMult: number;
  defMult: number;
}

const HEAVEN_TIER_DEFS: Array<Omit<HeavenTier, 'index'>> = [
  { name: 'Nhân Gian', startLevel: 1, trait: 'Ôn hòa', hpMult: 1, atkMult: 1, defMult: 1 },
  { name: 'Linh Hư Thiên', startLevel: 165, trait: 'Quái dày máu', hpMult: 1.15, atkMult: 0.95, defMult: 1 },
  { name: 'Huyền Băng Thiên', startLevel: 350, trait: 'Quái giáp cứng', hpMult: 0.95, atkMult: 0.98, defMult: 1.25 },
  { name: 'Xích Diễm Thiên', startLevel: 650, trait: 'Quái đánh đau', hpMult: 0.92, atkMult: 1.1, defMult: 0.95 },
  { name: 'Thanh Mộc Thiên', startLevel: 1050, trait: 'Quái dày máu, đánh nhẹ', hpMult: 1.22, atkMult: 0.9, defMult: 1 },
  { name: 'Canh Kim Thiên', startLevel: 1550, trait: 'Quái giáp rất cứng', hpMult: 0.92, atkMult: 1, defMult: 1.35 },
  { name: 'Lôi Đình Thiên', startLevel: 2150, trait: 'Quái mỏng, đánh rất đau', hpMult: 0.85, atkMult: 1.16, defMult: 0.9 },
  { name: 'U Minh Thiên', startLevel: 2850, trait: 'Quái dày máu, giáp mỏng', hpMult: 1.25, atkMult: 1, defMult: 0.75 },
  { name: 'Tinh Hà Thiên', startLevel: 3650, trait: 'Quái toàn diện', hpMult: 1.05, atkMult: 1.03, defMult: 1.05 },
  { name: 'Huyết Hải Thiên', startLevel: 4550, trait: 'Quái đánh đau, giáp mỏng', hpMult: 1.05, atkMult: 1.13, defMult: 0.75 },
  { name: 'Thái Cổ Thiên', startLevel: 5550, trait: 'Quái cứng và dày máu', hpMult: 1.15, atkMult: 0.95, defMult: 1.2 },
  { name: 'Hỗn Nguyên Thiên', startLevel: 6650, trait: 'Quái mỏng, đánh rất đau', hpMult: 0.9, atkMult: 1.17, defMult: 0.95 },
  { name: 'Vô Cực Thiên', startLevel: 7850, trait: 'Quái toàn diện, khó', hpMult: 1.1, atkMult: 1.06, defMult: 1.1 },
  { name: 'Hồng Mông Thiên', startLevel: 9050, trait: 'Quái mạnh nhất vạn giới', hpMult: 1.15, atkMult: 1.1, defMult: 1.15 },
];

export const HEAVEN_TIERS: HeavenTier[] = HEAVEN_TIER_DEFS.map((t, index) => ({ ...t, index }));

export function getHeavenTier(level: number): HeavenTier {
  const lvl = clampLevel(level);
  let tier = HEAVEN_TIERS[0];
  for (const t of HEAVEN_TIERS) if (lvl >= t.startLevel) tier = t;
  return tier;
}

/** 15 vùng đi theo thứ tự cấp mở khóa; cấp mở phải khớp minLevel trong zones.ts (smoke test kiểm tra). */
const JOURNEY_ROUTE: Array<{ zoneId: ZoneId; openLevel: number }> = [
  { zoneId: 'open_world', openLevel: 1 },
  { zoneId: 'forest', openLevel: 5 },
  { zoneId: 'urban_ruins', openLevel: 10 },
  { zoneId: 'desert_waste', openLevel: 18 },
  { zoneId: 'poison_swamp', openLevel: 26 },
  { zoneId: 'volcano', openLevel: 35 },
  { zoneId: 'glacier', openLevel: 45 },
  { zoneId: 'deep_ocean', openLevel: 55 },
  { zoneId: 'thunder_plains', openLevel: 68 },
  { zoneId: 'sword_grave', openLevel: 80 },
  { zoneId: 'demon_realm', openLevel: 92 },
  { zoneId: 'ghost_nether', openLevel: 105 },
  { zoneId: 'heaven_realm', openLevel: 120 },
  { zoneId: 'sky_islands', openLevel: 135 },
  { zoneId: 'chaos_abyss', openLevel: 150 },
];

export interface JourneyStage {
  /** Số thứ tự chặng, từ 1. Được lưu trong nhân vật nên không được đổi thứ tự. */
  id: number;
  tier: HeavenTier;
  zoneId: ZoneId;
  startLevel: number;
  endLevel: number;
}

export const JOURNEY_STAGES: JourneyStage[] = HEAVEN_TIERS.flatMap((tier) => {
  const tierEnd = HEAVEN_TIERS[tier.index + 1]?.startLevel ?? MAX_LEVEL + 1;
  const starts = JOURNEY_ROUTE.map((r, i) =>
    tier.index === 0 ? r.openLevel : Math.round(tier.startLevel + ((tierEnd - tier.startLevel) * i) / JOURNEY_ROUTE.length)
  );
  return JOURNEY_ROUTE.map((r, i) => ({
    id: tier.index * JOURNEY_ROUTE.length + i + 1,
    tier,
    zoneId: r.zoneId,
    startLevel: starts[i],
    endLevel: Math.max(starts[i], (starts[i + 1] ?? tierEnd) - 1),
  }));
});

export function getJourneyStage(level: number): JourneyStage {
  const lvl = clampLevel(level);
  let stage = JOURNEY_STAGES[0];
  for (const s of JOURNEY_STAGES) {
    if (s.startLevel > lvl) break;
    stage = s;
  }
  return stage;
}

/** Vùng tụ linh của chặng hiện tại cho thêm EXP, để người chơi đi hết các vùng trong mỗi trọng thiên. */
export const SPIRIT_ZONE_EXP_BONUS = 0.3;

export function getZoneExpMult(zoneId: ZoneId, level: number): number {
  return getJourneyStage(level).zoneId === zoneId ? 1 + SPIRIT_ZONE_EXP_BONUS : 1;
}

export const JOURNEY_STAGE_STAT_POINTS = 10;

export function getJourneyChestRank(tierIndex: number): RankTier {
  return tierIndex >= 9 ? 'SSS' : tierIndex >= 5 ? 'S' : tierIndex >= 2 ? 'A' : tierIndex >= 1 ? 'B' : 'C';
}

// === CHỐNG LẠM PHÁT Ở CẤP CAO ===

/** Chỉ số gốc vẫn tăng đều theo cấp, nhưng phần quy ra tỷ lệ (bạo kích, giá bán, sức thú…) tăng chậm dần sau mốc 150. */
export function softenStat(value: number): number {
  const knee = 150;
  const width = 80;
  return value <= knee ? value : knee + width * Math.log(1 + (value - knee) / width);
}

/** Giá trang bị tăng đều tới cấp 150, sau đó tăng chậm lại để Linh Thạch không mất giá. */
export function getEquipmentPriceLevel(level: number): number {
  return level <= 150 ? level : 150 * Math.sqrt(level / 150);
}

/** Đan dược hồi theo lượng cố định ở cấp thấp, theo phần trăm thanh ở cấp cao (bình 140 hồi ít nhất 15%). */
export function getPotionRestore(flat: number | undefined, max: number): number {
  const base = Math.max(0, flat ?? 0);
  return Math.round(Math.max(base, max * Math.min(0.6, base / 900)));
}

/** Linh thú giữ vai trò hỗ trợ ở cấp cao: sức đánh đi theo cấp chủ nhân từ sau cấp 150. */
export function getPetOwnerLevelMult(ownerLevel: number): number {
  return Math.max(1, ownerLevel / 150);
}
