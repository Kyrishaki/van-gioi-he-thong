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
      className={`inline-flex flex-wrap items-center gap-1 font-mono-num ${compact ? 'text-[11px]' : 'text-xs'}`}
    >
      {thuong > 0 && (
        <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#d4a853]/45 bg-[#241e12] px-1.5 py-0.5 text-[#f0cb78] font-medium">
          <span>{thuong.toLocaleString()}</span>
          <span className="font-sans text-[10px] text-[#d4a853]">Thượng</span>
        </span>
      )}
      {trung > 0 && (
        <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#5b9bd5]/40 bg-[#121c26] px-1.5 py-0.5 text-[#93c5fd] font-medium">
          <span>{trung.toLocaleString()}</span>
          <span className="font-sans text-[10px] text-[#7dd3fc]">Trung</span>
        </span>
      )}
      <span className="inline-flex items-center gap-1 rounded-[5px] border border-[rgba(244,242,238,0.12)] bg-[#1b1b1f] px-1.5 py-0.5 text-[#e5dfd3] font-medium">
        <span>{ha.toLocaleString()}</span>
        <span className="font-sans text-[10px] text-[#9c968c]">{compact ? 'Hạ LT' : 'Hạ'}</span>
      </span>
      {showRate && (
        <span className="font-sans text-[10px] text-[#7c776e] ml-1">
          (1 Thượng = 100 Trung = 100.000 Hạ)
        </span>
      )}
    </span>
  );
};
