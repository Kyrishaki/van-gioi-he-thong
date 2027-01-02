import type { Rarity } from './types';

export const RANK_ORDER = ['F', 'D', 'C', 'B', 'A', 'S', 'SSS'] as const;
export type RankTier = (typeof RANK_ORDER)[number];

export interface RankMeta {
  tier: RankTier;
  color: string;
  bg: string;
  border: string;
  powerMult: number;
  skillDmgMult: number;
  skillCdMult: number;
  masteryReq: number;
  evolveGold: number;
  evolveStones: number;
  evolvedPrefix: string;
}

export const RANK_META: Record<RankTier, RankMeta> = {
  F: {
    tier: 'F',
    color: '#94a3b8',
    bg: 'rgba(148, 163, 184, 0.16)',
    border: 'rgba(148, 163, 184, 0.45)',
    powerMult: 1.0,
    skillDmgMult: 1.0,
    skillCdMult: 1.0,
    masteryReq: 40,
    evolveGold: 80,
    evolveStones: 0,
    evolvedPrefix: '',
  },
  D: {
    tier: 'D',
    color: '#22c55e',
    bg: 'rgba(34, 197, 94, 0.16)',
    border: 'rgba(34, 197, 94, 0.5)',
    powerMult: 1.25,
    skillDmgMult: 1.22,
    skillCdMult: 0.94,
    masteryReq: 80,
    evolveGold: 160,
    evolveStones: 1,
    evolvedPrefix: 'Tinh Thông',
  },
  C: {
    tier: 'C',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.55)',
    powerMult: 1.55,
    skillDmgMult: 1.48,
    skillCdMult: 0.88,
    masteryReq: 140,
    evolveGold: 280,
    evolveStones: 2,
    evolvedPrefix: 'Đại Thành',
  },
  B: {
    tier: 'B',
    color: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.18)',
    border: 'rgba(168, 85, 247, 0.6)',
    powerMult: 1.95,
    skillDmgMult: 1.8,
    skillCdMult: 0.82,
    masteryReq: 230,
    evolveGold: 450,
    evolveStones: 3,
    evolvedPrefix: 'Viên Mãn',
  },
  A: {
    tier: 'A',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.18)',
    border: 'rgba(245, 158, 11, 0.65)',
    powerMult: 2.5,
    skillDmgMult: 2.18,
    skillCdMult: 0.76,
    masteryReq: 360,
    evolveGold: 750,
    evolveStones: 5,
    evolvedPrefix: 'Cực Đạo',
  },
  S: {
    tier: 'S',
    color: '#f43f5e',
    bg: 'rgba(244, 63, 94, 0.2)',
    border: 'rgba(244, 63, 94, 0.7)',
    powerMult: 3.15,
    skillDmgMult: 2.65,
    skillCdMult: 0.7,
    masteryReq: 550,
    evolveGold: 1300,
    evolveStones: 8,
    evolvedPrefix: 'Thần Cấp',
  },
  SSS: {
    tier: 'SSS',
    color: '#fde047',
    bg: 'linear-gradient(135deg, rgba(250, 204, 21, 0.28), rgba(244, 63, 94, 0.28))',
    border: '#fde047',
    powerMult: 4.1,
    skillDmgMult: 3.35,
    skillCdMult: 0.62,
    masteryReq: 0,
    evolveGold: 0,
    evolveStones: 0,
    evolvedPrefix: 'Hồng Mông',
  },
};

export function toRankTier(raw?: string): RankTier {
  if (!raw) return 'F';
  const upper = raw.toUpperCase();
  if ((RANK_ORDER as readonly string[]).includes(upper)) return upper as RankTier;
  switch (raw) {
    case 'common':
      return 'F';
    case 'uncommon':
      return 'D';
    case 'rare':
      return 'C';
    case 'epic':
      return 'B';
    case 'legendary':
      return 'A';
    case 'mythic':
      return 'SSS';
    default:
      return 'F';
  }
}

export function rankToLegacyRarity(rank: RankTier): Rarity {
  switch (rank) {
    case 'F':
      return 'common';
    case 'D':
      return 'uncommon';
    case 'C':
      return 'rare';
    case 'B':
      return 'epic';
    case 'A':
    case 'S':
      return 'legendary';
    case 'SSS':
      return 'mythic';
  }
}

export function getNextRank(rank: RankTier): RankTier | null {
  const idx = RANK_ORDER.indexOf(rank);
  if (idx < 0 || idx >= RANK_ORDER.length - 1) return null;
  return RANK_ORDER[idx + 1];
}

export function rollRankTier(lukBonus = 0, tierBoost = 0, minRank: RankTier = 'F'): RankTier {
  const r = Math.random() * 100 - Math.min(28, lukBonus * 0.35);
  let idx = 0;
  if (r < 1.8) idx = 6; // SSS
  else if (r < 5.5) idx = 5; // S
  else if (r < 13) idx = 4; // A
  else if (r < 26) idx = 3; // B
  else if (r < 48) idx = 2; // C
  else if (r < 74) idx = 1; // D
  else idx = 0; // F

  const minIdx = RANK_ORDER.indexOf(minRank);
  idx = Math.min(RANK_ORDER.length - 1, Math.max(minIdx, idx + tierBoost));
  return RANK_ORDER[idx];
}

export function getCharacterRank(powerScore: number, level: number): RankTier {
  // Mốc ứng với lực chiến thường gặp quanh cấp 9, 30, 100, 400, 1.600 và 5.300.
  const score = powerScore + level * 25;
  if (score >= 4_000_000) return 'SSS';
  if (score >= 1_200_000) return 'S';
  if (score >= 300_000) return 'A';
  if (score >= 50_000) return 'B';
  if (score >= 12_000) return 'C';
  if (score >= 3_000) return 'D';
  return 'F';
}
