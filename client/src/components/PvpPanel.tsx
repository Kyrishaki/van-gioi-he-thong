import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { getPlaystyle } from '../../../shared/playstyles';
import { SYSTEM_MAP } from '../../../shared/systems';
import type { PvpOpponentPreview } from '../../../shared/types';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { useGameStore } from '../store/useGameStore';
import { ModalShell } from './ModalShell';

type Leader = Awaited<ReturnType<typeof api.getLeaderboard>>[number];
const btn = 'min-h-10 shrink-0 rounded-[4px] px-4 text-xs font-semibold cursor-pointer';

export const PvpPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const onlinePlayers = useGameStore((s) => s.onlinePlayers);
  const pvpQueued = useGameStore((s) => s.pvpQueued);
  const startShadowPvp = useGameStore((s) => s.startShadowPvp);
  const pushToast = useGameStore((s) => s.pushToast);
  const [opponents, setOpponents] = useState<PvpOpponentPreview[]>([]);
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [failed, setFailed] = useState(false);
  const charId = char?.id;
  const level = char?.level ?? 1;

  const load = useCallback(async () => {
    if (!charId) return;
    try {
      const [opps, lb] = await Promise.all([api.getPvpOpponents(charId, level), api.getLeaderboard()]);
      setOpponents([...opps.shadows, ...opps.bots]);
      setLeaders(lb);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [charId, level]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!char) return null;
  const others = onlinePlayers.filter((p) => p.charId !== char.id);

  return (
    <ModalShell title="Đấu trường">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[6px] bg-[#24110e] p-4">
        <div>
          <div className="font-display text-3xl leading-none text-[#e3b04b]">{char.pvpRating} Elo</div>
          <div className="mt-1 text-xs text-[#e3d3ba]">{char.pvpWins} thắng, {char.pvpLosses} thua</div>
        </div>
        <button
          type="button"
          onClick={() => wsClient.send({ type: pvpQueued ? 'pvp:cancel_queue' : 'pvp:queue' })}
          className={`min-h-12 rounded-[4px] px-6 text-sm font-semibold cursor-pointer ${
            pvpQueued ? 'border border-[#e3b04b] text-[#f0cb78]' : 'bg-[#c53a24] text-[#fff6e6] hover:bg-[#d54a33]'
          }`}
        >
          {pvpQueued ? 'Đang tìm đối thủ, bấm để hủy' : 'Tìm trận xếp hạng'}
        </button>
      </div>

      <p className="max-w-[70ch] text-xs leading-relaxed text-[#e3d3ba]">
        Mỗi lượt hai bên chọn bí mật rồi ra đòn cùng lúc. Đánh nhanh ngắt Tụ lực, Tụ lực phá Thủ, Thủ chặn Đánh nhanh và chiêu.
        Bạn có 20 giây mỗi lượt.
      </p>

      <div className="grid gap-5 lg:grid-cols-2">
        <section>
          <h2 className="text-sm font-semibold text-[#f4ead6]">Đang trực tuyến</h2>
          {others.length === 0 ? (
            <p className="mt-2 text-xs text-[#cdb99c]">Chưa có ai khác trực tuyến. Trong lúc chờ, hãy đấu tập ở bên dưới.</p>
          ) : (
            <ul className="mt-1 divide-y divide-[rgba(244,234,214,0.1)]">
              {others.map((p) => (
                <li key={p.charId} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0 text-xs">
                    <div className="truncate text-sm font-semibold text-[#f4ead6]">{p.name}</div>
                    <div className="text-[#cdb99c]">Cấp {p.level}, lực chiến {p.powerScore}</div>
                  </div>
                  <button
                    type="button"
                    disabled={p.inPvp}
                    onClick={() => {
                      wsClient.send({ type: 'pvp:invite', targetCharId: p.charId });
                      pushToast('Đã gửi lời thách đấu', `Chờ ${p.name} trả lời.`, 'pvp');
                    }}
                    className={`${btn} border border-[#e3b04b]/60 text-[#f0cb78] hover:bg-[#40231c] disabled:opacity-50`}
                  >
                    {p.inPvp ? 'Đang đấu' : 'Thách đấu'}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#f4ead6]">Đấu tập</h2>
            <button type="button" onClick={load} className="inline-flex min-h-10 items-center gap-1.5 px-2 text-xs text-[#f0cb78] cursor-pointer">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Đổi đối thủ
            </button>
          </div>
          {failed && <p className="text-xs text-[#ff9a80]">Không tải được danh sách. Bấm Đổi đối thủ để thử lại.</p>}
          <ul className="divide-y divide-[rgba(244,234,214,0.1)]">
            {opponents.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0 text-xs">
                  <div className="truncate text-sm font-semibold text-[#f4ead6]">{o.name}</div>
                  <div className="truncate text-[#cdb99c]">Cấp {o.level}, {getPlaystyle(o.systemId).name.toLowerCase()}, lực chiến {o.powerScore}</div>
                </div>
                <button type="button" onClick={() => startShadowPvp(o)} className={`${btn} bg-[#e3b04b] text-[#24110e] hover:bg-[#efc163]`}>Đấu tập</button>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-sm font-semibold text-[#f4ead6]">Xếp hạng</h2>
          <ol className="mt-1 divide-y divide-[rgba(244,234,214,0.1)]">
            {leaders.map((r, i) => (
              <li key={r.id} className={`flex items-center gap-3 py-2 text-xs ${r.id === char.id ? 'text-[#f0cb78]' : 'text-[#e3d3ba]'}`}>
                <span className="w-7 font-display text-lg text-[#e3b04b]">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.name}</span>
                  <span className="block truncate text-[#cdb99c]">{SYSTEM_MAP[r.systemId as keyof typeof SYSTEM_MAP]?.name ?? r.systemId}</span>
                </span>
                <span className="text-right font-mono-num">
                  <span className="block text-sm font-semibold">{r.pvpRating}</span>
                  <span className="block text-[#cdb99c]">{r.pvpWins} thắng, {r.pvpLosses} thua</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </ModalShell>
  );
};
