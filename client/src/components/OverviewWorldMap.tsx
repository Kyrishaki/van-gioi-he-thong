import React, { useMemo, useState } from 'react';
import { Compass, Lock, MapPin, Navigation } from 'lucide-react';
import { getTeleportFee } from '../../../shared/economyConfig';
import { checkZoneAccess } from '../../../shared/races';
import { getMapItemIdForZone, getRealmForZone, REALM_ORDER, REALMS } from '../../../shared/realms';
import type { RealmId, ZoneId } from '../../../shared/types';
import { OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import { useGameStore } from '../store/useGameStore';

interface NodeLayout {
  x: number;
  y: number;
  short: string;
}

const MAP_NODES: Partial<Record<ZoneId, NodeLayout>> = {
  hub: { x: 145, y: 230, short: 'Vạn Giới Thành' },
  open_world: { x: 280, y: 230, short: 'Đại Lục' },
  forest: { x: 295, y: 125, short: 'Thanh Mộc' },
  glacier: { x: 430, y: 78, short: 'Băng Tinh' },
  sword_grave: { x: 430, y: 168, short: 'Cổ Kiếm' },
  volcano: { x: 455, y: 270, short: 'Hỏa Diệm' },
  urban_ruins: { x: 295, y: 342, short: 'Đô Thị' },
  desert_waste: { x: 430, y: 378, short: 'Hoang Mạc' },
  deep_ocean: { x: 585, y: 142, short: 'Long Cung' },
  thunder_plains: { x: 590, y: 250, short: 'Lôi Đình' },
  poison_swamp: { x: 595, y: 382, short: 'Vạn Độc' },
  ghost_nether: { x: 735, y: 396, short: 'U Minh' },
  demon_realm: { x: 775, y: 300, short: 'Huyết Ma' },
  heaven_realm: { x: 735, y: 82, short: 'Thiên Giới' },
  sky_islands: { x: 838, y: 152, short: 'Đảo Bay' },
  chaos_abyss: { x: 825, y: 232, short: 'Hồng Mông' },
};

const REALM_REGIONS: Array<{ id: RealmId; label: string; x: number; y: number; w: number; h: number; fill: string }> = [
  { id: 'nhan_gioi', label: 'Nhân Giới', x: 82, y: 184, w: 252, h: 96, fill: 'rgba(62,168,117,0.06)' },
  { id: 'tu_tien_gioi', label: 'Tu Tiên Giới', x: 242, y: 40, w: 266, h: 262, fill: 'rgba(212,168,83,0.06)' },
  { id: 'mat_the_gioi', label: 'Mạt Thế', x: 238, y: 308, w: 252, h: 112, fill: 'rgba(181,176,166,0.06)' },
  { id: 'hai_vuc', label: 'Hải Vực', x: 526, y: 100, w: 120, h: 92, fill: 'rgba(91,155,213,0.07)' },
  { id: 'ma_gioi', label: 'Ma Giới', x: 536, y: 266, w: 304, h: 162, fill: 'rgba(220,76,76,0.06)' },
  { id: 'thien_gioi', label: 'Thiên Giới', x: 670, y: 44, w: 222, h: 142, fill: 'rgba(212,168,83,0.07)' },
  { id: 'hon_don_gioi', label: 'Hỗn Độn', x: 758, y: 194, w: 132, h: 74, fill: 'rgba(167,139,250,0.08)' },
];

function threatDotColor(threat = 1): string {
  if (threat >= 2.0) return '#dc4c4c';
  if (threat >= 1.6) return '#d97736';
  if (threat >= 1.25) return '#d4a853';
  return '#3ea875';
}

export const OverviewWorldMap: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const store = useGameStore();
  const currentZone: ZoneId = char?.currentZone ?? 'open_world';
  const [selectedZone, setSelectedZone] = useState<ZoneId>(currentZone === 'hub' ? 'open_world' : currentZone);
  const [realmFilter, setRealmFilter] = useState<'all' | RealmId>('all');

  const allZoneIds: ZoneId[] = useMemo(() => ['hub', ...OPEN_WORLD_ZONE_IDS], []);

  const routes = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ from: ZoneId; to: ZoneId; x1: number; y1: number; x2: number; y2: number }> = [];
    const addEdge = (a: ZoneId, b: ZoneId) => {
      const na = MAP_NODES[a];
      const nb = MAP_NODES[b];
      if (!na || !nb) return;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ from: a, to: b, x1: na.x, y1: na.y, x2: nb.x, y2: nb.y });
    };
    addEdge('hub', 'open_world');
    for (const zid of OPEN_WORLD_ZONE_IDS) {
      for (const nb of ZONES[zid]?.neighbors ?? []) {
        addEdge(zid, nb);
      }
    }
    return out;
  }, []);

  if (!char) return null;

  const isAdminBypass = Boolean(store.adminBypassGates && store.authUser?.role === 'admin');
  const selMeta = ZONES[selectedZone];
  const selRealm = REALMS[getRealmForZone(selectedZone)];
  const selAccess = checkZoneAccess(char, selectedZone, isAdminBypass);
  const isHere = currentZone === selectedZone;
  const hasMap = !selMeta?.isOpenWorld || Boolean(char.unlockedMaps?.includes(selectedZone));
  const tpFee = selectedZone === 'hub' ? 30 : getTeleportFee(selectedZone, 1, selMeta?.baseThreat ?? 1);

  return (
    <div className="space-y-3">
      {/* Realm Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => setRealmFilter('all')}
          className={`rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
            realmFilter === 'all' ? 'bg-[#f4f2ee] text-[#0f0f11]' : 'bg-[#1e1e22] text-[#b5b0a6] hover:text-[#f4f2ee]'
          }`}
        >
          Tất cả (16)
        </button>
        {REALM_ORDER.map((rid) => (
          <button
            key={rid}
            onClick={() => setRealmFilter(rid)}
            className={`rounded-[6px] px-2.5 py-1 text-xs font-medium cursor-pointer ${
              realmFilter === rid ? 'bg-[#26262b] text-[#d4a853] border border-[#d4a853]/45' : 'bg-[#1e1e22] text-[#b5b0a6] hover:text-[#f4f2ee]'
            }`}
          >
            {REALMS[rid].name}
          </button>
        ))}
      </div>

      {/* SVG Map Canvas */}
      <div className="overflow-x-auto rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#101114] p-2">
        <svg viewBox="0 0 920 460" className="w-full min-w-[680px] h-auto block select-none">
          {/* Subtle coordinate grid */}
          <defs>
            <pattern id="ovGrid" width="46" height="46" patternUnits="userSpaceOnUse">
              <path d="M46 0H0V46" fill="none" stroke="rgba(244,242,238,0.035)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="920" height="460" rx="8" fill="url(#ovGrid)" />

          {/* Realm Territories */}
          {REALM_REGIONS.map((reg) => {
            const dimmed = realmFilter !== 'all' && realmFilter !== reg.id;
            return (
              <g key={reg.id} opacity={dimmed ? 0.25 : 1}>
                <rect
                  x={reg.x}
                  y={reg.y}
                  width={reg.w}
                  height={reg.h}
                  rx="16"
                  fill={reg.fill}
                  stroke="rgba(244,242,238,0.08)"
                  strokeWidth="1"
                />
                <text x={reg.x + 12} y={reg.y + 18} fill="#7c776e" fontSize="11" fontWeight="500">
                  {reg.label}
                </text>
              </g>
            );
          })}

          {/* Routes */}
          {routes.map((rt) => {
            const active =
              rt.from === selectedZone || rt.to === selectedZone || rt.from === currentZone || rt.to === currentZone;
            return (
              <line
                key={`${rt.from}_${rt.to}`}
                x1={rt.x1}
                y1={rt.y1}
                x2={rt.x2}
                y2={rt.y2}
                stroke={active ? 'rgba(212,168,83,0.65)' : 'rgba(244,242,238,0.14)'}
                strokeWidth={active ? 2 : 1.2}
                strokeDasharray={active ? undefined : '3 4'}
              />
            );
          })}

          {/* Zone Nodes */}
          {allZoneIds.map((zid) => {
            const pos = MAP_NODES[zid];
            if (!pos) return null;
            const z = ZONES[zid];
            const zRealm = getRealmForZone(zid);
            const dimmed = realmFilter !== 'all' && realmFilter !== zRealm;
            const selected = zid === selectedZone;
            const here = zid === currentZone;
            const access = checkZoneAccess(char, zid, isAdminBypass);
            const dotColor = zid === 'hub' ? '#f4f2ee' : threatDotColor(z.baseThreat);

            return (
              <g
                key={zid}
                transform={`translate(${pos.x}, ${pos.y})`}
                opacity={dimmed ? 0.28 : 1}
                onClick={() => setSelectedZone(zid)}
                className="cursor-pointer"
              >
                {here && (
                  <circle r="17" fill="none" stroke="#d4a853" strokeWidth="1.5" opacity="0.7" />
                )}
                <circle
                  r={selected ? 11 : here ? 10 : 8}
                  fill="#161619"
                  stroke={selected ? '#d4a853' : access.allowed ? dotColor : '#7c776e'}
                  strokeWidth={selected ? 2.4 : 1.8}
                  strokeDasharray={access.allowed ? undefined : '2.5 2'}
                />
                <circle r={selected ? 4.5 : 3.5} fill={here ? '#d4a853' : dotColor} />

                <rect
                  x={-48}
                  y={14}
                  width={96}
                  height={19}
                  rx={5}
                  fill={selected ? '#201d17' : '#141417'}
                  stroke={selected ? 'rgba(212,168,83,0.6)' : 'rgba(244,242,238,0.1)'}
                  strokeWidth="0.9"
                />
                <text
                  y={27}
                  textAnchor="middle"
                  fill={selected ? '#f4f2ee' : '#b5b0a6'}
                  fontSize="10.5"
                  fontWeight={selected || here ? '600' : '500'}
                >
                  {pos.short}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#7c776e]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#d4a853]" /> Đang đứng</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#3ea875]" /> Dễ (F–D)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#d4a853]" /> Vừa (C–B)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#d97736]" /> Khó (B–A)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#dc4c4c]" /> Cấm địa (S–SSS)</span>
        <span className="inline-flex items-center gap-1.5"><Lock className="h-3 w-3 stroke-[1.5]" /> Cần điều kiện</span>
      </div>

      {/* Selected Zone Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[rgba(244,242,238,0.1)] bg-[#121214] px-4 py-3 text-xs">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-medium text-[#f4f2ee]">
            <MapPin className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
            <span>{selMeta.name}</span>
            <span className="text-[#7c776e]">· {selRealm.name} · Lv.{selMeta.minLevel}+</span>
            {selMeta.baseThreat && (
              <span className="font-mono-num text-[#d4a853]">· x{selMeta.baseThreat.toFixed(2)}</span>
            )}
          </div>
          {!selAccess.allowed && (
            <div className="text-[11px] text-[#dc4c4c]">{selAccess.reason}</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!hasMap && (
            <button
              onClick={() => store.buyWorldMap(getMapItemIdForZone(selectedZone))}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(244,242,238,0.14)] bg-[#1e1e22] px-3 py-2 text-xs font-medium text-[#f4f2ee] cursor-pointer hover:border-[#d4a853]/50"
            >
              <Compass className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Mua bản đồ</span>
            </button>
          )}
          <button
            disabled={isHere || !selAccess.allowed}
            onClick={() => (selectedZone === 'hub' ? store.recallToHub() : store.travelToZone(selectedZone))}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#f4f2ee] px-4 py-2 text-xs font-medium text-[#0f0f11] disabled:opacity-45 cursor-pointer hover:bg-[#e5e2dc]"
          >
            <Navigation className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>{isHere ? 'Đang ở đây' : `Đến vùng (${tpFee} LT)`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
