import React, { useMemo, useState } from 'react';
import { inkOf } from '../utils/tone';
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
      title="Chạy Map, 7 Giới vực & Phó bản"
      subtitle="Chọn vùng đất, tầng độ sâu, Dungeon F–SSS hoặc Bí cảnh vô tận"
      accent="#b57a00"
    >

      {/* Top Tabs */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <div className="flex flex-wrap gap-1 rounded-md bg-well p-1">
          {[
            { id: 'overview' as RiftTab, label: 'Bản đồ tổng thể', icon: <MapIcon className="h-3.5 w-3.5 stroke-2" /> },
            { id: 'tactical' as RiftTab, label: 'Vùng hiện tại', icon: <Compass className="h-3.5 w-3.5 stroke-2" /> },
            { id: 'world' as RiftTab, label: `Danh sách (${OPEN_WORLD_ZONE_IDS.length})`, icon: <Compass className="h-3.5 w-3.5 stroke-2" /> },
            { id: 'dungeon' as RiftTab, label: 'Dungeon', icon: <Swords className="h-3.5 w-3.5 stroke-2" /> },
            { id: 'rift' as RiftTab, label: 'Bí cảnh', icon: <Orbit className="h-3.5 w-3.5 stroke-2" /> },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                tab === t.id ? 'bg-azure text-white' : 'text-ink-3 hover:text-ink'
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
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-raise px-3 py-1.5 text-xs font-medium text-ink-3 hover:text-ink cursor-pointer"
          >
            <Dices className="h-3.5 w-3.5 stroke-2" />
            <span>Seed {store.worldSeed}</span>
          </button>
          <button
            onClick={() => store.recallToHub()}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              char.currentZone === 'hub'
                ? 'border-gold/70 bg-well text-gold-ink'
                : 'border-line bg-raise text-ink'
            }`}
          >
            <Home className="h-3.5 w-3.5 stroke-2" />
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
                className={`rounded-lg px-2.5 py-1 text-2xs font-semibold cursor-pointer ${
                  realmFilter === 'all'
                    ? 'bg-azure text-white'
                    : 'border border-line-2 bg-well text-ink-2 hover:border-line-2'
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
                    className={`rounded-lg px-2.5 py-1 text-2xs font-semibold cursor-pointer ${
                      realmFilter === rid
                        ? 'bg-azure text-white'
                        : 'border border-line-2 bg-well text-ink-2 hover:border-line-2'
                    }`}
                  >
                    {r.icon} {r.name}
                  </button>
                );
              })}
            </div>
            {showFull && (
              <span className="text-2xs text-ink-3">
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
                  className={`flex flex-col justify-between rounded-lg border p-3 text-xs transition ${
                    isHere ? 'border-jade bg-jade-wash' : access.allowed ? 'border-line-2 bg-well hover:border-line-2' : 'border-cinnabar/40 bg-well'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold" style={{ color: inkOf(z.accentColor) }}>
                        {z.icon} {z.name}
                      </span>
                      <span className="rounded bg-panel px-1.5 py-0.5 text-2xs font-semibold text-ink-2">
                        {z.width}×{z.height}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-2xs font-semibold">
                      <span className="rounded bg-panel px-1.5 py-0.5" style={{ color: inkOf(r.color) }}>
                        {r.icon} {r.name}
                      </span>
                      {nativeNames && (
                        <span className="rounded bg-panel px-1.5 py-0.5 text-plum-ink">
                          {nativeNames}
                        </span>
                      )}
                      <span className="rounded bg-panel px-1.5 py-0.5 text-gold-ink">Lv.{z.minLevel}+</span>
                      <span className="rounded bg-panel px-1.5 py-0.5 text-cinnabar-ink">x{threat.toFixed(2)}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          hasMap ? 'bg-jade-wash text-jade-ink' : 'bg-gold-wash text-gold-ink'
                        }`}
                      >
                        {hasMap ? 'Đã Tích Hợp' : 'Sương Mù'}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          access.allowed ? 'bg-jade-wash text-jade-ink' : 'bg-cinnabar-wash text-cinnabar-ink'
                        }`}
                      >
                        {access.allowed ? 'Thông Hành' : 'Bị Phong Ấn'}
                      </span>
                    </div>

                    {!access.allowed && (
                      <div className="mt-1.5 rounded-lg border border-cinnabar/40 bg-cinnabar-wash px-2 py-1 text-2xs text-cinnabar-ink">
                        {access.reason}
                      </div>
                    )}

                    {showFull && (
                      <div className="mt-1.5 space-y-1 text-2xs text-ink-2">
                        <div>{z.description}</div>
                        <div className="text-2xs text-cinnabar-ink">{r.hazardLabel}</div>
                        {z.neighbors && z.neighbors.length > 0 && (
                          <div className="text-2xs text-azure-ink">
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
                          className={`flex-1 rounded-md py-1.5 text-xs font-semibold cursor-pointer transition disabled:opacity-45 disabled:cursor-not-allowed ${
                            isHere
                              ? 'border border-jade/70 bg-jade-wash text-jade-ink'
                              : 'border border-line-2 bg-panel text-ink hover:border-gold'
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
                        className="rounded-md border border-azure/70 bg-azure-wash px-2.5 py-1.5 text-2xs font-semibold text-azure-ink hover:bg-azure-wash cursor-pointer"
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
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gold/40 bg-well p-3.5">
            <div>
              <div className="text-sm font-semibold text-ink">
                {zoneMeta.icon} {zoneMeta.name}
                <span className="ml-2 text-xs font-normal text-ink-3">
                  {currentRealm.icon} {currentRealm.name}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-3 font-mono-num text-2xs text-ink-2">
                <span>Cấp khuyến nghị: <b className="text-gold-ink">Lv.{zoneMeta.minLevel}+</b></span>
                <span>Hệ số nguy hiểm: <b className="text-cinnabar-ink">x{(zoneMeta.baseThreat ?? 1).toFixed(2)}</b></span>
                <span>Hiệu ứng vùng: <b className="text-cinnabar-ink">{currentRealm.hazardLabel}</b></span>
              </div>
            </div>
            {!hasCurrentZoneMap ? (
              <button
                onClick={() => store.buyWorldMap(getMapItemIdForZone(currentZone))}
                className="rounded-lg bg-gold px-3.5 py-1.5 font-semibold text-ink cursor-pointer"
              >
                Mua dữ liệu bản đồ
              </button>
            ) : (
              <span className="rounded-lg border border-jade/40 bg-jade-wash px-3 py-1 font-medium text-jade-ink">
                Đã mở bản đồ
              </span>
            )}
          </div>

          <div className="rounded-lg border border-line bg-well p-3.5">
            <h3 className="mb-2.5 text-xs font-semibold text-gold-ink">Bảng xác suất theo độ sâu</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono-num text-2xs">
                <thead className="border-b border-line text-ink-3">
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
                <tbody className="divide-y divide-line text-ink">
                  {WILD_DEPTH_TIERS.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2 pr-3 font-sans font-semibold">{d.label}</td>
                      <td className="py-2 pr-3 text-ink-2">{d.meters}m</td>
                      <td className="py-2 pr-3 text-gold-ink">{d.rankRange}</td>
                      <td className="py-2 pr-3 text-cinnabar-ink">{d.monsterChancePct}%</td>
                      <td className="py-2 pr-3 text-gold-ink">{d.eliteChancePct}%</td>
                      <td className="py-2 pr-3 text-cinnabar-ink">{d.bossChancePct}%</td>
                      <td className="py-2 pr-3 text-azure-ink">{d.eventChancePct}%</td>
                      <td className="py-2 text-jade-ink">x{d.rewardMult.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border border-line bg-well p-3.5">
            <h3 className="mb-2.5 text-xs font-semibold text-gold-ink">
              Quái vật trong vùng ({zoneMonsters.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono-num text-2xs">
                <thead className="border-b border-line text-ink-3">
                  <tr>
                    <th className="py-1.5 pr-3">Sinh Vật</th>
                    <th className="py-1.5 pr-3">Loại</th>
                    <th className="py-1.5 pr-3">HP gốc</th>
                    <th className="py-1.5 pr-3">ATK / DEF</th>
                    <th className="py-1.5 pr-3">EXP</th>
                    <th className="py-1.5">Linh Thạch</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-ink">
                  {zoneMonsters.map((m) => (
                    <tr key={m.id}>
                      <td className="py-1.5 pr-3 font-sans font-medium" style={{ color: inkOf(hasCurrentZoneMap ? m.color : '#577279') }}>
                        {hasCurrentZoneMap ? m.name : 'Sinh vật chưa rõ (Cần Bản Đồ)'}
                      </td>
                      <td className="py-1.5 pr-3 text-ink-2">
                        {m.isBoss ? 'Boss' : m.isElite ? 'Tinh Anh' : 'Thường'}
                      </td>
                      <td className="py-1.5 pr-3">{hasCurrentZoneMap ? m.maxHp : '???'}</td>
                      <td className="py-1.5 pr-3">{hasCurrentZoneMap ? `${m.atk} / ${m.def}` : '?? / ??'}</td>
                      <td className="py-1.5 pr-3 text-azure-ink">{hasCurrentZoneMap ? m.expReward : '???'}</td>
                      <td className="py-1.5 text-gold-ink">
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
            <h3 className="text-xs font-semibold text-gold-ink">
              7 Cổng Dungeon (F → SSS)
            </h3>
            {showFull && <span className="text-2xs text-ink-3">Hạ Boss → Mở Rương Kho Báu ngay giữa đấu trường</span>}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {DUNGEONS.map((d) => {
              const meta = RANK_META[d.rank];
              const locked = char.level < d.minLevel;
              const clears = char.dungeonClears?.[d.rank] ?? 0;
              return (
                <div
                  key={d.rank}
                  className="flex flex-col justify-between rounded-lg border bg-well p-3 text-xs"
                  style={{ borderColor: meta.border, background: meta.bg }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <RankBadge rank={d.rank} size="md" />
                      <span className="text-2xs font-semibold text-ink-2">Lv.{d.minLevel}+</span>
                    </div>
                    <div className="mt-2 text-sm font-semibold text-ink">{d.name}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-2xs font-semibold">
                      <span className="rounded bg-well px-1.5 py-0.5 text-gold-ink">
                        Rương {d.chestRank}
                      </span>
                      <span className="rounded bg-well px-1.5 py-0.5 text-gold-ink">
                        +{scaleStrictGoldReward(d.rewardGold, 'dungeon')} LT
                      </span>
                      {d.statPointBonus && (
                        <span className="rounded bg-jade-wash px-1.5 py-0.5 text-jade-ink">
                          +{d.statPointBonus} Điểm
                        </span>
                      )}
                    </div>
                    {clears > 0 && (
                      <div className="mt-1 text-2xs text-jade-ink">Đã thắng: {clears} lần</div>
                    )}
                  </div>

                  <button
                    disabled={locked || !portalAccess.allowed}
                    title={!portalAccess.allowed ? portalAccess.reason : undefined}
                    onClick={() => store.enterDungeon(d.rank)}
                    className="mt-3 w-full rounded-md bg-panel border border-line-2 py-1.5 font-semibold text-ink hover:border-gold disabled:opacity-40 cursor-pointer"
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
          <div className="rounded-lg border border-plum/70 bg-plum-wash p-4 text-xs">
            <div className="text-base font-semibold text-plum-ink">Hư Không Bí Cảnh Vô Tận</div>
            <div className="mt-1 text-ink-2">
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
                      className="flex-1 rounded-md bg-plum py-2 font-semibold text-white hover:bg-plum-2 disabled:opacity-40 cursor-pointer"
                    >
                      Vào Tầng {curFloor} ({feeCur} LT)
                    </button>
                    <button
                      disabled={!portalAccess.allowed}
                      onClick={() => store.travelToZone('rift', nextFloor)}
                      className="flex-1 rounded-md border border-plum/70 bg-panel py-2 font-semibold text-plum-ink hover:border-plum disabled:opacity-40 cursor-pointer"
                    >
                      Lên Tầng {nextFloor} ({feeNext} LT)
                    </button>
                  </>
                );
              })()}
            </div>
          </div>

          <div className="rounded-lg border border-line-2 bg-well p-4 text-xs">
            <div className="text-sm font-semibold text-gold-ink">Vạn Giới Thành (Khu An Toàn)</div>
            {showFull && (
              <div className="mt-1 text-ink-3">
                Nơi tập trung Cọc Gỗ Thử Kiếm DPS, Ruộng Linh Điền trực tiếp 2D và người chơi online.
              </div>
            )}
            <button
              onClick={() => store.recallToHub()}
              className="mt-3 w-full rounded-md border border-gold/70 bg-gold-wash py-2 font-semibold text-gold-ink hover:bg-gold-wash cursor-pointer"
            >
              Về Vạn Giới Thành (30 LT)
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
};
