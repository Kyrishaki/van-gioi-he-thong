import React from 'react';
import type { RankTier } from '../../../shared/ranks';
import { RANK_META, toRankTier } from '../../../shared/ranks';

interface Props {
  rank?: string;
  size?: 'xs' | 'sm' | 'md';
}

export const RankBadge: React.FC<Props> = ({ rank, size = 'xs' }) => {
  const tier: RankTier = toRankTier(rank);
  const meta = RANK_META[tier];
  const sizeCls =
    size === 'md'
      ? 'px-2 py-0.5 text-xs'
      : size === 'sm'
        ? 'px-1.5 py-0.5 text-[11px]'
        : 'px-1.5 py-0.5 text-[10px]';

  return (
    <span
      className={`font-mono-num inline-flex items-center justify-center rounded-[4px] font-semibold tracking-wide ${sizeCls}`}
      style={{
        color: meta.color,
        backgroundColor: meta.bg,
        border: `1px solid ${meta.border}`,
      }}
    >
      {tier}
    </span>
  );
};
