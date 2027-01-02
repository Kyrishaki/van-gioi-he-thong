import React, { useState } from 'react';
import { getRealmName } from '../../../shared/stats';
import type { ItemInstance } from '../../../shared/types';
import { api } from '../api/http';
import { useGameStore } from '../store/useGameStore';
import { RankBadge } from './RankBadge';

/** The end of a life: what it achieved, and the one thing it passes on. */
export const PermadeathOverlay: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const authUser = useGameStore((s) => s.authUser);
  const logoutCharacter = useGameStore((s) => s.logoutCharacter);
  const saveNow = useGameStore((s) => s.saveNow);
  const adminRevive = useGameStore((s) => s.adminReviveCurrentCharacter);
  const [picked, setPicked] = useState<string | null>(null);
  const [left, setLeft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!char?.isDead) return null;

  const candidates: ItemInstance[] = [...Object.values(char.equipment ?? {}), ...char.inventory].filter((i): i is ItemInstance => Boolean(i));

  const leave = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      await saveNow();
      const res = await api.leaveHeirloom(char.id, picked);
      setLeft(res.itemName);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không gửi được di vật. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="death-title" className="fixed inset-0 z-50 overflow-y-auto bg-[#140806]/95 p-4">
      <div className="mx-auto flex min-h-full max-w-lg flex-col justify-center py-6">
        <h2 id="death-title" className="font-display text-4xl leading-tight text-[#f4ead6]">{char.name} đã ngã xuống</h2>
        <p className="mt-3 text-sm text-[#ff9a80]">{char.deathCause || 'Kiệt sức nơi hoang dã'}</p>
        <p className="mt-3 text-sm leading-relaxed text-[#e3d3ba]">
          Dừng chân ở cấp {char.level}, {getRealmName(char.level)}. Đã hạ {char.kills} quái và {char.bossKills} thủ lĩnh.
        </p>

        <div className="mt-6 border-t border-[#e3b04b]/40 pt-5">
          {left ? (
            <p className="text-sm leading-relaxed text-[#8fd6b4]">
              {left} sẽ nằm sẵn trong túi của nhân vật kế tiếp bạn tạo. Người đó cũng nhận thêm kinh nghiệm và Linh Thạch nhờ công đức của {char.name}.
            </p>
          ) : candidates.length > 0 ? (
            <>
              <h3 className="font-display text-lg text-[#e3b04b]">Chọn một món để lại cho đời sau</h3>
              <div role="radiogroup" aria-label="Di vật" className="mt-3 max-h-60 space-y-1.5 overflow-y-auto pr-1">
                {candidates.map((i) => (
                  <button
                    key={i.uid}
                    type="button"
                    role="radio"
                    aria-checked={picked === i.uid}
                    onClick={() => setPicked(i.uid)}
                    className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-[4px] border px-3 text-left text-sm cursor-pointer ${
                      picked === i.uid ? 'border-[#e3b04b] bg-[#40231c] text-[#f4ead6]' : 'border-[rgba(244,234,214,0.14)] text-[#e3d3ba] hover:border-[rgba(244,234,214,0.35)]'
                    }`}
                  >
                    <span className="truncate">{i.name}</span>
                    <RankBadge rank={i.rank} size="sm" />
                  </button>
                ))}
              </div>
              {error && <p role="alert" className="mt-2 text-xs text-[#ff9a80]">{error}</p>}
              <button
                type="button"
                disabled={!picked || busy}
                onClick={leave}
                className="mt-4 min-h-12 w-full rounded-[4px] bg-[#e3b04b] text-sm font-semibold text-[#24110e] hover:bg-[#efc163] disabled:opacity-45 cursor-pointer"
              >
                {busy ? 'Đang cất giữ…' : 'Để lại món này'}
              </button>
            </>
          ) : (
            <p className="text-sm text-[#e3d3ba]">Không còn món đồ nào để lại.</p>
          )}
        </div>

        <button
          type="button"
          onClick={logoutCharacter}
          className={`mt-3 min-h-12 w-full rounded-[4px] text-sm font-semibold cursor-pointer ${
            left ? 'bg-[#e3b04b] text-[#24110e] hover:bg-[#efc163]' : 'border border-[rgba(244,234,214,0.25)] text-[#e3d3ba] hover:border-[#e3b04b]'
          }`}
        >
          {left ? 'Bắt đầu đời mới' : 'Về màn chọn nhân vật'}
        </button>
        {authUser?.role === 'admin' && (
          <button type="button" onClick={adminRevive} className="mt-2 min-h-10 text-xs text-[#f0cb78] underline cursor-pointer">Quản trị: hồi sinh nhân vật này</button>
        )}
      </div>
    </div>
  );
};
