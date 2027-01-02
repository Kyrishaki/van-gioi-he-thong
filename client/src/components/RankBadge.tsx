import React from 'react';
import type { RankTier } from '../../../shared/ranks';
import { toRankTier } from '../../../shared/ranks';

interface Props {
  rank?: string;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
}

const RANK_LABEL: Record<RankTier, string> = {
  F: 'Phổ Thông',
  D: 'Tinh Thông',
  C: 'Đại Thành',
  B: 'Viên Mãn',
  A: 'Cực Đạo',
  S: 'Thần Cấp',
  SSS: 'Hồng Mông',
};

/** Hạng thấp nền nhạt, từ A trở lên nền đặc để đồ quý nổi lên ngay */
const RANK_TONE: Record<RankTier, string> = {
  F: 'bg-raise text-ink-2',
  D: 'bg-jade-wash text-jade-ink',
  C: 'bg-azure-wash text-azure-ink',
  B: 'bg-plum-wash text-plum-ink',
  A: 'bg-azure text-white',
  S: 'bg-cinnabar text-white',
  SSS: 'bg-gold text-ink',
};

const RankGlyph: React.FC<{ tier: RankTier; sizePx: number }> = ({ tier, sizePx }) => {
  const common = {
    width: sizePx,
    height: sizePx,
    viewBox: '0 0 12 12',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    'aria-hidden': true as const,
    className: 'shrink-0',
  };

  switch (tier) {
    case 'F':
      return (
        <svg {...common}>
          <path d="M2.5 6H9.5" strokeLinecap="round" />
        </svg>
      );
    case 'D':
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="3.4" />
        </svg>
      );
    case 'C':
      return (
        <svg {...common}>
          <polygon points="6,2.2 9.8,9.2 2.2,9.2" strokeLinejoin="round" />
        </svg>
      );
    case 'B':
      return (
        <svg {...common}>
          <polygon points="6,1.8 10.2,6 6,10.2 1.8,6" strokeLinejoin="round" />
        </svg>
      );
    case 'A':
      return (
        <svg {...common}>
          <path
            d="M6 1.2L7.3 4.7L10.8 6L7.3 7.3L6 10.8L4.7 7.3L1.2 6L4.7 4.7Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );
    case 'S':
      return (
        <svg {...common}>
          <polygon points="6,1.5 9.8,8.3 2.2,8.3" strokeLinejoin="round" strokeWidth={1.25} />
          <polygon points="6,10.5 9.8,3.7 2.2,3.7" strokeLinejoin="round" strokeWidth={1.25} />
        </svg>
      );
    case 'SSS':
      return (
        <svg {...common}>
          <path
            d="M6 0.8L7.2 4.2L10.6 3L8.2 6L10.6 9L7.2 7.8L6 11.2L4.8 7.8L1.4 9L3.8 6L1.4 3L4.8 4.2Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );
  }
};

export const RankBadge: React.FC<Props> = ({ rank, size = 'xs', showLabel = false }) => {
  const tier: RankTier = toRankTier(rank);
  const label = RANK_LABEL[tier];
  const fullLabel = `Hạng ${tier} · ${label}`;

  const tone = RANK_TONE[tier];

  const sizeCls =
    size === 'md'
      ? 'h-7 px-2 gap-1 text-xs'
      : size === 'sm'
        ? 'h-6 px-2 gap-1 text-2xs'
        : 'h-5 px-1 gap-1 text-2xs';

  const glyphPx = size === 'xs' ? 10 : 12;

  return (
    <span
      title={fullLabel}
      aria-label={fullLabel}
      className={`font-mono-num inline-flex items-center justify-center rounded-sm font-semibold tabular-nums ${tone} ${sizeCls}`}
    >
      <RankGlyph tier={tier} sizePx={glyphPx} />
      <span>{size === 'md' ? `Hạng ${tier}` : tier}</span>
      {showLabel && <span className="font-sans font-medium opacity-90">· {label}</span>}
    </span>
  );
};
