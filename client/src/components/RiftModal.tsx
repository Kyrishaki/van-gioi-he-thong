import React, { useMemo, useState } from 'react';
import { Compass, Dices, Home, Map as MapIcon, Orbit, Swords } from 'lucide-react';
import { DUNGEONS } from '../../../shared/dungeons';
import { getDungeonEntryFee, getTeleportFee, scaleStrictGoldReward } from '../../../shared/economyConfig';
import { MONSTERS } from '../../../shared/monsters';
import { WILD_DEPTH_TIERS } from '../../../shared/numericCombat';
import { RANK_META } from '../../../shared/ranks';
import { getMapItemIdForZone, getRealmForZone, REALM_ORDER, REALMS } from '../../../shared/realms';
import { checkZoneAccess, RACES, ZONE_ENTRY_GATES } from '../../../shared/races';
import { OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import type { RealmId } from '../../../shared/types';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { OverviewWorldMap } from './OverviewWorldMap';
import { RankBadge } from './RankBadge';

type RiftTab = 'overview' | 'tactical' | 'world' | 'dungeon' | 'rift';
type RealmFilter = 'all' | RealmId;

export const RiftModal: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const store = useGameStore();
  const showFull = useShowFullDetails();
  const [tab, setTab] = useState<RiftTab>('overview');
  const [realmFilter, setRealmFilter] = useState<RealmFilter>('all');

  const currentZone = char?.currentZone ?? 'open_world';
  const zoneMeta = ZONES[currentZone];
  const currentRealm = REALMS[getRealmForZone(currentZone)];
  const zoneMonsters = useMemo(() => {
    const key =
      currentZone === 'hub' || currentZone === 'pvp_arena' || currentZone === 'dungeon'
        ? 'forest'
        : currentZone;
    const matched = MONSTERS.filter((m) => m.zone === key);
    return matched.length > 0 ? matched : MONSTERS.filter((m) => m.zone === 'forest');
  }, [currentZone]);

  if (!char) return null;

  const visibleWorldIds = OPEN_WORLD_ZONE_IDS.filter((zid) => {
    if (realmFilter === 'all') return true;
    return getRealmForZone(zid) === realmFilter;
  });

  const hasCurrentZoneMap =
    !zoneMeta?.isOpenWorld || Boolean(char.unlockedMaps?.includes(currentZone));
  const portalAccess = { allowed: true, reason: '' };

  return (
    <ModalShell
      title="Bản đồ"
      subtitle="Chọn vùng đất, tầng độ sâu, Dungeon F–SSS hoặc Bí cảnh vô tận"
      accent="#e3b04b"
    >

      {/* Top Tabs */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(244,234,214,0.08)] pb-2">
        <div className="flex flex-wrap gap-1 rounded-[4px] bg-[#1b0d0a] p-1">
          {[
            { id: 'overview' as RiftTab, label: 'Bản đồ tổng thể', icon: <MapIcon className="h-3.5 w-3.5 stroke-[1.5]" /> },
            { id: 'tactical' as RiftTab, label: 'Vùng hiện tại', icon: <Compass className="h-3.5 w-3.5 stroke-[1.5]" /> },
            { id: 'world' as RiftTab, label: `Danh sách (${OPEN_WORLD_ZONE_IDS.length})`, icon: <Compass className="h-3.5 w-3.5 stroke-[1.5]" /> },
            { id: 'dungeon' as RiftTab, label: 'Dungeon', icon: <Swords className="h-3.5 w-3.5 stroke-[1.5]" /> },
            { id: 'rift' as RiftTab, label: 'Bí cảnh', icon: <Orbit className="h-3.5 w-3.5 stroke-[1.5]" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                tab === t.id ? 'bg-[#4b2b22] text-[#e3b04b]' : 'text-[#cdb99c] hover:text-[#f4ead6]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => store.rerollOpenWorldSpawn()}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[rgba(244,234,214,0.12)] bg-[#40231c] px-3 py-1.5 text-xs font-medium text-[#cdb99c] hover:text-[#f4ead6] cursor-pointer"
          >
            <Dices className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Seed {store.worldSeed}</span>
          </button>
          <button
            onClick={() => store.recallToHub()}
            className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              char.currentZone === 'hub'
                ? 'border-[#e3b04b]/50 bg-[#311914] text-[#e3b04b]'
                : 'border-[rgba(244,234,214,0.12)] bg-[#40231c] text-[#f4ead6]'
            }`}
          >
            <Home className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Về thành (30 LT)</span>
          </button>
        </div>
      </div>

      {tab === 'overview' && <OverviewWorldMap />}

      {/* TAB 1: OPEN WORLD MAPS BY 7 REALMS */}
      {tab === 'world' && (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setRealmFilter('all')}
                className={`rounded-[4px] px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                  realmFilter === 'all'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600'
                }`}
              >
                Tất Cả ({OPEN_WORLD_ZONE_IDS.length})
              </button>
              {REALM_ORDER.map((rid) => {
                const r = REALMS[rid];
                return (
                  <button
                    key={rid}
                    onClick={() => setRealmFilter(rid)}
                    className={`rounded-[4px] px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                      realmFilter === rid
                        ? 'bg-cyan-400 text-slate-950'
                        : 'border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {r.icon} {r.name}
                  </button>
                );
              })}
            </div>
            {showFull && (
              <span className="text-[11px] text-slate-400">
                Mỗi vùng thuộc 1 Giới Vực riêng gồm 5 Thành Trì (Đại Thành, Thị Trấn, Tiền Đồn) nối bằng đường mòn. Mua Bản Đồ tại [M] để mở sương mù!
              </span>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleWorldIds.map((zid) => {
              const z = ZONES[zid];
              const r = REALMS[getRealmForZone(zid)];
              const isHere = char.currentZone === zid;
              const hasMap = Boolean(char.unlockedMaps?.includes(zid));
              const threat = z.baseThreat ?? 1;
              const isAdminBypass = Boolean(store.adminBypassGates && store.authUser?.role === 'admin');
              const access = checkZoneAccess(char, zid, isAdminBypass);
              const gate = ZONE_ENTRY_GATES[zid];
              const nativeNames = gate?.nativeRaces.map((rid) => `${RACES[rid].icon}${RACES[rid].shortName}`).join(', ');
              return (
                <div
                  key={zid}
                  id={'atlas-' + zid}
                  className={`flex flex-col justify-between rounded-[6px] border p-3 text-xs transition ${
                    isHere ? 'border-emerald-400 bg-emerald-950/30' : access.allowed ? 'border-slate-800 bg-slate-950 hover:border-slate-600' : 'border-rose-500/40 bg-slate-950/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold" style={{ color: z.accentColor }}>
                        {z.icon} {z.name}
                      </span>
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-bold text-slate-300">
                        {z.width}×{z.height}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span className="rounded bg-slate-900 px-1.5 py-0.5" style={{ color: r.color }}>
                        {r.icon} {r.name}
                      </span>
                      {nativeNames && (
                        <span className="rounded bg-slate-900 px-1.5 py-0.5 text-purple-300">
                          {nativeNames}
                        </span>
                      )}
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 text-amber-300">Lv.{z.minLevel}+</span>
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 text-rose-300">x{threat.toFixed(2)}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          hasMap ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {hasMap ? 'Đã Tích Hợp' : 'Sương Mù'}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          access.allowed ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {access.allowed ? 'Thông Hành' : 'Bị Phong Ấn'}
                      </span>
                    </div>

                    {!access.allowed && (
                      <div className="mt-1.5 rounded-[4px] border border-rose-500/35 bg-rose-950/35 px-2 py-1 text-[11px] text-rose-200">
                        {access.reason}
                      </div>
                    )}

                    {showFull && (
                      <div className="mt-1.5 space-y-1 text-[11px] text-slate-300">
                        <div>{z.description}</div>
                        <div className="text-[11px] text-rose-300">{r.hazardLabel}</div>
                        {z.neighbors && z.neighbors.length > 0 && (
                          <div className="text-[11px] text-cyan-300">
                            Cổng thông: {z.neighbors.map((n) => ZONES[n]?.name ?? n).join(', ')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex gap-1.5">
                    {(() => {
                      const tpFee = getTeleportFee(zid, 1, threat);
                      return (
                        <button
                          onClick={() => store.travelToZone(zid)}
                          disabled={!isHere && !portalAccess.allowed}
                          title={!portalAccess.allowed ? portalAccess.reason : undefined}
                          className={`flex-1 rounded-[4px] py-1.5 text-xs font-semibold cursor-pointer transition disabled:opacity-45 disabled:cursor-not-allowed ${
                            isHere
                              ? 'border border-[#62b894]/55 bg-[#62b894]/15 text-[#8fd6b4]'
                              : 'border border-[rgba(244,234,214,0.16)] bg-[#311914] text-[#f4ead6] hover:border-[#e3b04b]'
                          }`}
                        >
                          {isHere ? 'Đang Ở Đây' : `Đến Vùng (${tpFee} LT)`}
                        </button>
                      );
                    })()}
                    {!hasMap && (
                      <button
                        onClick={() => store.buyWorldMap(getMapItemIdForZone(zid))}
                        title="Mua & tích hợp Bản Đồ vùng này tại Thương Hội [M]"
                        className="rounded-[4px] border border-[#6d9fc4]/45 bg-[#6d9fc4]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#a9cbe2] hover:bg-[#6d9fc4]/25 cursor-pointer"
                      >
                        Mua Map
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 1B: DIGITIZED ZONE TELEMETRY TABLE */}
      {tab === 'tactical' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-[#e3b04b]/35 bg-[#2b1511] p-3.5">
            <div>
              <div className="text-sm font-bold text-[#f4ead6]">
                {zoneMeta.icon} {zoneMeta.name}
                <span className="ml-2 text-xs font-normal text-[#cdb99c]">
                  {currentRealm.icon} {currentRealm.name}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-3 font-mono-num text-[11px] text-[#e3d3ba]">
                <span>Cấp khuyến nghị: <b className="text-[#e3b04b]">Lv.{zoneMeta.minLevel}+</b></span>
                <span>Hệ số nguy hiểm: <b className="text-[#ff8f72]">x{(zoneMeta.baseThreat ?? 1).toFixed(2)}</b></span>
                <span>Hiệu ứng vùng: <b className="text-[#ffb7a3]">{currentRealm.hazardLabel}</b></span>
              </div>
            </div>
            {!hasCurrentZoneMap ? (
              <button
                onClick={() => store.buyWorldMap(getMapItemIdForZone(currentZone))}
                className="rounded-[4px] bg-[#e3b04b] px-3.5 py-1.5 font-bold text-[#24110e] cursor-pointer"
              >
                Mua dữ liệu bản đồ
              </button>
            ) : (
              <span className="rounded-[4px] border border-[#62b894]/40 bg-[#62b894]/10 px-3 py-1 font-medium text-[#8fd6b4]">
                Đã mở bản đồ
              </span>
            )}
          </div>

          <div className="rounded-[4px] border border-[rgba(244,234,214,0.1)] bg-[#2b1511] p-3.5">
            <h3 className="mb-2.5 text-xs font-bold text-[#e3b04b]">Bảng xác suất theo độ sâu</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono-num text-[11px]">
                <thead className="border-b border-[rgba(244,234,214,0.1)] text-[#cdb99c]">
                  <tr>
                    <th className="py-1.5 pr-3">Tầng Độ Sâu</th>
                    <th className="py-1.5 pr-3">Khoảng Cách</th>
                    <th className="py-1.5 pr-3">Hạng</th>
                    <th className="py-1.5 pr-3">Chạm Trán</th>
                    <th className="py-1.5 pr-3">Tinh Anh</th>
                    <th className="py-1.5 pr-3">Boss</th>
                    <th className="py-1.5 pr-3">Sự Kiện</th>
                    <th className="py-1.5">Thưởng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(244,234,214,0.06)] text-[#f4ead6]">
                  {WILD_DEPTH_TIERS.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2 pr-3 font-sans font-semibold">{d.label}</td>
                      <td className="py-2 pr-3 text-[#e3d3ba]">{d.meters}m</td>
                      <td className="py-2 pr-3 text-[#e3b04b]">{d.rankRange}</td>
                      <td className="py-2 pr-3 text-[#ffb7a3]">{d.monsterChancePct}%</td>
                      <td className="py-2 pr-3 text-[#f0cb78]">{d.eliteChancePct}%</td>
                      <td className="py-2 pr-3 text-[#ff8f72]">{d.bossChancePct}%</td>
                      <td className="py-2 pr-3 text-[#a9cbe2]">{d.eventChancePct}%</td>
                      <td className="py-2 text-[#8fd6b4]">x{d.rewardMult.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-[4px] border border-[rgba(244,234,214,0.1)] bg-[#2b1511] p-3.5">
            <h3 className="mb-2.5 text-xs font-bold text-[#e3b04b]">
              Quái vật trong vùng ({zoneMonsters.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono-num text-[11px]">
                <thead className="border-b border-[rgba(244,234,214,0.1)] text-[#cdb99c]">
                  <tr>
                    <th className="py-1.5 pr-3">Sinh Vật</th>
                    <th className="py-1.5 pr-3">Loại</th>
                    <th className="py-1.5 pr-3">HP gốc</th>
                    <th className="py-1.5 pr-3">ATK / DEF</th>
                    <th className="py-1.5 pr-3">EXP</th>
                    <th className="py-1.5">Linh Thạch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(244,234,214,0.06)] text-[#f4ead6]">
                  {zoneMonsters.map((m) => (
                    <tr key={m.id}>
                      <td className="py-1.5 pr-3 font-sans font-medium" style={{ color: hasCurrentZoneMap ? m.color : '#cdb99c' }}>
                        {hasCurrentZoneMap ? m.name : 'Sinh vật chưa rõ (Cần Bản Đồ)'}
                      </td>
                      <td className="py-1.5 pr-3 text-[#e3d3ba]">
                        {m.isBoss ? 'Boss' : m.isElite ? 'Tinh Anh' : 'Thường'}
                      </td>
                      <td className="py-1.5 pr-3">{hasCurrentZoneMap ? m.maxHp : '???'}</td>
                      <td className="py-1.5 pr-3">{hasCurrentZoneMap ? `${m.atk} / ${m.def}` : '?? / ??'}</td>
                      <td className="py-1.5 pr-3 text-[#a9cbe2]">{hasCurrentZoneMap ? m.expReward : '???'}</td>
                      <td className="py-1.5 text-[#e3b04b]">
                        {hasCurrentZoneMap ? `${m.goldReward[0]}–${m.goldReward[1]}` : '???'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 7 RANKED DUNGEONS */}
      {tab === 'dungeon' && (
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-extrabold tracking-wider text-amber-300">
              7 Cổng Dungeon (F → SSS)
            </h3>
            {showFull && <span className="text-[11px] text-slate-400">Hạ Boss → Mở Rương Kho Báu ngay giữa đấu trường</span>}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {DUNGEONS.map((d) => {
              const meta = RANK_META[d.rank];
              const locked = char.level < d.minLevel;
              const clears = char.dungeonClears?.[d.rank] ?? 0;
              return (
                <div
                  key={d.rank}
                  className="flex flex-col justify-between rounded-[6px] border bg-slate-950 p-3 text-xs"
                  style={{ borderColor: meta.border, background: meta.bg }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <RankBadge rank={d.rank} size="md" />
                      <span className="text-[11px] font-bold text-slate-300">Lv.{d.minLevel}+</span>
                    </div>
                    <div className="mt-2 text-sm font-extrabold text-[#f4ead6]">{d.name}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[11px] font-bold">
                      <span className="rounded bg-slate-950/70 px-1.5 py-0.5 text-amber-300">
                        Rương {d.chestRank}
                      </span>
                      <span className="rounded bg-slate-950/70 px-1.5 py-0.5 text-yellow-300">
                        +{scaleStrictGoldReward(d.rewardGold, 'dungeon')} LT
                      </span>
                      {d.statPointBonus && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-300">
                          +{d.statPointBonus} Điểm
                        </span>
                      )}
                    </div>
                    {clears > 0 && (
                      <div className="mt-1 text-[11px] text-emerald-300">Đã thắng: {clears} lần</div>
                    )}
                  </div>

                  <button
                    disabled={locked || !portalAccess.allowed}
                    title={!portalAccess.allowed ? portalAccess.reason : undefined}
                    onClick={() => store.enterDungeon(d.rank)}
                    className="mt-3 w-full rounded-[4px] bg-[#2b1511] border border-[rgba(244,234,214,0.16)] py-1.5 font-semibold text-[#f4ead6] hover:border-[#e3b04b] disabled:opacity-40 cursor-pointer"
                  >
                    {locked ? `Cần Lv.${d.minLevel}` : `Vào Dungeon (${getDungeonEntryFee(d.rank)} LT)`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: ENDLESS RIFT */}
      {tab === 'rift' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-[6px] border border-purple-500/50 bg-purple-950/30 p-4 text-xs">
            <div className="text-base font-extrabold text-purple-300">Hư Không Bí Cảnh Vô Tận</div>
            <div className="mt-1 text-slate-300">
              Tầng hiện tại: <b>Tầng {Math.max(1, char.riftFloor)}</b> • Kỷ lục: <b>Tầng {char.bestRiftFloor}</b>
            </div>
            <div className="mt-3 flex gap-2">
              {(() => {
                const curFloor = Math.max(1, char.riftFloor);
                const nextFloor = Math.max(1, char.riftFloor + 1);
                const feeCur = getTeleportFee('rift', curFloor);
                const feeNext = getTeleportFee('rift', nextFloor);
                return (
                  <>
                    <button
                      disabled={!portalAccess.allowed}
                      onClick={() => store.travelToZone('rift', curFloor)}
                      className="flex-1 rounded-[4px] bg-purple-600 py-2 font-semibold text-[#f4ead6] hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
                    >
                      Vào Tầng {curFloor} ({feeCur} LT)
                    </button>
                    <button
                      disabled={!portalAccess.allowed}
                      onClick={() => store.travelToZone('rift', nextFloor)}
                      className="flex-1 rounded-[4px] border border-purple-400/50 bg-[#2b1511] py-2 font-semibold text-purple-200 hover:border-purple-300 disabled:opacity-40 cursor-pointer"
                    >
                      Lên Tầng {nextFloor} ({feeNext} LT)
                    </button>
                  </>
                );
              })()}
            </div>
          </div>

          <div className="rounded-[6px] border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="text-sm font-extrabold text-amber-300">Vạn Giới Thành (Khu An Toàn)</div>
            {showFull && (
              <div className="mt-1 text-slate-400">
                Nơi tập trung Cọc Gỗ Thử Kiếm DPS, Ruộng Linh Điền trực tiếp 2D và người chơi online.
              </div>
            )}
            <button
              onClick={() => store.recallToHub()}
              className="mt-3 w-full rounded-[4px] border border-[#e3b04b]/50 bg-[#e3b04b]/15 py-2 font-semibold text-[#e3b04b] hover:bg-[#e3b04b]/25 cursor-pointer"
            >
              Về Vạn Giới Thành (30 LT)
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
};
