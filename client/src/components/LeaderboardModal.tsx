import React, { useEffect, useState } from 'react';
import { Building2, Crown, RefreshCw, ScrollText, Skull, Swords, Users } from 'lucide-react';
import { SYSTEM_MAP } from '../../../shared/systems';
import { ZONES } from '../../../shared/zones';
import type { SystemId, ZoneId } from '../../../shared/types';
import { api } from '../api/http';
import { useGameStore } from '../store/useGameStore';
import { ModalShell } from './ModalShell';

type LbTab = 'power' | 'adventurers' | 'guilds' | 'cities' | 'fallen';

export const LeaderboardModal: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const legacyBonusPct = useGameStore((s) => s.legacyBonusPct);
  const store = useGameStore();

  const [tab, setTab] = useState<LbTab>('power');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{
    power: Array<{ id: string; name: string; systemId: SystemId; level: number; powerScore: number; pvpRating: number }>;
    adventurers: Array<{ id: string; name: string; level: number; points: number; rank: string; completed: number }>;
    guilds: Array<{ id: string; name: string; kind: string; leaderName: string; level: number; treasuryGold: number }>;
    cities: Array<{ id: string; name: string; zone: ZoneId; isAutonomous: boolean; ownerName: string; level: number; treasuryGold: number; taxRate: number }>;
    fallen: Array<{ id: string; charName: string; level: number; advRank: string; deathCause: string; zone: ZoneId; respectsCount: number; createdAt: number }>;
  } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [lb, tombs] = await Promise.all([api.getFullLeaderboard(), api.listTombstones()]);
      setData(lb);
      store.setWorldTombstones(tombs.tombstones);
      store.setLegacyBonusPct(tombs.userLegacyBonusPct);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (!char) return null;

  return (
    <ModalShell
      title="Thiên Đạo Kim Bảng & Đền Anh Linh Vạn Giới"
      subtitle={`Phúc lợi Kế Thừa Anh Linh tài khoản: +${legacyBonusPct}% • Phím tắt [L]`}
      accent="#fde047"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'power', label: '⚔️ Lực Chiến & PvP', icon: <Swords className="h-3.5 w-3.5" /> },
            { id: 'adventurers', label: '📜 Mạo Hiểm Giả', icon: <ScrollText className="h-3.5 w-3.5" /> },
            { id: 'guilds', label: '🏯 Bang Hội', icon: <Users className="h-3.5 w-3.5" /> },
            { id: 'cities', label: '🏰 Thành Trì Giàu Nhất', icon: <Building2 className="h-3.5 w-3.5" /> },
            { id: 'fallen', label: '🪦 Đền Anh Linh (1 Mạng)', icon: <Skull className="h-3.5 w-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as LbTab)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold cursor-pointer ${
                tab === t.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Cập Nhật
        </button>
      </div>

      {!data ? (
        <div className="p-6 text-center text-xs text-cyan-300">Đang truy vấn Thiên Đạo Kim Bảng...</div>
      ) : (
        <div className="space-y-2 max-h-[56vh] overflow-y-auto pr-1 text-xs">
          {tab === 'power' &&
            data.power.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                  p.id === char.id ? 'border-cyan-400 bg-cyan-950/35' : 'border-slate-800 bg-slate-950'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-6 text-center font-black text-amber-300">#{idx + 1}</span>
                  <div>
                    <div className="font-extrabold text-white">
                      {idx === 0 && <Crown className="inline h-3.5 w-3.5 text-amber-300 mr-1" />}
                      {p.name} <span className="text-cyan-300 font-bold">Lv.{p.level}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">{SYSTEM_MAP[p.systemId]?.name ?? p.systemId}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-black text-amber-300">LC {p.powerScore.toLocaleString()}</div>
                  <div className="text-[10px] text-rose-300">Elo {p.pvpRating}</div>
                </div>
              </div>
            ))}

          {tab === 'adventurers' &&
            data.adventurers.map((a, idx) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <span className="w-6 text-center font-black text-emerald-300">#{idx + 1}</span>
                  <div>
                    <div className="font-extrabold text-white">{a.name}</div>
                    <div className="text-[10px] text-slate-400">
                      Hạng [{a.rank}] • Hoàn thành {a.completed} nhiệm vụ
                    </div>
                  </div>
                </div>
                <div className="font-black text-emerald-300">{a.points.toLocaleString()} Điểm</div>
              </div>
            ))}

          {tab === 'guilds' &&
            data.guilds.map((g, idx) => (
              <div key={g.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <span className="w-6 text-center font-black text-purple-300">#{idx + 1}</span>
                  <div>
                    <div className="font-extrabold text-white">
                      {g.name} <span className="text-amber-300">Lv.{g.level}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">Thủ lĩnh: {g.leaderName}</div>
                  </div>
                </div>
                <div className="font-black text-yellow-300">Ngân khố: {g.treasuryGold.toLocaleString()} LT</div>
              </div>
            ))}

          {tab === 'cities' &&
            data.cities.map((c, idx) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5">
                <div className="flex items-center gap-3">
                  <span className="w-6 text-center font-black text-amber-300">#{idx + 1}</span>
                  <div>
                    <div className="font-extrabold text-white">
                      {c.isAutonomous ? '🤖 ' : '👑 '}
                      {c.name} <span className="text-cyan-300">Lv.{c.level}</span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {ZONES[c.zone]?.name ?? c.zone} • Thành Chủ: {c.ownerName} • Thuế {c.taxRate}%
                    </div>
                  </div>
                </div>
                <div className="font-black text-yellow-300">Quỹ: {c.treasuryGold.toLocaleString()} LT</div>
              </div>
            ))}

          {tab === 'fallen' && (
            <>
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/25 p-3 text-[11px] text-rose-200">
                🪦 <b>Đền Anh Linh (1 Mạng Sống)</b>: Lưu danh những đạo hữu đã tử trận ngoài thế giới mở. Mỗi anh linh ngã xuống của tài khoản cộng <b>+3% Phúc Lợi Kế Thừa</b> (tối đa +15% hiện có: <b>+{legacyBonusPct}%</b>)! Tới tọa độ mộ bia nhấn <b>[E]</b> để nhặt di sản hoặc bái tế nhận +25 ATK.
              </div>
              {data.fallen.length === 0 ? (
                <div className="p-4 text-center text-slate-500">Chưa có anh linh nào ngã xuống.</div>
              ) : (
                data.fallen.map((f, idx) => (
                  <div key={f.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5">
                    <div className="flex items-center gap-3">
                      <span className="w-6 text-center font-black text-rose-400">#{idx + 1}</span>
                      <div>
                        <div className="font-extrabold text-rose-200">
                          🪦 {f.charName} (Lv.{f.level} • Hạng {f.advRank})
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {f.deathCause} • {ZONES[f.zone]?.name ?? f.zone}
                        </div>
                      </div>
                    </div>
                    <div className="text-right text-[11px] font-bold text-amber-300">🙏 {f.respectsCount} Bái tế</div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      )}
    </ModalShell>
  );
};
