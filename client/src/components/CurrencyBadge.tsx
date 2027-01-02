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
        <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#e3b04b]/45 bg-[#311914] px-1.5 py-0.5 text-[#f0cb78] font-medium">
          <span>{thuong.toLocaleString()}</span>
          <span className="font-sans text-[11px] text-[#e3b04b]">Thượng</span>
        </span>
      )}
      {trung > 0 && (
        <span className="inline-flex items-center gap-1 rounded-[5px] border border-[#6d9fc4]/40 bg-[#1c2f3b] px-1.5 py-0.5 text-[#a9cbe2] font-medium">
          <span>{trung.toLocaleString()}</span>
          <span className="font-sans text-[11px] text-[#a9cbe2]">Trung</span>
        </span>
      )}
      <span className="inline-flex items-center gap-1 rounded-[5px] border border-[rgba(244,234,214,0.12)] bg-[#311914] px-1.5 py-0.5 text-[#e3d3ba] font-medium">
        <span>{ha.toLocaleString()}</span>
        <span className="font-sans text-[11px] text-[#bda68a]">{compact ? 'Hạ LT' : 'Hạ'}</span>
      </span>
      {showRate && (
        <span className="font-sans text-[11px] text-[#bda68a] ml-1">
          (1 Thượng = 100 Trung = 100.000 Hạ)
        </span>
      )}
    </span>
  );
};
