import React, { useEffect, useState } from 'react';
import { Building2, Crown, RefreshCw, ScrollText, Search, Skull, Swords, Users } from 'lucide-react';
import { SYSTEM_MAP } from '../../../shared/systems';
import { ZONES } from '../../../shared/zones';
import type { SystemId, ZoneId } from '../../../shared/types';
import { api } from '../api/http';
import { useGameStore } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { EmptyStateCard, ErrorRetryBanner, PanelSkeleton } from './UiStates';

type LbTab = 'power' | 'adventurers' | 'guilds' | 'cities' | 'fallen';

export const LeaderboardModal: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const derived = useGameStore((s) => s.derived);
  const legacyBonusPct = useGameStore((s) => s.legacyBonusPct);
  const store = useGameStore();

  const [tab, setTab] = useState<LbTab>('power');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    power: Array<{ id: string; name: string; systemId: SystemId; level: number; powerScore: number; pvpRating: number }>;
    adventurers: Array<{ id: string; name: string; level: number; points: number; rank: string; completed: number }>;
    guilds: Array<{ id: string; name: string; kind: string; leaderName: string; level: number; treasuryGold: number }>;
    cities: Array<{ id: string; name: string; zone: ZoneId; isAutonomous: boolean; ownerName: string; level: number; treasuryGold: number; taxRate: number }>;
    fallen: Array<{ id: string; charName: string; level: number; advRank: string; deathCause: string; zone: ZoneId; respectsCount: number; createdAt: number }>;
  } | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [lb, tombs] = await Promise.all([api.getFullLeaderboard(), api.listTombstones()]);
      setData(lb);
      store.setWorldTombstones(tombs.tombstones);
      store.setLegacyBonusPct(tombs.userLegacyBonusPct);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải Bảng xếp hạng.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (!char) return null;

  const q = search.trim().toLowerCase();
  const powerList = (data?.power ?? []).filter((p) => !q || p.name.toLowerCase().includes(q));
  const advList = (data?.adventurers ?? []).filter((a) => !q || a.name.toLowerCase().includes(q));
  const guildList = (data?.guilds ?? []).filter(
    (g) => !q || g.name.toLowerCase().includes(q) || g.leaderName.toLowerCase().includes(q)
  );
  const cityList = (data?.cities ?? []).filter(
    (c) => !q || c.name.toLowerCase().includes(q) || c.ownerName.toLowerCase().includes(q)
  );
  const fallenList = (data?.fallen ?? []).filter((f) => !q || f.charName.toLowerCase().includes(q));

  const myPowerRank = data ? data.power.findIndex((p) => p.id === char.id) + 1 : 0;
  const myAdvRank = data ? data.adventurers.findIndex((a) => a.id === char.id) + 1 : 0;

  return (
    <ModalShell
      title="Bảng xếp hạng & Đền Anh Linh"
      subtitle={`Phúc lợi Kế thừa Anh linh tài khoản: +${legacyBonusPct}%`}
      accent="#d4a853"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'power' as LbTab, label: 'Lực chiến & PvP', icon: <Swords className="h-3.5 w-3.5" /> },
            { id: 'adventurers' as LbTab, label: 'Mạo hiểm giả', icon: <ScrollText className="h-3.5 w-3.5" /> },
            { id: 'guilds' as LbTab, label: 'Bang hội', icon: <Users className="h-3.5 w-3.5" /> },
            { id: 'cities' as LbTab, label: 'Thành trì', icon: <Building2 className="h-3.5 w-3.5" /> },
            { id: 'fallen' as LbTab, label: 'Đền Anh Linh', icon: <Skull className="h-3.5 w-3.5" /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                tab === t.id
                  ? 'border-[#d4a853] bg-[#241f15] text-[#f0cb78]'
                  : 'border-[rgba(244,242,238,0.1)] bg-[#19191d] text-[#d6cfc3] hover:text-[#f5f2eb]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-3 py-1.5 text-xs font-medium text-[#f5f2eb] hover:bg-[#27272d] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Cập nhật</span>
        </button>
      </div>

      {/* Search & Your Rank Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[rgba(244,242,238,0.09)] bg-[#121214] p-2.5 text-xs">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#b0a89b]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên nhân vật, bang hội, thành trì..."
            className="lg-input w-full rounded-[7px] py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
        {(tab === 'power' || tab === 'adventurers') && (
          <div className="font-mono-num flex flex-wrap items-center gap-2 rounded-[7px] border border-[#d4a853]/35 bg-[#201d17] px-3 py-1.5 text-[11px] text-[#f0cb78]">
            <span>
              Vị trí của bạn:{' '}
              <b>
                {tab === 'power'
                  ? myPowerRank > 0 ? `#${myPowerRank}` : 'Ngoài top'
                  : myAdvRank > 0 ? `#${myAdvRank}` : 'Ngoài top'}
              </b>
            </span>
            {tab === 'power' && (
              <span className="text-[#d6cfc3]">
                · LC {Math.round(derived?.powerScore ?? 0).toLocaleString()} · Elo {char.pvpRating}
              </span>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="mb-3">
          <ErrorRetryBanner message={error} onRetry={load} />
        </div>
      )}

      {loading && !data ? (
        <PanelSkeleton compact label="Đang tải Bảng xếp hạng..." />
      ) : !data ? (
        <EmptyStateCard
          title="Chưa có dữ liệu xếp hạng"
          description="Nhấn thử lại để đồng bộ thông tin mới nhất từ máy chủ."
          actionLabel="Tải lại"
          onAction={load}
        />
      ) : (
        <div className="space-y-2 max-h-[56vh] overflow-y-auto pr-1 text-xs">
          {tab === 'power' && (
            powerList.length === 0 ? (
              <EmptyStateCard title="Không tìm thấy tu sĩ phù hợp" description="Thử xóa bộ lọc tìm kiếm." />
            ) : powerList.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5 ${
                  p.id === char.id
                    ? 'border-[#d4a853]/65 bg-[#221e15]'
                    : 'border-[rgba(244,242,238,0.08)] bg-[#141417]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num w-7 text-center font-semibold text-[#d4a853]">#{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-[#f5f2eb] truncate">
                      {idx === 0 && <Crown className="h-3.5 w-3.5 shrink-0 text-[#d4a853]" />}
                      <span className="truncate">{p.name}</span>
                      <span className="font-mono-num text-[11px] font-medium text-[#b0a89b]">Lv.{p.level}</span>
                      {p.id === char.id && (
                        <span className="rounded bg-[#d4a853] px-1.5 py-0.5 text-[11px] font-semibold text-[#12100e]">Bạn</span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#b0a89b] truncate">{SYSTEM_MAP[p.systemId]?.name ?? p.systemId}</div>
                  </div>
                </div>
                <div className="text-right font-mono-num shrink-0">
                  <div className="font-semibold text-[#d4a853]">LC {p.powerScore.toLocaleString()}</div>
                  <div className="text-[11px] text-[#d6cfc3]">Elo {p.pvpRating}</div>
                </div>
              </div>
            ))
          )}

          {tab === 'adventurers' && (
            advList.length === 0 ? (
              <EmptyStateCard title="Chưa có dữ liệu mạo hiểm giả" description="Hoàn thành nhiệm vụ Công hội để lên bảng." />
            ) : advList.map((a, idx) => (
              <div
                key={a.id}
                className={`flex items-center justify-between gap-3 rounded-[10px] border px-3.5 py-2.5 ${
                  a.id === char.id
                    ? 'border-[#d4a853]/65 bg-[#221e15]'
                    : 'border-[rgba(244,242,238,0.08)] bg-[#141417]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num w-7 text-center font-semibold text-[#7ed9ae]">#{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#f5f2eb] truncate">{a.name}</div>
                    <div className="text-[11px] text-[#b0a89b]">
                      Hạng {a.rank} · Hoàn thành {a.completed} nhiệm vụ
                    </div>
                  </div>
                </div>
                <div className="font-mono-num font-semibold text-[#7ed9ae] shrink-0">{a.points.toLocaleString()} điểm</div>
              </div>
            ))
          )}

          {tab === 'guilds' && (
            guildList.length === 0 ? (
              <EmptyStateCard title="Chưa có bang hội nào" description="Mở mục Bang hội để khai tông lập bang." />
            ) : guildList.map((g, idx) => (
              <div key={g.id} className="flex items-center justify-between gap-3 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#141417] px-3.5 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num w-7 text-center font-semibold text-[#d4a853]">#{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#f5f2eb] truncate">
                      {g.name} <span className="font-mono-num text-[#d4a853]">Lv.{g.level}</span>
                    </div>
                    <div className="text-[11px] text-[#b0a89b] truncate">Thủ lĩnh: {g.leaderName}</div>
                  </div>
                </div>
                <div className="font-mono-num font-semibold text-[#d4a853] shrink-0">
                  Quỹ {g.treasuryGold.toLocaleString()} LT
                </div>
              </div>
            ))
          )}

          {tab === 'cities' && (
            cityList.length === 0 ? (
              <EmptyStateCard title="Chưa có thành trì nào" description="Dữ liệu thành trì sẽ hiển thị tại đây." />
            ) : cityList.map((c, idx) => (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#141417] px-3.5 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num w-7 text-center font-semibold text-[#d4a853]">#{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#f5f2eb] truncate">
                      {c.name} <span className="font-mono-num text-[#b0a89b]">Lv.{c.level}</span>
                    </div>
                    <div className="text-[11px] text-[#b0a89b] truncate">
                      {ZONES[c.zone]?.name ?? c.zone} · Thành chủ: {c.ownerName} · Thuế {c.taxRate}%
                    </div>
                  </div>
                </div>
                <div className="font-mono-num font-semibold text-[#d4a853] shrink-0">
                  Quỹ {c.treasuryGold.toLocaleString()} LT
                </div>
              </div>
            ))
          )}

          {tab === 'fallen' && (
            <>
              <div className="rounded-[10px] border border-[#e5484d]/35 bg-[#201315] p-3 text-[11px] text-[#f2c6c8] leading-relaxed">
                <b>Đền Anh Linh (1 mạng sống):</b> Lưu danh những đạo hữu đã tử trận. Mỗi anh linh của tài khoản cộng <b>+3% Phúc lợi kế thừa</b> (hiện có <b>+{legacyBonusPct}%</b>).
              </div>
              {fallenList.length === 0 ? (
                <EmptyStateCard title="Chưa có anh linh nào ngã xuống" description="Thế giới vẫn đang bình yên." />
              ) : (
                fallenList.map((f, idx) => (
                  <div key={f.id} className="flex items-center justify-between gap-3 rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#141417] px-3.5 py-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num w-7 text-center font-semibold text-[#f2a3a6]">#{idx + 1}</span>
                      <div className="min-w-0">
                        <div className="font-semibold text-[#f5f2eb] truncate">
                          {f.charName} <span className="font-mono-num text-[#b0a89b]">Lv.{f.level} · Hạng {f.advRank}</span>
                        </div>
                        <div className="text-[11px] text-[#b0a89b] truncate">
                          {f.deathCause} · {ZONES[f.zone]?.name ?? f.zone}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono-num text-[11px] font-medium text-[#d4a853] shrink-0">
                      {f.respectsCount} bái tế
                    </div>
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
