import type { CharacterState, ProfessionId } from './types';

export type FeatureCapabilityId = 'fishing' | 'forging' | 'alchemy' | 'farming' | 'pets' | 'appraisal';

export interface CapabilityStatus {
  id: FeatureCapabilityId;
  label: string;
  unlocked: boolean;
  sourceLabel?: string;
  unlockHint: string;
  toolTemplateId: string;
}

export type CharacterCapabilities = Record<FeatureCapabilityId, CapabilityStatus>;

export interface CapabilityInput {
  talents: string[];
  systemId: string;
  story?: { originId?: string } | null;
  bio?: { backgroundId?: string } | null;
  inventory?: Array<{ templateId: string; category?: string; quantity: number }>;
  unlockedProfessions?: ProfessionId[];
  fishing?: { rodRank?: string; totalCatches?: number } | null;
  profession?: { alchemyLevel?: number; totalBrewed?: number } | null;
  farm?: { plots?: Array<{ seedId?: string | null }> } | null;
  pets?: unknown[];
  captures?: number;
}

interface AffinityRule {
  id: FeatureCapabilityId;
  label: string;
  profession?: ProfessionId;
  toolTemplateIds: string[];
  toolTemplateId: string;
  talents: Set<string>;
  systems: Set<string>;
  origins: Set<string>;
  backgrounds: Set<string>;
  unlockHint: string;
}

const AFFINITY_RULES: Record<FeatureCapabilityId, AffinityRule> = {
  fishing: {
    id: 'fishing',
    label: 'Câu Cá',
    profession: 'angler',
    toolTemplateIds: ['tool_fishing_rod'],
    toolTemplateId: 'tool_fishing_rod',
    talents: new Set(['thuy_linh_can_trung']),
    systems: new Set(['river_angler_sys']),
    origins: new Set(['nguoi_lai_do', 'tho_lan_mo_ngoc']),
    backgrounds: new Set([
      'bg_fisher_orphan',
      'bg_shell_gatherer',
      'bg_lighthouse_keeper',
      'bg_mystery_island_lord',
    ]),
    unlockHint:
      'Chưa có Cần Câu hoặc thiên phú/nghề Ngư Ông! Hãy mua Cần Câu Trúc (60 LT) tại Thương Hội [M] hoặc mở nghề Ngư Ông trong [I].',
  },
  forging: {
    id: 'forging',
    label: 'Rèn Vũ Khí & Cường Hóa',
    profession: 'blacksmith',
    toolTemplateIds: ['tool_smith_hammer'],
    toolTemplateId: 'tool_smith_hammer',
    talents: new Set([
      'kheo_tay_sua_do',
      'co_quan_dai_su',
      'tay_vang_ren_do',
      'than_tuong_chuc_phuc',
      'sang_the_linh_can_cuc_dao',
    ]),
    systems: new Set(['forge_god', 'enhance', 'kitchen_knife_sys', 'battle_puppet_sys']),
    origins: new Set(['than_tuong_tai_lam', 'thien_co_cac_chu', 'hoc_do_luyen_khi']),
    backgrounds: new Set([
      'bg_blacksmith_apprentice',
      'bg_royal_goldsmith',
      'bg_secret_forge_master',
      'bg_cart_carpenter',
    ]),
    unlockHint:
      'Chưa có Búa Rèn hoặc kỹ năng/thiên phú Rèn! Hãy mua Búa Rèn & Đồ Phổ (80 LT) tại Thương Hội [M] hoặc mở nghề Thợ Rèn trong [I].',
  },
  alchemy: {
    id: 'alchemy',
    label: 'Luyện Đan, Chế Dược & Nấu Ăn',
    profession: 'alchemist',
    toolTemplateIds: ['tool_alchemy_cauldron'],
    toolTemplateId: 'tool_alchemy_cauldron',
    talents: new Set([
      'luyen_dan_ky_tai',
      'duoc_vuong_truyen_nhan',
      'van_co_duoc_dinh_the',
      'sang_the_linh_can_cuc_dao',
    ]),
    systems: new Set([
      'pill_cauldron',
      'poison_brewer_sys',
      'all_fire_alchemy_sys',
      'kitchen_knife_sys',
      'gourmet',
      'doctor_urban',
    ]),
    origins: new Set([
      'phu_bep_tuu_lau',
      'duoc_dong',
      'chuong_quy_duoc_duong',
      'luyen_dan_tong_su_tre',
    ]),
    backgrounds: new Set([
      'bg_herb_village',
      'bg_apocalypse_bartender',
      'bg_pill_saint_disciple',
    ]),
    unlockHint:
      'Chưa có Đan Đỉnh hoặc thiên phú Luyện Đan/Nấu Ăn! Hãy mua Đan Đỉnh Sơ Cấp (75 LT) tại Thương Hội [M] hoặc mở nghề Luyện Đan Sư trong [I].',
  },
  farming: {
    id: 'farming',
    label: 'Linh Điền & Trồng Trọt',
    profession: 'botanist',
    toolTemplateIds: ['tool_farm_hoe'],
    toolTemplateId: 'tool_farm_hoe',
    talents: new Set([
      'mat_tinh_tim_co',
      'than_nong_tai_the',
      'thien_dia_linh_vien',
      'sang_the_linh_can_cuc_dao',
    ]),
    systems: new Set(['rusty_hoe', 'farm_god']),
    origins: new Set(['duoc_dong']),
    backgrounds: new Set(['bg_herb_village', 'bg_shepherd_plains']),
    unlockHint:
      'Chưa có Cuốc Linh Điền hoặc thiên phú Nông/Thảo Dược! Hãy mua Cuốc Linh Điền (65 LT) tại Thương Hội [M] hoặc mở nghề Dược Thảo Sư trong [I].',
  },
  pets: {
    id: 'pets',
    label: 'Linh Thú & Ngự Thú',
    profession: 'tamer',
    toolTemplateIds: ['orb_basic', 'orb_rare', 'orb_epic'],
    toolTemplateId: 'orb_basic',
    talents: new Set(['linh_hon_cong_huong', 'van_thu_chi_chu', 'ngu_thu_hoang_gia']),
    systems: new Set(['beast_tamer', 'apocalypse_base', 'battle_puppet_sys', 'bounty_hunter_sys']),
    origins: new Set(['tho_san_tho', 'tho_san', 'linh_thu_dong_hanh', 'ngu_thu_hoang_toc']),
    backgrounds: new Set(['bg_shepherd_plains', 'bg_legendary_boss_hunter']),
    unlockHint:
      'Chưa có Ngự Thú Hoàn hoặc thiên phú Ngự Thú! Hãy mua Ngự Thú Hoàn (22 LT) tại Thương Hội [M] hoặc mở nghề Ngự Thú Sư trong [I].',
  },
  appraisal: {
    id: 'appraisal',
    label: 'Thẩm Định Quái Vật',
    toolTemplateIds: ['book_appraisal'],
    toolTemplateId: 'book_appraisal',
    talents: new Set(['thien_nhan_do_vat', 'thien_menh_chi_nhan', 'sang_the_linh_can_cuc_dao']),
    systems: new Set(['enhance']),
    origins: new Set(['chi_huy_trinh_sat', 'hoc_gia_thap_ma_phap']),
    backgrounds: new Set(['bg_mist_scout', 'bg_forbidden_library_scholar', 'bg_library_clerk']),
    unlockHint:
      'Chưa có kỹ năng Thẩm Định! Hãy mua Bí Kíp Thẩm Định Chi Nhãn (120 LT) tại Thương Hội [M] hoặc sở hữu Thiên Nhãn / Hệ Thống Giám Định.',
  },
};

export function hasInnateAffinity(params: {
  talents: string[];
  systemId: string;
  originId?: string;
  backgroundId?: string;
}): Record<FeatureCapabilityId, boolean> {
  const check = (capId: FeatureCapabilityId): boolean => {
    const r = AFFINITY_RULES[capId];
    if (r.systems.has(params.systemId)) return true;
    if (params.originId && r.origins.has(params.originId)) return true;
    if (params.backgroundId && r.backgrounds.has(params.backgroundId)) return true;
    return params.talents.some((tid) => r.talents.has(tid));
  };

  return {
    fishing: check('fishing'),
    forging: check('forging'),
    alchemy: check('alchemy'),
    farming: check('farming'),
    pets: check('pets'),
    appraisal: check('appraisal'),
  };
}

function evaluateSingleCapability(
  capId: FeatureCapabilityId,
  char: CapabilityInput,
  bypassAll: boolean
): CapabilityStatus {
  const rule = AFFINITY_RULES[capId];
  if (bypassAll) {
    return {
      id: capId,
      label: rule.label,
      unlocked: true,
      sourceLabel: 'Admin God Mode',
      unlockHint: rule.unlockHint,
      toolTemplateId: rule.toolTemplateId,
    };
  }

  let sourceLabel: string | undefined;

  if (rule.profession && char.unlockedProfessions?.includes(rule.profession)) {
    sourceLabel = 'Nghề nghiệp đã mở';
  } else if (
    char.inventory?.some(
      (it) =>
        it.quantity > 0 &&
        (rule.toolTemplateIds.includes(it.templateId) ||
          (capId === 'pets' && it.category === 'capture_orb'))
    )
  ) {
    sourceLabel = 'Công cụ trong túi';
  } else if (rule.systems.has(char.systemId)) {
    sourceLabel = 'Hệ Thống bản mệnh';
  } else if (char.story?.originId && rule.origins.has(char.story.originId)) {
    sourceLabel = 'Xuất thân';
  } else if (char.bio?.backgroundId && rule.backgrounds.has(char.bio.backgroundId)) {
    sourceLabel = 'Bối cảnh';
  } else if (char.talents?.some((tid) => rule.talents.has(tid))) {
    sourceLabel = 'Thiên phú';
  } else if (
    capId === 'fishing' &&
    ((char.fishing?.rodRank && char.fishing.rodRank !== 'F') || (char.fishing?.totalCatches ?? 0) > 0)
  ) {
    sourceLabel = 'Kinh nghiệm câu cá';
  } else if (
    capId === 'alchemy' &&
    ((char.profession?.alchemyLevel ?? 1) > 1 || (char.profession?.totalBrewed ?? 0) > 0)
  ) {
    sourceLabel = 'Kinh nghiệm luyện đan';
  } else if (
    capId === 'farming' &&
    (char.farm?.plots ?? []).some((p) => Boolean(p.seedId))
  ) {
    sourceLabel = 'Đất đang canh tác';
  } else if (
    capId === 'pets' &&
    ((char.pets?.length ?? 0) > 0 || (char.captures ?? 0) > 0)
  ) {
    sourceLabel = 'Linh thú đồng hành';
  }

  return {
    id: capId,
    label: rule.label,
    unlocked: Boolean(sourceLabel),
    sourceLabel,
    unlockHint: rule.unlockHint,
    toolTemplateId: rule.toolTemplateId,
  };
}

export function getCharacterCapabilities(
  char: CapabilityInput,
  options?: { bypassAll?: boolean }
): CharacterCapabilities {
  const bypass = Boolean(options?.bypassAll);
  return {
    fishing: evaluateSingleCapability('fishing', char, bypass),
    forging: evaluateSingleCapability('forging', char, bypass),
    alchemy: evaluateSingleCapability('alchemy', char, bypass),
    farming: evaluateSingleCapability('farming', char, bypass),
    pets: evaluateSingleCapability('pets', char, bypass),
    appraisal: evaluateSingleCapability('appraisal', char, bypass),
  };
}

export function canAccessModal(
  char: CapabilityInput,
  modalId: string,
  bypassAll = false
): { allowed: boolean; reason?: string } {
  const caps = getCharacterCapabilities(char, { bypassAll });
  if (modalId === 'fishing') {
    return caps.fishing.unlocked
      ? { allowed: true }
      : { allowed: false, reason: caps.fishing.unlockHint };
  }
  if (modalId === 'craft') {
    return caps.forging.unlocked || caps.alchemy.unlocked
      ? { allowed: true }
      : {
          allowed: false,
          reason:
            'Chưa có kỹ năng/công cụ Rèn hoặc Luyện Đan! Hãy mua Búa Rèn (80 LT) hoặc Đan Đỉnh (75 LT) tại Thương Hội [M].',
        };
  }
  if (modalId === 'farm') {
    return caps.farming.unlocked
      ? { allowed: true }
      : { allowed: false, reason: caps.farming.unlockHint };
  }
  if (modalId === 'pets') {
    return caps.pets.unlocked
      ? { allowed: true }
      : { allowed: false, reason: caps.pets.unlockHint };
  }
  return { allowed: true };
}

export function getToolUnlockLabel(templateId: string): string | null {
  switch (templateId) {
    case 'tool_fishing_rod':
      return 'Câu Cá [N]';
    case 'tool_smith_hammer':
      return 'Rèn Vũ Khí & Cường Hóa [K]';
    case 'tool_alchemy_cauldron':
      return 'Luyện Đan, Chế Dược & Nấu Ăn [K]';
    case 'tool_farm_hoe':
      return 'Linh Điền & Trồng Trọt [G]';
    case 'orb_basic':
    case 'orb_rare':
    case 'orb_epic':
      return 'Linh Thú & Bắt Thú [P]/[C]';
    case 'book_appraisal':
      return 'Kỹ Năng Thẩm Định [Tab]';
    default:
      return null;
  }
}

export type _EnsureCharCompat = Pick<
  CharacterState,
  'talents' | 'systemId' | 'story' | 'bio' | 'inventory' | 'unlockedProfessions' | 'fishing' | 'profession' | 'farm' | 'pets' | 'captures'
>;
