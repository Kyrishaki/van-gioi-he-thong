import React, { useEffect, useState } from 'react';
import type { PvpOpponentPreview } from '../../../shared/types';
import { SYSTEM_MAP } from '../../../shared/systems';
import { api } from '../api/http';
import { wsClient } from '../api/wsClient';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';

export const PvpPanel: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const onlinePlayers = useGameStore((s) => s.onlinePlayers);
  const pvpQueued = useGameStore((s) => s.pvpQueued);
  const store = useGameStore();
  const showFull = useShowFullDetails();

  const [tab, setTab] = useState<'live' | 'shadow' | 'rank'>('live');
  const [shadows, setShadows] = useState<PvpOpponentPreview[]>([]);
  const [bots, setBots] = useState<PvpOpponentPreview[]>([]);
  const [leaders, setLeaders] = useState<
    Array<{ id: string; name: string; systemId: string; level: number; powerScore: number; pvpRating: number; pvpWins: number; pvpLosses: number }>
  >([]);

  const loadData = async () => {
    if (!char) return;
    try {
      const [opps, lb] = await Promise.all([
        api.getPvpOpponents(char.id, char.level),
        api.getLeaderboard(),
      ]);
      setShadows(opps.shadows);
      setBots(opps.bots);
      setLeaders(lb);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, [char?.id]);

  if (!char) return null;
  const othersOnline = onlinePlayers.filter((p) => p.charId !== char.id && !p.inPvp);

  return (
    <ModalShell
      title="Đấu Trường Vạn Giới — PvP Real-Time & Bảng Xếp Hạng"
      subtitle={`Elo hiện tại: ${char.pvpRating} (${char.pvpWins} Thắng / ${char.pvpLosses} Bại) • Chiến đấu thời gian thực không giới hạn build`}
      accent="#f43f5e"
    >
      <div className="mb-4 flex flex-wrap gap-2">
        {[
          { id: 'live', label: `⚔️ PvP Trực Tuyến Online (${othersOnline.length})` },
          { id: 'shadow', label: '👤 Đấu Shadow Người Chơi & Thiên Kiêu AI' },
          { id: 'rank', label: '🏆 Bảng Xếp Hạng Vạn Giới' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-xl px-4 py-1.5 text-xs font-bold cursor-pointer ${
              tab === t.id ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'live' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-rose-500/40 bg-slate-950 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-rose-300">Ghép Trận Nhanh 1v1 Live WebSocket</div>
              {showFull && (
                <p className="text-xs text-slate-400">
                  Mở 2 tab trình duyệt với 2 nhân vật khác nhau để tự test đấu PvP Real-time ngay tại chỗ! Thắng nhận +Elo & Linh Thạch.
                </p>
              )}
            </div>
            {pvpQueued ? (
              <button
                onClick={() => wsClient.send({ type: 'pvp:cancel_queue' })}
                className="rounded-xl border border-rose-400 bg-rose-500/20 px-5 py-2 text-xs font-bold text-rose-200 cursor-pointer"
              >
                Đang Tìm Đối Thủ... (Hủy)
              </button>
            ) : (
              <button
                onClick={() => wsClient.send({ type: 'pvp:queue' })}
                className="rounded-xl bg-rose-500 px-5 py-2 text-xs font-extrabold text-white cursor-pointer"
              >
                Tìm Trận PvP Live
              </button>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase text-cyan-300">Người Chơi Đang Online</h3>
            {othersOnline.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs text-slate-400">
                {showFull
                  ? 'Chưa có người chơi thứ 2 online. Bạn có thể mở thêm 1 tab khác tạo nhân vật mới hoặc sang tab Shadow PvP để đấu ngay với bản sao từ SQLite!'
                  : 'Chưa có đối thủ online • Chuyển sang tab Shadow để đấu ngay.'}
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {othersOnline.map((p) => (
                  <div key={p.charId} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
                    <div>
                      <div className="font-bold text-white">{p.name} (Lv.{p.level})</div>
                      <div className="text-[11px] text-cyan-300">
                        {SYSTEM_MAP[p.systemId]?.shortName} • LC {p.powerScore}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        wsClient.send({ type: 'pvp:invite', targetCharId: p.charId });
                        store.pushToast('Đã gửi khiêu chiến!', `Đang chờ ${p.name} chấp nhận...`, 'pvp');
                      }}
                      className="rounded-lg bg-rose-500 px-3 py-1.5 font-bold text-white cursor-pointer"
                    >
                      Khiêu Chiến
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'shadow' && (
        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase text-amber-300">Shadow Build Của Người Chơi Thật (Từ SQLite)</h3>
              <button onClick={loadData} className="text-xs text-cyan-300 hover:underline cursor-pointer">
                Đổi Danh Sách
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {shadows.map((opp) => (
                <div key={opp.id} className="rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-xs flex justify-between items-center">
                  <div>
                    <div className="font-extrabold text-sm text-white">
                      {opp.name} <span className="text-amber-300">Lv.{opp.level}</span>
                    </div>
                    <div className="text-[11px] text-cyan-300">
                      {SYSTEM_MAP[opp.systemId]?.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      LC {opp.powerScore} • Elo {opp.pvpRating}
                    </div>
                  </div>
                  <button
                    onClick={() => store.startShadowPvp(opp)}
                    className="rounded-xl bg-rose-500 px-4 py-2 font-bold text-white cursor-pointer"
                  >
                    Đấu Ngay
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase text-purple-300">Thiên Kiêu Ngẫu Nhiên (Hệ Thống & Thiên Phú Ngẫu Nhiên)</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {bots.map((opp) => (
                <div key={opp.id} className="rounded-xl border border-purple-500/30 bg-slate-950 p-3 text-xs flex flex-col justify-between">
                  <div>
                    <div className="font-extrabold text-white">{opp.name}</div>
                    <div className="text-[11px] text-purple-300">{SYSTEM_MAP[opp.systemId]?.shortName} • Lv.{opp.level}</div>
                    <div className="text-[11px] text-slate-400 mt-1">LC {opp.powerScore}</div>
                  </div>
                  <button
                    onClick={() => store.startShadowPvp(opp)}
                    className="mt-3 w-full rounded-lg bg-purple-600 py-1.5 font-bold text-white cursor-pointer"
                  >
                    Khiêu Chiến
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'rank' && (
        <div className="space-y-2">
          {leaders.map((row, idx) => (
            <div
              key={row.id}
              className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                row.id === char.id ? 'border-amber-400 bg-amber-400/10' : 'border-slate-800 bg-slate-950'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-6 text-center font-extrabold text-amber-300">#{idx + 1}</span>
                <div>
                  <div className="font-bold text-white">{row.name} (Lv.{row.level})</div>
                  <div className="text-[11px] text-cyan-300">
                    {SYSTEM_MAP[row.systemId as keyof typeof SYSTEM_MAP]?.name ?? row.systemId}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-extrabold text-rose-300">Elo {row.pvpRating}</div>
                <div className="text-[11px] text-slate-400">
                  LC {row.powerScore} • {row.pvpWins}W/{row.pvpLosses}L
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
};
