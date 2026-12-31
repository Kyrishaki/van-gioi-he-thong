import { getCharacterCapabilities } from './capabilities';
import type { WildDepthId } from './numericCombat';
import type { CharacterProgressionState, CharacterState, FeatureUnlockId } from './types';

export const ALL_FEATURE_UNLOCK_IDS: FeatureUnlockId[] = [
  'auto_pilot',
  'fishing',
  'farm',
  'pets',
  'craft',
  'rift',
  'pvp',
  'faction',
];

export interface ProgressionRewardItem {
  templateId: string;
  count: number;
  label: string;
}

export interface ProgressionMilestoneDef {
  id: string;
  chapter: number;
  chapterTitle: string;
  title: string;
  featureId: FeatureUnlockId;
  featureLabel: string;
  requirementLabel: string;
  rewardGold: number;
  rewardExp: number;
  rewardItems: ProgressionRewardItem[];
  fateId: string;
  fateTitle: string;
  fateStory: string;
  fateHint: string;
}

export const PROGRESSION_MILESTONES: ProgressionMilestoneDef[] = [
  {
    id: 'ms_autopilot',
    chapter: 1,
    chapterTitle: 'Chương 1: Khởi Nguyên Tu Luyện',
    title: 'Đánh Thức Khôi Lỗi Hộ Vệ',
    featureId: 'auto_pilot',
    featureLabel: 'Auto-Pilot [F8]',
    requirementLabel: 'Hạ gục 6 quái vật hoặc đạt Lv.3',
    rewardGold: 35,
    rewardExp: 40,
    rewardItems: [],
    fateId: 'fate_puppet_soul',
    fateTitle: 'Tàn Hồn Khôi Lỗi Trợ Chiến',
    fateStory: 'Trong lúc dò tìm, bạn nhặt được linh hạch khôi lỗi cổ tự nhập vào thức hải, giúp tự động dò quái & xuất chiêu.',
    fateHint: 'Dò tìm ngoài hoang dã để có cơ hội gặp tàn hồn khôi lỗi.',
  },
  {
    id: 'ms_fishing',
    chapter: 1,
    chapterTitle: 'Chương 1: Khởi Nguyên Tu Luyện',
    title: 'Bến Nước & Cần Câu Đầu Tiên',
    featureId: 'fishing',
    featureLabel: 'Câu cá',
    requirementLabel: 'Hạ 4 quái & cộng ít nhất 1 điểm thuộc tính',
    rewardGold: 45,
    rewardExp: 60,
    rewardItems: [
      { templateId: 'tool_fishing_rod', count: 1, label: 'Cần Câu Trúc' },
      { templateId: 'bait_worm', count: 5, label: 'Mồi Giun' },
    ],
    fateId: 'fate_old_angler',
    fateTitle: 'Lão Ngư Ông Tặng Cần',
    fateStory: 'Một lão ngư ẩn sĩ bên suối thấy bạn tâm tính kiên định, bèn tặng lại cần trúc và ít mồi giun linh khí.',
    fateHint: 'Có thể tình cờ gặp một lão ngư khi dò tìm.',
  },
  {
    id: 'ms_farm',
    chapter: 2,
    chapterTitle: 'Chương 2: Tự Cung Tự Cấp',
    title: 'Khai Hoang Linh Điền',
    featureId: 'farm',
    featureLabel: 'Trồng trọt',
    requirementLabel: 'Đạt Lv.5 hoặc hạ 15 quái',
    rewardGold: 55,
    rewardExp: 75,
    rewardItems: [
      { templateId: 'tool_farm_hoe', count: 1, label: 'Cuốc Linh Điền' },
      { templateId: 'seed_linh_thao', count: 4, label: 'Hạt Thanh Linh Thảo' },
      { templateId: 'seed_huyet_sam', count: 2, label: 'Hạt Huyết Sâm' },
    ],
    fateId: 'fate_abandoned_garden',
    fateTitle: 'Phát Hiện Linh Điền Hoang',
    fateStory: 'Sau bụi rậm là mảnh đất linh điền bị bỏ hoang vẫn còn vương vài hạt giống và một chiếc cuốc linh khí.',
    fateHint: 'Linh điền hoang có thể ẩn giấu khi dò tìm ở vùng ven.',
  },
  {
    id: 'ms_pets',
    chapter: 3,
    chapterTitle: 'Chương 3: Ngự Thú Đồng Hành',
    title: 'Khai Mở Ấn Ngự Thú',
    featureId: 'pets',
    featureLabel: 'Thú cưng & Bắt thú [C]',
    requirementLabel: 'Đạt Lv.12 hoặc hạ 35 quái',
    rewardGold: 70,
    rewardExp: 95,
    rewardItems: [
      { templateId: 'orb_basic', count: 5, label: 'Ngự Thú Hoàn' },
      { templateId: 'pet_kibble', count: 3, label: 'Lương Khô Linh Thú' },
    ],
    fateId: 'fate_beast_jade',
    fateTitle: 'Cổ Ngọc Ngự Thú',
    fateStory: 'Một viên cổ ngọc rung động bên xác yêu thú cổ đại, truyền thụ pháp môn kết khế ước và thu phục linh thú.',
    fateHint: 'Dò tìm sâu hơn có thể nhặt được cổ ngọc ngự thú.',
  },
  {
    id: 'ms_craft',
    chapter: 4,
    chapterTitle: 'Chương 4: Bách Nghệ Lò Rèn & Đan Đạo',
    title: 'Kế Thừa Lò Rèn & Đan Đỉnh',
    featureId: 'craft',
    featureLabel: 'Chế tạo (Rèn & Luyện Đan)',
    requirementLabel: 'Đạt Lv.8 hoặc hạ 24 quái',
    rewardGold: 90,
    rewardExp: 120,
    rewardItems: [
      { templateId: 'tool_smith_hammer', count: 1, label: 'Búa Rèn' },
      { templateId: 'tool_alchemy_cauldron', count: 1, label: 'Đan Đỉnh Sơ Cấp' },
      { templateId: 'mat_huyen_thiet', count: 3, label: 'Huyền Thiết' },
      { templateId: 'mat_thao_duoc', count: 4, label: 'Thảo Dược' },
    ],
    fateId: 'fate_ancient_forge',
    fateTitle: 'Di Tích Lò Rèn & Đan Đỉnh Cổ',
    fateStory: 'Cánh cửa đá hé mở lộ ra phòng chế tác bỏ quên của một vị đại sư, còn nguyên búa rèn và đan đỉnh.',
    fateHint: 'Di tích cổ đại có thể xuất hiện ngẫu nhiên khi dò tìm.',
  },
  {
    id: 'ms_rift',
    chapter: 5,
    chapterTitle: 'Chương 5: Khai Mở Vạn Giới',
    title: 'Giải Ấn Cổ Đồ 7 Giới Vực',
    featureId: 'rift',
    featureLabel: 'Bản đồ & Phó bản',
    requirementLabel: 'Đạt Lv.15, hạ 1 Boss hoặc hạ 50 quái',
    rewardGold: 120,
    rewardExp: 160,
    rewardItems: [],
    fateId: 'fate_portal_map_shard',
    fateTitle: 'Mảnh Cổ Đồ Truyền Tống',
    fateStory: 'Mảnh da dê phát sáng vẽ rõ tọa độ 7 giới vực và các cổng bí cảnh ẩn giấu khắp Vạn Giới.',
    fateHint: 'Người hữu duyên có thể nhặt được mảnh cổ đồ khi dò tìm.',
  },
  {
    id: 'ms_pvp',
    chapter: 6,
    chapterTitle: 'Chương 6: Tranh Phong Thiên Hạ',
    title: 'Thiếp Mời Đài Luận Võ',
    featureId: 'pvp',
    featureLabel: 'Đấu trường PvP',
    requirementLabel: 'Đạt Lv.20 hoặc hạ 70 quái',
    rewardGold: 150,
    rewardExp: 180,
    rewardItems: [],
    fateId: 'fate_arena_invite',
    fateTitle: 'Thiếp Mời Đài Luận Võ',
    fateStory: 'Một kiếm khách bí ẩn giao đấu bất phân thắng bại rồi để lại kim thiếp mở cửa Đài Luận Võ.',
    fateHint: 'Gặp gỡ cao thủ du hành khi dò tìm để nhận thiếp mời.',
  },
  {
    id: 'ms_faction',
    chapter: 6,
    chapterTitle: 'Chương 6: Tranh Phong Thiên Hạ',
    title: 'Lệnh Bài Tông Môn',
    featureId: 'faction',
    featureLabel: 'Bang hội & Thành trì',
    requirementLabel: 'Đạt Lv.25 và đã mở Bản đồ 7 Giới vực',
    rewardGold: 160,
    rewardExp: 180,
    rewardItems: [],
    fateId: 'fate_sect_token',
    fateTitle: 'Lệnh Bài Tông Môn Cổ',
    fateStory: 'Tấm lệnh bài bằng đồng đen chứng nhận tư cách nghị sự cùng các thế lực Bang hội & Thành trì.',
    fateHint: 'Chân truyền tông môn xưa có thể còn lưu lại khi dò tìm.',
  },
];

export const PROGRESSION_MILESTONE_MAP: Record<string, ProgressionMilestoneDef> = Object.fromEntries(
  PROGRESSION_MILESTONES.map((m) => [m.id, m])
);

export function createInitialProgressionState(initialUnlocked: FeatureUnlockId[] = []): CharacterProgressionState {
  return {
    unlockedFeatures: Array.from(new Set(initialUnlocked)),
    claimedMilestoneIds: [],
    discoveredFateIds: [],
  };
}

function getAllocatedStatSum(char: CharacterState): number {
  return Object.values(char.allocatedStats ?? {}).reduce((sum, v) => sum + (v ?? 0), 0);
}

export function isFeatureUnlocked(
  char: CharacterState,
  featureId: FeatureUnlockId,
  bypassAll = false
): boolean {
  if (bypassAll) return true;
  if (char.progression?.unlockedFeatures?.includes(featureId)) return true;

  // Allow life-skill features if character already has innate affinity, tools, or progress
  if (featureId === 'fishing' || featureId === 'farm' || featureId === 'pets' || featureId === 'craft') {
    const caps = getCharacterCapabilities(char);
    if (featureId === 'fishing') return caps.fishing.unlocked;
    if (featureId === 'farm') return caps.farming.unlocked;
    if (featureId === 'pets') return caps.pets.unlocked;
    if (featureId === 'craft') return caps.forging.unlocked || caps.alchemy.unlocked;
  }

  return false;
}

export function getMilestoneStatus(
  char: CharacterState,
  milestoneId: string,
  bypassAll = false
): {
  current: number;
  target: number;
  percent: number;
  ready: boolean;
  claimed: boolean;
  unlocked: boolean;
  unlockedViaFate: boolean;
} {
  const def = PROGRESSION_MILESTONE_MAP[milestoneId];
  if (!def) {
    return { current: 0, target: 1, percent: 0, ready: false, claimed: false, unlocked: false, unlockedViaFate: false };
  }

  const prog = char.progression;
  const claimed = Boolean(prog?.claimedMilestoneIds?.includes(def.id));
  const unlockedViaFate = Boolean(prog?.discoveredFateIds?.includes(def.fateId));
  const unlocked = isFeatureUnlocked(char, def.featureId, bypassAll);

  const allocSum = getAllocatedStatSum(char);
  let current = 0;
  let target = 1;
  let met = false;

  switch (def.id) {
    case 'ms_autopilot':
      target = 6;
      current = char.level >= 3 ? 6 : Math.min(target, char.kills ?? 0);
      met = char.level >= 3 || (char.kills ?? 0) >= 6;
      break;
    case 'ms_fishing':
      target = 5;
      current = Math.min(4, char.kills ?? 0) + (allocSum >= 1 ? 1 : 0);
      met = (char.kills ?? 0) >= 4 && allocSum >= 1;
      break;
    case 'ms_farm':
      target = 15;
      current = char.level >= 5 ? 15 : Math.min(15, char.kills ?? 0);
      met = char.level >= 5 || (char.kills ?? 0) >= 15;
      break;
    case 'ms_pets':
      target = 35;
      current = char.level >= 12 ? 35 : Math.min(35, char.kills ?? 0);
      met = char.level >= 12 || (char.kills ?? 0) >= 35;
      break;
    case 'ms_craft':
      target = 24;
      current = char.level >= 8 ? 24 : Math.min(24, char.kills ?? 0);
      met = char.level >= 8 || (char.kills ?? 0) >= 24;
      break;
    case 'ms_rift':
      target = 50;
      current = char.level >= 15 || (char.bossKills ?? 0) >= 1 ? 50 : Math.min(50, char.kills ?? 0);
      met = char.level >= 15 || (char.bossKills ?? 0) >= 1 || (char.kills ?? 0) >= 50;
      break;
    case 'ms_pvp':
      target = 70;
      current = char.level >= 20 ? 70 : Math.min(70, char.kills ?? 0);
      met = char.level >= 20 || (char.kills ?? 0) >= 70;
      break;
    case 'ms_faction': {
      const riftOk = isFeatureUnlocked(char, 'rift', bypassAll);
      target = 2;
      current = (char.level >= 25 ? 1 : 0) + (riftOk ? 1 : 0);
      met = char.level >= 25 && riftOk;
      break;
    }
  }

  return {
    current,
    target,
    percent: claimed || unlocked ? 100 : Math.max(0, Math.min(100, Math.round((current / Math.max(1, target)) * 100))),
    ready: !claimed && met,
    claimed,
    unlocked,
    unlockedViaFate,
  };
}

export function getNextActiveMilestone(
  char: CharacterState,
  bypassAll = false
): { def: ProgressionMilestoneDef; status: ReturnType<typeof getMilestoneStatus> } | null {
  let firstPending: { def: ProgressionMilestoneDef; status: ReturnType<typeof getMilestoneStatus> } | null = null;
  for (const def of PROGRESSION_MILESTONES) {
    const status = getMilestoneStatus(char, def.id, bypassAll);
    if (status.ready && !status.claimed) {
      return { def, status };
    }
    if (!status.claimed && !status.unlocked && !firstPending) {
      firstPending = { def, status };
    }
  }
  return firstPending;
}

export function getLockedFeatureUnlockGuide(char: CharacterState, featureId: FeatureUnlockId): string {
  const def = PROGRESSION_MILESTONES.find((m) => m.featureId === featureId);
  if (!def) return 'Hoàn thành nhiệm vụ Tiến trình để mở khóa tính năng này.';
  const st = getMilestoneStatus(char, def.id);
  return `Yêu cầu: ${def.requirementLabel} (${st.current}/${st.target}) — hoặc gặp cơ duyên "${def.fateTitle}" khi Dò tìm.`;
}

export function isDepthTierUnlocked(
  char: CharacterState,
  depthId: WildDepthId,
  bypassAll = false
): { unlocked: boolean; reason?: string } {
  if (bypassAll || depthId === 'tutorial') return { unlocked: true };
  if (depthId === 'outskirts') {
    const ok = char.level >= 5 || (char.kills ?? 0) >= 12;
    return ok ? { unlocked: true } : { unlocked: false, reason: 'Cần Lv.5 hoặc hạ 12 quái' };
  }
  if (depthId === 'deep_wild') {
    const ok = char.level >= 15 || (char.kills ?? 0) >= 40;
    return ok ? { unlocked: true } : { unlocked: false, reason: 'Cần Lv.15 hoặc hạ 40 quái' };
  }
  const ok = char.level >= 30 || isFeatureUnlocked(char, 'rift', false);
  return ok ? { unlocked: true } : { unlocked: false, reason: 'Cần Lv.30 hoặc mở khóa Bản đồ' };
}

export function rollSerendipityFate(
  char: CharacterState,
  rng: () => number = Math.random
): { milestone: ProgressionMilestoneDef; rolled: number; chancePct: number } | null {
  const locked = PROGRESSION_MILESTONES.filter((m) => !isFeatureUnlocked(char, m.featureId, false));
  if (locked.length === 0) return null;

  const totalLuk = (char.baseStats?.luk ?? 10) + (char.allocatedStats?.luk ?? 0);
  const chancePct = Math.min(22, Math.round(10 + totalLuk * 0.2));
  const rolled = Math.floor(rng() * 100) + 1;
  if (rolled > chancePct) return null;

  const pool = locked.slice(0, Math.min(2, locked.length));
  const pickRoll = rng();
  const chosen = pool.length >= 2 && pickRoll >= 0.7 ? pool[1] : pool[0];

  return { milestone: chosen, rolled, chancePct };
}
