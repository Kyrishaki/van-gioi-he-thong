import { WorldAtlas } from './WorldAtlas';
import React, { useMemo, useState } from 'react';
import { DUNGEONS } from '../../../shared/dungeons';
import { getDungeonEntryFee, getTeleportFee, scaleStrictGoldReward } from '../../../shared/economyConfig';
import { RANK_META } from '../../../shared/ranks';
import { getMapItemIdForZone, getRealmForZone, REALM_ORDER, REALMS } from '../../../shared/realms';
import { checkZoneAccess, RACES, ZONE_ENTRY_GATES } from '../../../shared/races';
import { canAccessWorldService } from '../../../shared/worldInteraction';
import { isTutorialFinished, TUTORIAL_QUESTS } from '../../../shared/progression';
import { HUB_STATIONS, OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import type { RealmId } from '../../../shared/types';
import { generateZoneLayout } from '../engine/ProceduralMap';
import { useGameStore, useShowFullDetails } from '../store/useGameStore';
import { ModalShell } from './ModalShell';
import { RankBadge } from './RankBadge';

type RiftTab = 'tactical' | 'world' | 'dungeon' | 'rift';
type RealmFilter = 'all' | RealmId;

interface Props {
  playerPos?: { x: number; y: number } | null;
}

export const RiftModal: React.FC<Props> = ({ playerPos }) => {
  const char = useGameStore((s) => s.character);
  const store = useGameStore();
  const showFull = useShowFullDetails();
  const [tab, setTab] = useState<RiftTab>('tactical');
  const [realmFilter, setRealmFilter] = useState<RealmFilter>('all');

  const currentZone = char?.currentZone ?? 'open_world';
  const tacticalLayout = useMemo(
    () => generateZoneLayout(currentZone, char?.riftFloor ?? 1, store.worldSeed),
    [currentZone, char?.riftFloor, store.worldSeed]
  );

  if (!char) return null;

  const visibleWorldIds = OPEN_WORLD_ZONE_IDS.filter((zid) => {
    if (realmFilter === 'all') return true;
    return getRealmForZone(zid) === realmFilter;
  });

  const hasCurrentZoneMap =
    !ZONES[currentZone]?.isOpenWorld || Boolean(char.unlockedMaps?.includes(currentZone));
  const portalAccess = canAccessWorldService('rift', store.nearbyInteraction, store.adminGodMode);
  const svgScale = Math.max(0.28, tacticalLayout.width / 10000);

  return (
    <ModalShell
      title="Bản Đồ Vạn Giới, Giới Vực & Phó Bản"
      subtitle="Luôn mở được bản đồ [B] ở mọi nơi • Truyền tống cần đứng cạnh Cổng Dịch Chuyển [F] và trả phí Linh Thạch"
      accent="#d4a853"
    >
      {!isTutorialFinished(char.tutorial) && !store.adminGodMode && (
        <div className="mb-3 rounded-[10px] border border-[#e5484d]/50 bg-[#e5484d]/12 px-3 py-2 text-xs font-medium text-[#fecdd3]">
          Khóa Tự Do Khám Phá: Hoàn thành đủ {char.tutorial?.claimedIds?.length ?? 0}/{TUTORIAL_QUESTS.length} bước Hướng Dẫn Tân Thủ để mở khóa Dịch Chuyển vùng, Phó Bản & Khám Phá Tự Do.
        </div>
      )}

      {/* Portal Proximity Banner */}
      <div
        className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-xs ${
          portalAccess.allowed
            ? 'border-[#4cc38a]/40 bg-[#16211c] text-[#a7f3d0]'
            : 'border-[#d4a853]/30 bg-[#1c1a18] text-[#c4bdb2]'
        }`}
      >
        <span>
          {portalAccess.allowed
            ? `✓ Đang đứng cạnh ${portalAccess.sourceLabel ?? 'Cổng Dịch Chuyển [F]'} — Có thể truyền tống sang vùng khác, vào Dungeon hoặc Bí Cảnh.`
            : '🗺️ Đang xem Bản Đồ từ xa — Để truyền tống vùng khác hoặc vào Dungeon/Bí Cảnh, hãy tới gần Cổng Dịch Chuyển [F] trong Thành Trì.'}
        </span>
      </div>

      {/* Top Tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(239,233,222,0.1)] pb-3">
        <div className="lg-segmented inline-flex flex-wrap gap-1 rounded-[10px] p-1">
          <button
            onClick={() => setTab('tactical')}
            className={`rounded-[8px] px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
              tab === 'tactical' ? 'bg-[#262421] text-[#d4a853] border border-[#d4a853]/45' : 'text-[#c4bdb2] hover:text-[#efe9de]'
            }`}
          >
            🗺️ Bản Đồ Vùng Hiện Tại
          </button>
          <button
            onClick={() => setTab('world')}
            className={`rounded-[8px] px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
              tab === 'world' ? 'bg-[#262421] text-[#4cc38a] border border-[#4cc38a]/45' : 'text-[#c4bdb2] hover:text-[#efe9de]'
            }`}
          >
            🌍 7 Giới Vực ({OPEN_WORLD_ZONE_IDS.length} Map)
          </button>
          <button
            onClick={() => setTab('dungeon')}
            className={`rounded-[8px] px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
              tab === 'dungeon' ? 'bg-[#262421] text-[#d4a853] border border-[#d4a853]/45' : 'text-[#c4bdb2] hover:text-[#efe9de]'
            }`}
          >
            ⚔️ 7 Dungeon (F → SSS)
          </button>
          <button
            onClick={() => setTab('rift')}
            className={`rounded-[8px] px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
              tab === 'rift' ? 'bg-[#262421] text-[#c084fc] border border-[#c084fc]/45' : 'text-[#c4bdb2] hover:text-[#efe9de]'
            }`}
          >
            🌀 Bí Cảnh Vô Tận
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => store.rerollOpenWorldSpawn()}
            className="lg-btn-ghost rounded-[8px] px-3 py-1.5 text-xs font-semibold text-[#4cc38a] cursor-pointer"
          >
            🎲 Đổi bản đồ · {store.worldSeed}
          </button>
          <button
            onClick={() => store.recallToHub()}
            className={`lg-btn-ghost rounded-[8px] px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              char.currentZone === 'hub' ? '!border-[#d4a853]/60 text-[#d4a853]' : 'text-[#efe9de]'
            }`}
          >
            🏛️ Về Vạn Giới Thành (30 LT)
          </button>
        </div>
      </div>

      {/* TAB 1: OPEN WORLD MAPS BY 7 REALMS */}
      {tab === 'world' && (
        <div>
          {realmFilter === 'all' && <WorldAtlas current={currentZone} />}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setRealmFilter('all')}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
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
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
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
                  className={`flex flex-col justify-between rounded-2xl border p-3 text-xs transition ${
                    isHere ? 'border-emerald-400 bg-emerald-950/30' : access.allowed ? 'border-slate-800 bg-slate-950 hover:border-slate-600' : 'border-rose-500/40 bg-slate-950/80'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold" style={{ color: z.accentColor }}>
                        {z.icon} {z.name}
                      </span>
                      <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                        {z.width}×{z.height}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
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
                        {hasMap ? '🗺️ Đã Tích Hợp' : '🌫️ Sương Mù'}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          access.allowed ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {access.allowed ? '🔓 Thông Hành' : '🔒 Bị Phong Ấn'}
                      </span>
                    </div>

                    {!access.allowed && (
                      <div className="mt-1.5 rounded-lg border border-rose-500/35 bg-rose-950/35 px-2 py-1 text-[10px] text-rose-200">
                        {access.reason}
                      </div>
                    )}

                    {showFull && (
                      <div className="mt-1.5 space-y-1 text-[11px] text-slate-300">
                        <div>{z.description}</div>
                        <div className="text-[10px] text-rose-300">⚠️ {r.hazardLabel}</div>
                        {z.neighbors && z.neighbors.length > 0 && (
                          <div className="text-[10px] text-cyan-300">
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
                          className={`flex-1 rounded-[8px] py-1.5 text-xs font-semibold cursor-pointer transition disabled:opacity-45 disabled:cursor-not-allowed ${
                            isHere
                              ? 'border border-[#4cc38a]/55 bg-[#4cc38a]/15 text-[#a7f3d0]'
                              : 'border border-[rgba(239,233,222,0.16)] bg-[#1c1a18] text-[#efe9de] hover:border-[#d4a853]'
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
                        className="rounded-[8px] border border-[#38bdf8]/45 bg-[#38bdf8]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#7dd3fc] hover:bg-[#38bdf8]/25 cursor-pointer"
                      >
                        🗺️ Mua Map
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 1B: TACTICAL MAP SVG PREVIEW FOR CURRENT ZONE */}
      {tab === 'tactical' && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/35 bg-slate-950 p-3">
            <div>
              <span className="font-extrabold text-cyan-300">
                {ZONES[currentZone].icon} {ZONES[currentZone].name}
              </span>
              <span className="ml-2 text-slate-400">
                ({tacticalLayout.width}×{tacticalLayout.height} • {REALMS[tacticalLayout.realm].name})
              </span>
            </div>
            {!hasCurrentZoneMap ? (
              <button
                onClick={() => store.buyWorldMap(getMapItemIdForZone(currentZone))}
                className="rounded-xl bg-amber-400 px-3.5 py-1.5 font-extrabold text-slate-950 cursor-pointer"
              >
                🗺️ Mua Bản Đồ Vùng Này (Xóa Sương Mù)
              </button>
            ) : (
              <span className="rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3 py-1 font-bold text-emerald-300">
                ✓ Bản Đồ Đã Đồng Bộ Toàn Diện
              </span>
            )}
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-cyan-500/40 bg-slate-950 p-2">
            <svg viewBox={`0 0 ${tacticalLayout.width} ${tacticalLayout.height}`} className="w-full h-[380px] rounded-xl bg-[#070d19]">
              {/* Biome patches */}
              {tacticalLayout.biomePatches?.map((bp, i) => (
                <circle key={i} cx={bp.x} cy={bp.y} r={bp.radius} fill={bp.color} stroke={bp.strokeColor} strokeOpacity={0.35} strokeWidth={12} />
              ))}

              {/* Winding Roads */}
              {tacticalLayout.roads?.map((rd) => (
                <polyline
                  key={rd.id}
                  fill="none"
                  stroke={rd.color}
                  strokeWidth={rd.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.78}
                  points={rd.points.map((p) => `${p.x},${p.y}`).join(' ')}
                />
              ))}

              {/* Portals */}
              {tacticalLayout.worldPortals?.map((wp) => (
                <g key={wp.id}>
                  <circle cx={wp.x} cy={wp.y} r={95} fill={wp.color} fillOpacity={0.35} stroke="#ffffff" strokeWidth={18} />
                  {hasCurrentZoneMap && (
                    <text x={wp.x} y={wp.y - 130} textAnchor="middle" fill="#e2e8f0" fontSize={190} fontWeight="bold">
                      {wp.icon} {ZONES[wp.targetZone].name}
                    </text>
                  )}
                </g>
              ))}

              {/* 5 Settlements (Capital / Towns / Outposts) */}
              {tacticalLayout.settlements?.map((stl) => {
                const disc = char.discoveredSettlements?.includes(stl.id) || stl.tier === 'capital';
                if (!hasCurrentZoneMap && !disc) return null;
                return (
                  <g key={stl.id}>
                    <circle
                      cx={stl.x}
                      cy={stl.y}
                      r={stl.tier === 'capital' ? 240 : stl.tier === 'town' ? 165 : 115}
                      fill={stl.tier === 'capital' ? '#4ade80' : '#facc15'}
                      fillOpacity={0.28}
                      stroke="#ffffff"
                      strokeWidth={22}
                    />
                    <text x={stl.x} y={stl.y - 260} textAnchor="middle" fill="#fde68a" fontSize={210} fontWeight="bold">
                      {stl.tier === 'capital' ? '🏰' : stl.tier === 'town' ? '🏘️' : '⛺'} {stl.name}
                    </text>
                  </g>
                );
              })}

              {/* Treasure Marker */}
              {char.activeTreasureMarker && char.activeTreasureMarker.zone === currentZone && (
                <text x={char.activeTreasureMarker.x} y={char.activeTreasureMarker.y} textAnchor="middle" fontSize={280}>
                  ❌
                </text>
              )}

              {/* Vạn Giới Thành (Hub) layout stations & avenues */}
              {currentZone === 'hub' && (
                <g>
                  <rect
                    x={140}
                    y={140}
                    width={tacticalLayout.width - 280}
                    height={tacticalLayout.height - 280}
                    rx={60}
                    fill="#141820"
                    fillOpacity={0.65}
                    stroke="#d4a853"
                    strokeOpacity={0.35}
                    strokeWidth={14}
                  />
                  <line
                    x1={180}
                    y1={tacticalLayout.height / 2}
                    x2={tacticalLayout.width - 180}
                    y2={tacticalLayout.height / 2}
                    stroke="#3a3329"
                    strokeWidth={75}
                    strokeLinecap="round"
                  />
                  <line
                    x1={tacticalLayout.width / 2}
                    y1={180}
                    x2={tacticalLayout.width / 2}
                    y2={tacticalLayout.height - 180}
                    stroke="#3a3329"
                    strokeWidth={75}
                    strokeLinecap="round"
                  />
                  {HUB_STATIONS.filter(st => st.id !== 'home').map((st) => (
                    <g key={`${st.id}-${st.x}-${st.y}`}>
                      <circle
                        cx={st.x}
                        cy={st.y}
                        r={Math.max(48, Math.round(st.radius * 0.85))}
                        fill={st.color}
                        fillOpacity={0.25}
                        stroke={st.color}
                        strokeWidth={10}
                      />
                      <text x={st.x} y={st.y + 18} textAnchor="middle" fontSize={72}>
                        {st.icon}
                      </text>
                      <text
                        x={st.x}
                        y={st.y - Math.max(66, Math.round(st.radius * 0.95))}
                        textAnchor="middle"
                        fill="#efe9de"
                        fontSize={62}
                        fontWeight="bold"
                      >
                        {st.label.replace(/\s*\[[A-Z0-9]+\]\s*$/i, '')}
                      </text>
                    </g>
                  ))}
                </g>
              )}

              {/* Fog overlay if map not bought yet */}
              {!hasCurrentZoneMap && (
                <rect x={0} y={0} width={tacticalLayout.width} height={tacticalLayout.height} fill="rgba(2, 6, 23, 0.72)" />
              )}

              {/* Live Player Marker (always visible even under fog-of-war and in Hub) */}
              {playerPos && (
                <g>
                  <circle
                    cx={playerPos.x}
                    cy={playerPos.y}
                    r={Math.round(220 * svgScale)}
                    fill="#d4a853"
                    fillOpacity={0.22}
                    stroke="#d4a853"
                    strokeWidth={Math.max(8, Math.round(24 * svgScale))}
                  />
                  <circle
                    cx={playerPos.x}
                    cy={playerPos.y}
                    r={Math.round(95 * svgScale)}
                    fill="#ef4444"
                    stroke="#ffffff"
                    strokeWidth={Math.max(8, Math.round(24 * svgScale))}
                  />
                  <text
                    x={playerPos.x}
                    y={playerPos.y - Math.round(250 * svgScale)}
                    textAnchor="middle"
                    fill="#fde68a"
                    fontSize={Math.max(68, Math.round(220 * svgScale))}
                    fontWeight="bold"
                  >
                    📍 Bạn ({playerPos.x}, {playerPos.y})
                  </text>
                </g>
              )}
            </svg>

            {!hasCurrentZoneMap && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center p-6">
                <div className="text-3xl mb-2">🌫️</div>
                <div className="text-sm font-bold text-[#d4a853]">Khu vực này đang bị Sương Mù che phủ!</div>
                <div className="mt-1 text-[11px] text-[#c4bdb2]">
                  Bạn vẫn thấy tọa độ của mình (📍). Tới NPC Thương Hội [M] → Bản Đồ để mua bản đồ vùng này và lộ diện 5 Thành Trì & Đường Mòn.
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#c4bdb2] px-1">
            <span>📍 Vị trí của bạn</span>
            <span>🏰 Đại Thành</span>
            <span>🏘️ Thị Trấn</span>
            <span>⛺ Tiền Đồn</span>
            <span>🌀 Cổng Chuyển Vùng</span>
          </div>
        </div>
      )}

      {/* TAB 2: 7 RANKED DUNGEONS */}
      {tab === 'dungeon' && (
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              ⚔️ 7 Cổng Dungeon (F → SSS)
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
                  className="flex flex-col justify-between rounded-2xl border bg-slate-950 p-3 text-xs"
                  style={{ borderColor: meta.border, background: meta.bg }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <RankBadge rank={d.rank} size="md" />
                      <span className="text-[10px] font-bold text-slate-300">Lv.{d.minLevel}+</span>
                    </div>
                    <div className="mt-2 text-sm font-extrabold text-white">{d.name}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] font-bold">
                      <span className="rounded bg-slate-950/70 px-1.5 py-0.5 text-amber-300">
                        🧰 Rương {d.chestRank}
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
                      <div className="mt-1 text-[10px] text-emerald-300">✓ Đã thắng: {clears} lần</div>
                    )}
                  </div>

                  <button
                    disabled={locked || !portalAccess.allowed}
                    title={!portalAccess.allowed ? portalAccess.reason : undefined}
                    onClick={() => store.enterDungeon(d.rank)}
                    className="mt-3 w-full rounded-[8px] bg-[#161513] border border-[rgba(239,233,222,0.16)] py-1.5 font-semibold text-[#efe9de] hover:border-[#d4a853] disabled:opacity-40 cursor-pointer"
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
          <div className="rounded-2xl border border-purple-500/50 bg-purple-950/30 p-4 text-xs">
            <div className="text-base font-extrabold text-purple-300">🌀 Hư Không Bí Cảnh Vô Tận</div>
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
                      className="flex-1 rounded-[8px] bg-purple-600 py-2 font-semibold text-white hover:bg-purple-500 disabled:opacity-40 cursor-pointer"
                    >
                      Vào Tầng {curFloor} ({feeCur} LT)
                    </button>
                    <button
                      disabled={!portalAccess.allowed}
                      onClick={() => store.travelToZone('rift', nextFloor)}
                      className="flex-1 rounded-[8px] border border-purple-400/50 bg-[#161513] py-2 font-semibold text-purple-200 hover:border-purple-300 disabled:opacity-40 cursor-pointer"
                    >
                      Lên Tầng {nextFloor} ({feeNext} LT)
                    </button>
                  </>
                );
              })()}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-4 text-xs">
            <div className="text-sm font-extrabold text-amber-300">🏛️ Vạn Giới Thành (Khu An Toàn)</div>
            {showFull && (
              <div className="mt-1 text-slate-400">
                Nơi tập trung Cọc Gỗ Thử Kiếm DPS, Ruộng Linh Điền trực tiếp 2D và người chơi online.
              </div>
            )}
            <button
              onClick={() => store.recallToHub()}
              className="mt-3 w-full rounded-[8px] border border-[#d4a853]/50 bg-[#d4a853]/15 py-2 font-semibold text-[#d4a853] hover:bg-[#d4a853]/25 cursor-pointer"
            >
              Về Vạn Giới Thành (30 LT)
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
};
