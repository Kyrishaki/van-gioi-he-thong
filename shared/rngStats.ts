import { BACKGROUND_POOL, BACKGROUND_TIER_WEIGHTS } from './bio';
import { RACE_ORDER, RACE_TIER_WEIGHTS, RACES } from './races';
import { RANK_ORDER, type RankTier } from './ranks';
import { CHARACTER_ORIGINS, ORIGIN_TIER_WEIGHTS } from './story';
import { SYSTEM_TIER_WEIGHTS, SYSTEMS } from './systems';
import { getTalentRank, TALENT_TIER_WEIGHTS, TALENTS } from './talents';
import type { CoinFace } from './types';

export interface RngTierStat {
  rank: RankTier;
  count: number;
  tierPct: number;
  perItemPct: number;
  sampleNames: string[];
  isFlawedTier: boolean;
  isUltraRare: boolean;
}

export type RngCategoryId = 'races' | 'origins' | 'backgrounds' | 'talents' | 'systems';

export interface RngCategoryReport {
  id: RngCategoryId;
  label: string;
  icon: string;
  totalCount: number;
  flawedCount: number;
  lowTierPct: number; // F + D
  highTierPct: number; // S + SSS
  rollNote: string;
  tiers: RngTierStat[];
}

export interface CoinFaceStat {
  face: CoinFace;
  label: string;
  pct: number;
  effect: string;
}

function buildCategoryReport<T>(params: {
  id: RngCategoryId;
  label: string;
  icon: string;
  rollNote: string;
  items: T[];
  getRank: (item: T) => RankTier;
  getName: (item: T) => string;
  weights: Record<RankTier, number>;
}): RngCategoryReport {
  const byTier: Record<RankTier, T[]> = {
    F: [],
    D: [],
    C: [],
    B: [],
    A: [],
    S: [],
    SSS: [],
  };
  for (const it of params.items) {
    byTier[params.getRank(it)].push(it);
  }

  const activeWeightSum = RANK_ORDER.reduce(
    (sum, rk) => (byTier[rk].length > 0 ? sum + params.weights[rk] : sum),
    0
  );

  const tiers: RngTierStat[] = RANK_ORDER.map((rk) => {
    const list = byTier[rk];
    const count = list.length;
    const tierPct =
      count > 0 && activeWeightSum > 0
        ? Number(((params.weights[rk] / activeWeightSum) * 100).toFixed(2))
        : 0;
    const perItemPct = count > 0 ? Number((tierPct / count).toFixed(3)) : 0;
    return {
      rank: rk,
      count,
      tierPct,
      perItemPct,
      sampleNames: list.slice(0, 4).map(params.getName),
      isFlawedTier: rk === 'F',
      isUltraRare: rk === 'S' || rk === 'SSS',
    };
  });

  const flawedCount = tiers.find((t) => t.rank === 'F')?.count ?? 0;
  const lowTierPct = Number(
    tiers
      .filter((t) => t.rank === 'F' || t.rank === 'D')
      .reduce((s, t) => s + t.tierPct, 0)
      .toFixed(2)
  );
  const highTierPct = Number(
    tiers
      .filter((t) => t.rank === 'S' || t.rank === 'SSS')
      .reduce((s, t) => s + t.tierPct, 0)
      .toFixed(2)
  );

  return {
    id: params.id,
    label: params.label,
    icon: params.icon,
    totalCount: params.items.length,
    flawedCount,
    lowTierPct,
    highTierPct,
    rollNote: params.rollNote,
    tiers,
  };
}

export function getAllRngTierReports(): RngCategoryReport[] {
  return [
    buildCategoryReport({
      id: 'races',
      label: 'Tộc Hệ Bản Địa',
      icon: '🧬',
      rollNote: 'Quay 1 Tộc Hệ khởi đầu (quyết định tuyệt kỹ bản mệnh, lãnh địa miễn phí & chỉ số gốc).',
      items: RACE_ORDER.map((rid) => RACES[rid]),
      getRank: (r) => r.rank,
      getName: (r) => r.shortName,
      weights: RACE_TIER_WEIGHTS,
    }),
    buildCategoryReport({
      id: 'origins',
      label: 'Xuất Thân & Cốt Truyện',
      icon: '📖',
      rollNote: 'Quay 1 Xuất Thân (quyết định Linh Thạch khởi đầu, rương/vật phẩm, chỉ số vĩnh viễn & 5 chương truyện).',
      items: CHARACTER_ORIGINS,
      getRank: (o) => o.rank,
      getName: (o) => o.name,
      weights: ORIGIN_TIER_WEIGHTS,
    }),
    buildCategoryReport({
      id: 'backgrounds',
      label: 'Bối Cảnh Xuất Xứ',
      icon: '📜',
      rollNote: 'Quay 1 Bối Cảnh cuộc đời kèm Độ Tuổi ngẫu nhiên (15–62 tuổi), ảnh hưởng trực tiếp chỉ số gốc.',
      items: BACKGROUND_POOL,
      getRank: (b) => b.rank,
      getName: (b) => b.title,
      weights: BACKGROUND_TIER_WEIGHTS,
    }),
    buildCategoryReport({
      id: 'talents',
      label: 'Thiên Phú Bẩm Sinh',
      icon: '🌟',
      rollNote: 'Rút 3 ô không trùng nhau (tỉ lệ bên dưới tính trên mỗi ô rút). Tier F mang tật xấu / giảm chỉ số.',
      items: TALENTS,
      getRank: (t) => getTalentRank(t),
      getName: (t) => t.name,
      weights: TALENT_TIER_WEIGHTS,
    }),
    buildCategoryReport({
      id: 'systems',
      label: 'Hệ Thống Thức Tỉnh',
      icon: '⚡',
      rollNote: 'Quay 1 Hệ Thống (F..SSS). Cấp F mang 3 Debuff nặng & cần cày điểm nâng phiên bản để hóa giải.',
      items: SYSTEMS,
      getRank: (s) => s.rank,
      getName: (s) => s.shortName,
      weights: SYSTEM_TIER_WEIGHTS,
    }),
  ];
}

export function getCoinFlipStats(): CoinFaceStat[] {
  return [
    {
      face: 'yang',
      label: 'Xu Dương (+2)',
      pct: 45,
      effect: '+2 điểm vào chỉ số đang tung (80 xu tổng cộng, 10 xu / chỉ số).',
    },
    {
      face: 'yin',
      label: 'Xu Âm (+1)',
      pct: 45,
      effect: '+1 điểm vào chỉ số đang tung (sàn tối thiểu mỗi chỉ số là 6 điểm).',
    },
    {
      face: 'supreme',
      label: 'Xu Thiên Kim (+5)',
      pct: 5,
      effect: '+5 điểm đột phá vào chỉ số đang tung (hiếm).',
    },
    {
      face: 'dark',
      label: 'Ma Xu Hắc Ám (Ma)',
      pct: 5,
      effect: '+0 điểm nhưng cộng vĩnh viễn +1% Hút Máu & +0.8% Bạo Kích mỗi xu.',
    },
  ];
}
