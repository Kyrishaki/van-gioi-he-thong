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
      accent="#b57a00"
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
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                tab === t.id
                  ? 'border-azure bg-azure text-white'
                  : 'border-line bg-well text-ink-2 hover:text-ink'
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
          className="inline-flex items-center gap-1.5 rounded-md border border-line bg-raise px-3 py-1.5 text-xs font-medium text-ink hover:bg-raise disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Cập nhật</span>
        </button>
      </div>

      {/* Search & Your Rank Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-well p-2.5 text-xs">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên nhân vật, bang hội, thành trì..."
            className="lg-input w-full rounded-sm py-1.5 pl-8 pr-3 text-xs"
          />
        </div>
        {(tab === 'power' || tab === 'adventurers') && (
          <div className="font-mono-num flex flex-wrap items-center gap-2 rounded-sm border border-gold/40 bg-well px-3 py-1.5 text-2xs text-gold-ink">
            <span>
              Vị trí của bạn:{' '}
              <b>
                {tab === 'power'
                  ? myPowerRank > 0 ? `#${myPowerRank}` : 'Ngoài top'
                  : myAdvRank > 0 ? `#${myAdvRank}` : 'Ngoài top'}
              </b>
            </span>
            {tab === 'power' && (
              <span className="text-ink-2">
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
                className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 ${
                  p.id === char.id
                    ? 'border-gold/70 bg-gold-wash'
                    : 'border-line bg-panel'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num w-7 text-center font-semibold text-gold-ink">#{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-ink truncate">
                      {idx === 0 && <Crown className="h-3.5 w-3.5 shrink-0 text-gold-ink" />}
                      <span className="truncate">{p.name}</span>
                      <span className="font-mono-num text-2xs font-medium text-ink-3">Lv.{p.level}</span>
                      {p.id === char.id && (
                        <span className="rounded bg-gold px-1.5 py-0.5 text-2xs font-semibold text-ink">Bạn</span>
                      )}
                    </div>
                    <div className="text-2xs text-ink-3 truncate">{SYSTEM_MAP[p.systemId]?.name ?? p.systemId}</div>
                  </div>
                </div>
                <div className="text-right font-mono-num shrink-0">
                  <div className="font-semibold text-gold-ink">LC {p.powerScore.toLocaleString()}</div>
                  <div className="text-2xs text-ink-2">Elo {p.pvpRating}</div>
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
                className={`flex items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 ${
                  a.id === char.id
                    ? 'border-gold/70 bg-gold-wash'
                    : 'border-line bg-panel'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num w-7 text-center font-semibold text-jade-ink">#{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-ink truncate">{a.name}</div>
                    <div className="text-2xs text-ink-3">
                      Hạng {a.rank} · Hoàn thành {a.completed} nhiệm vụ
                    </div>
                  </div>
                </div>
                <div className="font-mono-num font-semibold text-jade-ink shrink-0">{a.points.toLocaleString()} điểm</div>
              </div>
            ))
          )}

          {tab === 'guilds' && (
            guildList.length === 0 ? (
              <EmptyStateCard title="Chưa có bang hội nào" description="Mở mục Bang hội để khai tông lập bang." />
            ) : guildList.map((g, idx) => (
              <div key={g.id} className="flex items-center justify-between gap-3 rounded-md border border-line bg-panel px-3.5 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num w-7 text-center font-semibold text-gold-ink">#{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-ink truncate">
                      {g.name} <span className="font-mono-num text-gold-ink">Lv.{g.level}</span>
                    </div>
                    <div className="text-2xs text-ink-3 truncate">Thủ lĩnh: {g.leaderName}</div>
                  </div>
                </div>
                <div className="font-mono-num font-semibold text-gold-ink shrink-0">
                  Quỹ {g.treasuryGold.toLocaleString()} LT
                </div>
              </div>
            ))
          )}

          {tab === 'cities' && (
            cityList.length === 0 ? (
              <EmptyStateCard title="Chưa có thành trì nào" description="Dữ liệu thành trì sẽ hiển thị tại đây." />
            ) : cityList.map((c, idx) => (
              <div key={c.id} className="flex items-center justify-between gap-3 rounded-md border border-line bg-panel px-3.5 py-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-num w-7 text-center font-semibold text-gold-ink">#{idx + 1}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-ink truncate">
                      {c.name} <span className="font-mono-num text-ink-3">Lv.{c.level}</span>
                    </div>
                    <div className="text-2xs text-ink-3 truncate">
                      {ZONES[c.zone]?.name ?? c.zone} · Thành chủ: {c.ownerName} · Thuế {c.taxRate}%
                    </div>
                  </div>
                </div>
                <div className="font-mono-num font-semibold text-gold-ink shrink-0">
                  Quỹ {c.treasuryGold.toLocaleString()} LT
                </div>
              </div>
            ))
          )}

          {tab === 'fallen' && (
            <>
              <div className="rounded-md border border-cinnabar/40 bg-cinnabar-wash p-3 text-2xs text-cinnabar-ink leading-relaxed">
                <b>Đền Anh Linh (1 mạng sống):</b> Lưu danh những đạo hữu đã tử trận. Mỗi anh linh của tài khoản cộng <b>+3% Phúc lợi kế thừa</b> (hiện có <b>+{legacyBonusPct}%</b>).
              </div>
              {fallenList.length === 0 ? (
                <EmptyStateCard title="Chưa có anh linh nào ngã xuống" description="Thế giới vẫn đang bình yên." />
              ) : (
                fallenList.map((f, idx) => (
                  <div key={f.id} className="flex items-center justify-between gap-3 rounded-md border border-line bg-panel px-3.5 py-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num w-7 text-center font-semibold text-cinnabar-ink">#{idx + 1}</span>
                      <div className="min-w-0">
                        <div className="font-semibold text-ink truncate">
                          {f.charName} <span className="font-mono-num text-ink-3">Lv.{f.level} · Hạng {f.advRank}</span>
                        </div>
                        <div className="text-2xs text-ink-3 truncate">
                          {f.deathCause} · {ZONES[f.zone]?.name ?? f.zone}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono-num text-2xs font-medium text-gold-ink shrink-0">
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
