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
          { id: 'live', label: `PvP Trực Tuyến Online (${othersOnline.length})` },
          { id: 'shadow', label: 'Đấu Shadow Người Chơi & Thiên Kiêu AI' },
          { id: 'rank', label: 'Bảng Xếp Hạng Vạn Giới' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'bg-azure text-white' : 'bg-raise text-ink-2'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'live' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-cinnabar/40 bg-well p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-cinnabar-ink">Ghép Trận Nhanh 1v1 Live WebSocket</div>
              {showFull && (
                <p className="text-xs text-ink-3">
                  Mở 2 tab trình duyệt với 2 nhân vật khác nhau để tự test đấu PvP Real-time ngay tại chỗ! Thắng nhận +Elo & Linh Thạch.
                </p>
              )}
            </div>
            {pvpQueued ? (
              <button
                onClick={() => wsClient.send({ type: 'pvp:cancel_queue' })}
                className="rounded-lg border border-cinnabar bg-cinnabar-wash px-5 py-2 text-xs font-semibold text-cinnabar-ink cursor-pointer"
              >
                Đang Tìm Đối Thủ... (Hủy)
              </button>
            ) : (
              <button
                onClick={() => wsClient.send({ type: 'pvp:queue' })}
                className="rounded-lg bg-cinnabar px-5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Tìm Trận PvP Live
              </button>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-azure-ink">Người Chơi Đang Online</h3>
            {othersOnline.length === 0 ? (
              <div className="rounded-lg border border-line-2 bg-well p-4 text-xs text-ink-3">
                {showFull
                  ? 'Chưa có người chơi thứ 2 online. Bạn có thể mở thêm 1 tab khác tạo nhân vật mới hoặc sang tab Shadow PvP để đấu ngay với bản sao từ SQLite!'
                  : 'Chưa có đối thủ online • Chuyển sang tab Shadow để đấu ngay.'}
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {othersOnline.map((p) => (
                  <div key={p.charId} className="flex items-center justify-between rounded-lg border border-line-2 bg-well p-3 text-xs">
                    <div>
                      <div className="font-semibold text-ink">{p.name} (Lv.{p.level})</div>
                      <div className="text-2xs text-azure-ink">
                        {SYSTEM_MAP[p.systemId]?.shortName} • LC {p.powerScore}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        wsClient.send({ type: 'pvp:invite', targetCharId: p.charId });
                        store.pushToast('Đã gửi khiêu chiến!', `Đang chờ ${p.name} chấp nhận...`, 'pvp');
                      }}
                      className="rounded-lg bg-cinnabar px-3 py-1.5 font-semibold text-white cursor-pointer"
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
              <h3 className="text-xs font-semibold text-gold-ink">Shadow Build Của Người Chơi Thật (Từ SQLite)</h3>
              <button onClick={loadData} className="text-xs text-azure-ink hover:underline cursor-pointer">
                Đổi Danh Sách
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {shadows.map((opp) => (
                <div key={opp.id} className="rounded-lg border border-line-2 bg-well p-3.5 text-xs flex justify-between items-center">
                  <div>
                    <div className="font-semibold text-sm text-ink">
                      {opp.name} <span className="text-gold-ink">Lv.{opp.level}</span>
                    </div>
                    <div className="text-2xs text-azure-ink">
                      {SYSTEM_MAP[opp.systemId]?.name}
                    </div>
                    <div className="text-2xs text-ink-3">
                      LC {opp.powerScore} • Elo {opp.pvpRating}
                    </div>
                  </div>
                  <button
                    onClick={() => store.startShadowPvp(opp)}
                    className="rounded-lg bg-cinnabar px-4 py-2 font-semibold text-white cursor-pointer"
                  >
                    Đấu Ngay
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold text-plum-ink">Thiên Kiêu Ngẫu Nhiên (Hệ Thống & Thiên Phú Ngẫu Nhiên)</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {bots.map((opp) => (
                <div key={opp.id} className="rounded-lg border border-plum/40 bg-well p-3 text-xs flex flex-col justify-between">
                  <div>
                    <div className="font-semibold text-ink">{opp.name}</div>
                    <div className="text-2xs text-plum-ink">{SYSTEM_MAP[opp.systemId]?.shortName} • Lv.{opp.level}</div>
                    <div className="text-2xs text-ink-3 mt-1">LC {opp.powerScore}</div>
                  </div>
                  <button
                    onClick={() => store.startShadowPvp(opp)}
                    className="mt-3 w-full rounded-lg bg-plum py-1.5 font-semibold text-white cursor-pointer"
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
              className={`flex items-center justify-between rounded-lg border p-3 text-xs ${
                row.id === char.id ? 'border-gold bg-gold-wash' : 'border-line-2 bg-well'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-6 text-center font-semibold text-gold-ink">#{idx + 1}</span>
                <div>
                  <div className="font-semibold text-ink">{row.name} (Lv.{row.level})</div>
                  <div className="text-2xs text-azure-ink">
                    {SYSTEM_MAP[row.systemId as keyof typeof SYSTEM_MAP]?.name ?? row.systemId}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-semibold text-cinnabar-ink">Elo {row.pvpRating}</div>
                <div className="text-2xs text-ink-3">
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
