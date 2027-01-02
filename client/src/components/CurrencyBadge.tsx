import React from 'react';
import { splitSpiritStones } from '../../../shared/economyConfig';

interface Props {
  amount: number;
  showRate?: boolean;
  compact?: boolean;
}

export const CurrencyBadge: React.FC<Props> = ({ amount, showRate, compact }) => {
  const { thuong, trung, ha, totalHa } = splitSpiritStones(amount);
  const title = `${totalHa.toLocaleString()} Hạ Phẩm LT · Tỉ giá: 1 Thượng = 100 Trung = 100.000 Hạ`;

  return (
    <span
      title={title}
      className={`inline-flex flex-wrap items-center gap-1 font-mono-num ${compact ? 'text-2xs' : 'text-xs'}`}
    >
      {thuong > 0 && (
        <span className="inline-flex items-center gap-1 rounded-sm border border-gold/70 bg-gold-wash px-1.5 py-0.5 text-gold-ink font-medium">
          <span>{thuong.toLocaleString()}</span>
          <span className="font-sans text-2xs text-gold-ink">Thượng</span>
        </span>
      )}
      {trung > 0 && (
        <span className="inline-flex items-center gap-1 rounded-sm border border-azure/40 bg-azure-wash px-1.5 py-0.5 text-azure-ink font-medium">
          <span>{trung.toLocaleString()}</span>
          <span className="font-sans text-2xs text-azure-ink">Trung</span>
        </span>
      )}
      <span className="inline-flex items-center gap-1 rounded-sm border border-line bg-panel px-1.5 py-0.5 text-ink font-medium">
        <span>{ha.toLocaleString()}</span>
        <span className="font-sans text-2xs text-ink-3">{compact ? 'Hạ LT' : 'Hạ'}</span>
      </span>
      {showRate && (
        <span className="font-sans text-2xs text-ink-3 ml-1">
          (1 Thượng = 100 Trung = 100.000 Hạ)
        </span>
      )}
    </span>
  );
};
