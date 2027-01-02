import React from 'react';
import type { RankTier } from '../../../shared/ranks';
import { RANK_META, toRankTier } from '../../../shared/ranks';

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
  const meta = RANK_META[tier];
  const label = RANK_LABEL[tier];
  const fullLabel = `Hạng ${tier} · ${label}`;

  const isSSS = tier === 'SSS';
  const color = isSSS ? '#e6be6a' : meta.color;
  const backgroundColor = isSSS ? 'rgba(212, 168, 83, 0.16)' : meta.bg;
  const borderColor = isSSS ? 'rgba(212, 168, 83, 0.65)' : meta.border;

  const sizeCls =
    size === 'md'
      ? 'h-7 px-2 gap-1 text-xs'
      : size === 'sm'
        ? 'h-6 px-2 gap-1 text-[11px]'
        : 'h-5 px-1 gap-1 text-[11px]';

  const glyphPx = size === 'xs' ? 10 : 12;

  return (
    <span
      title={fullLabel}
      aria-label={fullLabel}
      className={`font-mono-num inline-flex shrink-0 items-center whitespace-nowrap justify-center rounded-[4px] font-semibold tracking-normal tabular-nums ${sizeCls}`}
      style={{
        color,
        backgroundColor,
        border: `1px solid ${borderColor}`,
      }}
    >
      <RankGlyph tier={tier} sizePx={glyphPx} />
      <span>{size === 'md' ? `Hạng ${tier}` : tier}</span>
      {showLabel && <span className="font-sans font-medium opacity-90">· {label}</span>}
    </span>
  );
};
