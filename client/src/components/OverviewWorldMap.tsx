import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Navigation,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getTeleportFee } from '../../../shared/economyConfig';
import { getCitadelForZone } from '../../../shared/citadels';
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

const SVG_W = 1600;
const SVG_H = 940;

const MAP_NODES: Partial<Record<ZoneId, NodeLayout>> = {
  hub: { x: 175, y: 470, short: 'Vạn Giới Thành' },
  open_world: { x: 395, y: 470, short: 'Đại Lục Vạn Giới' },
  forest: { x: 445, y: 255, short: 'Thanh Mộc Lâm' },
  glacier: { x: 675, y: 130, short: 'Băng Tinh Cốc' },
  sword_grave: { x: 695, y: 340, short: 'Cổ Kiếm Mộ' },
  volcano: { x: 725, y: 555, short: 'Hỏa Diệm Sơn' },
  urban_ruins: { x: 425, y: 695, short: 'Phế Tích Đô Thị' },
  desert_waste: { x: 675, y: 790, short: 'Hoang Mạc Phế Thổ' },
  deep_ocean: { x: 985, y: 250, short: 'Long Cung Hải Vực' },
  thunder_plains: { x: 1015, y: 455, short: 'Lôi Đình Bình Nguyên' },
  poison_swamp: { x: 975, y: 755, short: 'Vạn Độc Đầm Lầy' },
  ghost_nether: { x: 1235, y: 810, short: 'U Minh Quỷ Giới' },
  demon_realm: { x: 1345, y: 600, short: 'Huyết Ma Giới' },
  heaven_realm: { x: 1275, y: 150, short: 'Thiên Giới' },
  sky_islands: { x: 1465, y: 290, short: 'Quần Đảo Bay' },
  chaos_abyss: { x: 1430, y: 465, short: 'Hồng Mông Hỗn Độn' },
};

interface RealmLandmass {
  id: RealmId;
  label: string;
  labelX: number;
  labelY: number;
  fill: string;
  stroke: string;
  accent: string;
  path: string;
  innerPath?: string;
}

const REALM_LANDMASSES: RealmLandmass[] = [
  {
    id: 'nhan_gioi',
    label: 'NHÂN GIỚI',
    labelX: 280,
    labelY: 392,
    fill: 'rgba(62,168,117,0.11)',
    stroke: 'rgba(62,168,117,0.34)',
    accent: '#3ea875',
    path: 'M78 446 C96 382 222 368 318 378 C412 370 508 408 502 478 C494 552 386 588 268 574 C156 576 74 534 78 446 Z',
    innerPath: 'M118 456 C140 412 246 402 328 412 C402 414 456 442 452 482 C446 528 362 548 272 540 C174 542 114 508 118 456 Z',
  },
  {
    id: 'tu_tien_gioi',
    label: 'TU TIÊN GIỚI',
    labelX: 550,
    labelY: 82,
    fill: 'rgba(212,168,83,0.09)',
    stroke: 'rgba(212,168,83,0.32)',
    accent: '#d4a853',
    path: 'M348 168 C398 78 588 46 742 66 C836 86 858 206 844 338 C860 442 868 582 786 638 C684 676 574 634 556 528 C524 410 340 378 334 268 C326 226 334 192 348 168 Z',
    innerPath: 'M394 198 C444 126 594 102 722 118 C786 138 796 244 782 348 C796 442 802 544 748 582 C682 612 612 586 594 498 C572 396 392 346 394 198 Z',
  },
  {
    id: 'mat_the_gioi',
    label: 'MẠT THẾ GIỚI',
    labelX: 515,
    labelY: 642,
    fill: 'rgba(181,176,166,0.09)',
    stroke: 'rgba(181,176,166,0.28)',
    accent: '#b5b0a6',
    path: 'M286 648 C346 610 512 614 662 660 C772 688 830 752 802 842 C768 898 612 908 468 866 C348 842 252 764 286 648 Z',
    innerPath: 'M338 674 C394 648 518 652 638 686 C714 708 754 756 736 814 C710 854 590 860 478 828 C382 808 314 748 338 674 Z',
  },
  {
    id: 'hai_vuc',
    label: 'HẢI VỰC',
    labelX: 985,
    labelY: 168,
    fill: 'rgba(56,189,248,0.09)',
    stroke: 'rgba(56,189,248,0.34)',
    accent: '#38bdf8',
    path: 'M858 202 C912 142 1068 136 1124 222 C1168 326 1152 492 1094 538 C1002 572 898 542 874 446 C846 346 822 258 858 202 Z',
    innerPath: 'M896 226 C944 182 1048 178 1088 242 C1118 324 1106 446 1064 484 C998 512 924 490 908 416 C888 334 870 264 896 226 Z',
  },
  {
    id: 'ma_gioi',
    label: 'MA GIỚI',
    labelX: 1175,
    labelY: 618,
    fill: 'rgba(220,76,76,0.1)',
    stroke: 'rgba(220,76,76,0.34)',
    accent: '#dc4c4c',
    path: 'M878 684 C948 616 1124 624 1236 558 C1346 498 1482 544 1488 648 C1480 762 1364 888 1222 900 C1062 910 864 854 848 768 C840 732 856 704 878 684 Z',
    innerPath: 'M926 708 C988 656 1138 660 1232 608 C1318 558 1420 594 1426 666 C1420 748 1332 842 1218 852 C1088 860 924 816 908 756 Z',
  },
  {
    id: 'thien_gioi',
    label: 'THIÊN GIỚI',
    labelX: 1365,
    labelY: 88,
    fill: 'rgba(212,168,83,0.11)',
    stroke: 'rgba(212,168,83,0.4)',
    accent: '#f0cb78',
    path: 'M1162 114 C1222 52 1418 42 1528 118 C1586 184 1592 318 1526 368 C1424 396 1304 374 1232 292 C1154 242 1120 162 1162 114 Z',
    innerPath: 'M1206 134 C1256 90 1408 82 1486 138 C1532 192 1538 286 1486 324 C1408 346 1318 326 1264 264 Z',
  },
  {
    id: 'hon_don_gioi',
    label: 'HỖN ĐỘN',
    labelX: 1425,
    labelY: 404,
    fill: 'rgba(167,139,250,0.12)',
    stroke: 'rgba(167,139,250,0.42)',
    accent: '#a78bfa',
    path: 'M1294 426 C1336 376 1516 370 1562 436 C1588 494 1546 562 1448 564 C1338 568 1268 504 1294 426 Z',
  },
];

function threatDotColor(threat = 1): string {
  if (threat >= 2.0) return '#dc4c4c';
  if (threat >= 1.6) return '#d97736';
  if (threat >= 1.25) return '#d4a853';
  return '#3ea875';
}

export const OverviewWorldMap: React.FC = () => {
  const char = useGameStore((s) => s.character);
  const onlinePlayers = useGameStore((s) => s.onlinePlayers);
  const store = useGameStore();
  const currentZone: ZoneId = char?.currentZone ?? 'open_world';
  const [selectedZone, setSelectedZone] = useState<ZoneId>(currentZone === 'hub' ? 'open_world' : currentZone);
  const [realmFilter, setRealmFilter] = useState<'all' | RealmId>('all');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; originX: number; originY: number; moved: number }>({
    active: false,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: 0,
  });

  // Escape exits fullscreen first without closing ModalShell
  useEffect(() => {
    if (!isFullscreen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onEsc, { capture: true });
    return () => window.removeEventListener('keydown', onEsc, { capture: true });
  }, [isFullscreen]);

  const allZoneIds: ZoneId[] = useMemo(() => ['hub', ...OPEN_WORLD_ZONE_IDS], []);

  const routes = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ from: ZoneId; to: ZoneId; x1: number; y1: number; x2: number; y2: number; cx: number; cy: number }> = [];
    const addEdge = (a: ZoneId, b: ZoneId) => {
      const na = MAP_NODES[a];
      const nb = MAP_NODES[b];
      if (!na || !nb) return;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (seen.has(key)) return;
      seen.add(key);
      const mx = (na.x + nb.x) / 2;
      const my = (na.y + nb.y) / 2;
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const dist = Math.hypot(dx, dy) || 1;
      const offset = Math.min(28, dist * 0.08);
      const cx = mx - (dy / dist) * offset;
      const cy = my + (dx / dist) * offset;
      out.push({ from: a, to: b, x1: na.x, y1: na.y, x2: nb.x, y2: nb.y, cx, cy });
    };
    addEdge('hub', 'open_world');
    for (const zid of OPEN_WORLD_ZONE_IDS) {
      for (const nb of ZONES[zid]?.neighbors ?? []) {
        addEdge(zid, nb);
      }
    }
    return out;
  }, []);

  const clampZoom = (val: number) => Math.max(0.45, Math.min(3.0, Number(val.toFixed(2))));

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleCenterOnPlayer = useCallback(() => {
    const pos = MAP_NODES[currentZone];
    const vp = viewportRef.current;
    if (!pos || !vp) {
      handleResetView();
      return;
    }
    const nextZoom = 1.25;
    const rect = vp.getBoundingClientRect();
    const normX = pos.x / SVG_W - 0.5;
    const normY = pos.y / SVG_H - 0.5;
    setZoom(nextZoom);
    setPan({
      x: Math.round(-normX * rect.width * nextZoom),
      y: Math.round(-normY * rect.height * nextZoom),
    });
    setSelectedZone(currentZone);
  }, [currentZone, handleResetView]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.14 : -0.14;
      setZoom((z) => clampZoom(z + delta));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
      moved: 0,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    dragRef.current.moved = Math.max(dragRef.current.moved, Math.hypot(dx, dy));
    setPan({ x: dragRef.current.originX + dx, y: dragRef.current.originY + dy });
  };

  const endDrag = () => {
    dragRef.current.active = false;
    setIsDragging(false);
  };

  if (!char) return null;

  const isAdminBypass = Boolean(store.adminBypassGates && store.authUser?.role === 'admin');
  const selMeta = ZONES[selectedZone];
  const selCitadel = getCitadelForZone(selectedZone);
  const selRealm = REALMS[getRealmForZone(selectedZone)];
  const selOnlineCount = onlinePlayers.filter((p) => p.zone === selectedZone).length;
  const selAccess = checkZoneAccess(char, selectedZone, isAdminBypass);
  const levelOk = isAdminBypass || char.level >= (selMeta?.minLevel ?? 1);
  const isHere = currentZone === selectedZone;
  const hasMap = !selMeta?.isOpenWorld || Boolean(char.unlockedMaps?.includes(selectedZone));
  const tpFee = selectedZone === 'hub' ? 30 : getTeleportFee(selectedZone, 1, selMeta?.baseThreat ?? 1);

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col gap-2 bg-[#0c0d10] p-3'
          : 'flex flex-col gap-2'
      }
    >
      {/* Top Toolbar: Realm Filters + Zoom / Pan / Fullscreen Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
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
                realmFilter === rid
                  ? 'bg-[#26262b] text-[#d4a853] border border-[#d4a853]/45'
                  : 'bg-[#1e1e22] text-[#b5b0a6] hover:text-[#f4f2ee]'
              }`}
            >
              {REALMS[rid].name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#141417] p-0.5">
            <button
              onClick={() => setZoom((z) => clampZoom(z - 0.2))}
              title="Thu nhỏ"
              className="rounded-[6px] p-1.5 text-[#f4f2ee] hover:bg-[#222228] cursor-pointer"
            >
              <ZoomOut className="h-4 w-4 stroke-[2]" />
            </button>
            <span className="px-2 font-mono-num text-[11px] text-[#f4f2ee] min-w-[44px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => clampZoom(z + 0.2))}
              title="Phóng to"
              className="rounded-[6px] p-1.5 text-[#f4f2ee] hover:bg-[#222228] cursor-pointer"
            >
              <ZoomIn className="h-4 w-4 stroke-[2]" />
            </button>
          </div>

          <button
            onClick={handleCenterOnPlayer}
            title="Đưa về vị trí đang đứng"
            className="inline-flex items-center gap-1 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] px-2.5 py-1.5 text-xs font-medium text-[#d4a853] hover:border-[#d4a853]/60 cursor-pointer"
          >
            <Crosshair className="h-3.5 w-3.5 stroke-[1.6]" />
            <span className="hidden sm:inline">Vị trí</span>
          </button>

          <button
            onClick={handleResetView}
            title="Khớp toàn bản đồ"
            className="inline-flex items-center gap-1 rounded-[8px] border border-[rgba(244,242,238,0.12)] bg-[#1e1e22] px-2.5 py-1.5 text-xs font-medium text-[#b5b0a6] hover:text-[#f4f2ee] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 stroke-[1.6]" />
            <span className="hidden sm:inline">Khớp</span>
          </button>

          <button
            onClick={() => setIsFullscreen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              isFullscreen
                ? 'border-[#d4a853]/60 bg-[#201d17] text-[#d4a853]'
                : 'border-[rgba(244,242,238,0.16)] bg-[#1e1e22] text-[#f4f2ee] hover:border-[#d4a853]/60'
            }`}
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5 stroke-[1.6]" /> : <Maximize2 className="h-3.5 w-3.5 stroke-[1.6]" />}
            <span>{isFullscreen ? 'Thu gọn' : 'Toàn màn hình'}</span>
          </button>
        </div>
      </div>

      {/* Giant Pannable / Zoomable Cartographic Map Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        className={`relative overflow-hidden rounded-[12px] border border-[rgba(212,168,83,0.22)] bg-[#0c0f14] select-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        } ${
          isFullscreen ? 'flex-1 min-h-0' : 'h-[calc(100dvh-365px)] min-h-[320px] max-h-[500px]'
        }`}
        style={{ touchAction: 'none' }}
      >
        <div
          className="h-full w-full flex items-center justify-center origin-center"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            transition: isDragging ? 'none' : 'transform 140ms ease-out',
          }}
        >
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="w-full h-full max-w-none block"
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="Bản đồ tổng thể Vạn Giới"
          >
            <defs>
              <radialGradient id="atlasOcean" cx="50%" cy="48%" r="65%">
                <stop offset="0%" stopColor="#171f28" />
                <stop offset="60%" stopColor="#10151c" />
                <stop offset="100%" stopColor="#090c11" />
              </radialGradient>
              <pattern id="atlasGrid" width="80" height="80" patternUnits="userSpaceOnUse">
                <path d="M80 0H0V80" fill="none" stroke="rgba(212,168,83,0.045)" strokeWidth="1" />
              </pattern>
              <filter id="routeGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Ocean backdrop + cartographic grid */}
            <rect width={SVG_W} height={SVG_H} fill="url(#atlasOcean)" />
            <rect width={SVG_W} height={SVG_H} fill="url(#atlasGrid)" />
            <rect x="16" y="16" width={SVG_W - 32} height={SVG_H - 32} rx="18" fill="none" stroke="rgba(212,168,83,0.16)" strokeWidth="1.5" />

            {/* Subtle sea wave accents */}
            <g stroke="rgba(56,189,248,0.14)" strokeWidth="1.5" fill="none" strokeLinecap="round">
              <path d="M90 190 Q125 180 160 190 Q195 200 230 190" />
              <path d="M120 790 Q160 778 200 790 Q240 802 280 790" />
              <path d="M895 72 Q935 60 975 72 Q1015 84 1055 72" />
              <path d="M1110 382 Q1145 370 1180 382" />
            </g>

            {/* Sculpted Realm Continents & Landmass Contours */}
            {REALM_LANDMASSES.map((reg) => {
              const dimmed = realmFilter !== 'all' && realmFilter !== reg.id;
              return (
                <g key={reg.id} opacity={dimmed ? 0.2 : 1}>
                  <path d={reg.path} fill={reg.fill} stroke={reg.stroke} strokeWidth="2.2" />
                  {reg.innerPath && (
                    <path d={reg.innerPath} fill="none" stroke={reg.stroke} strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="6 6" />
                  )}
                  <text
                    x={reg.labelX}
                    y={reg.labelY}
                    textAnchor="middle"
                    fill={reg.accent}
                    fillOpacity="0.88"
                    fontSize="15"
                    fontWeight="700"
                    letterSpacing="2.4"
                  >
                    {reg.label}
                  </text>
                </g>
              );
            })}

            {/* Stylized Cartographic Terrain Details (mountains, pine trees, caldera, ice spires, rifts) */}
            <g opacity="0.5">
              {/* Forest canopy dots */}
              <g fill="#3ea875" fillOpacity="0.28">
                <circle cx="385" cy="212" r="7" />
                <circle cx="404" cy="202" r="9" />
                <circle cx="486" cy="200" r="8" />
                <circle cx="510" cy="218" r="7" />
              </g>
              {/* Mountain chevrons around Glacier & Sword Grave */}
              <g stroke="#d4a853" strokeOpacity="0.34" strokeWidth="1.6" fill="none" strokeLinejoin="round">
                <path d="M564 134 L582 104 L600 134 M588 134 L604 112 L620 134" />
                <path d="M582 326 L598 300 L614 326" />
                <path d="M768 188 L786 158 L804 188" />
              </g>
              {/* Volcano magma glow */}
              <circle cx="725" cy="542" r="38" fill="#f97316" fillOpacity="0.14" />
              {/* Demon / Abyss cracks */}
              <g stroke="#dc4c4c" strokeOpacity="0.36" strokeWidth="1.8" fill="none" strokeLinecap="round">
                <path d="M1262 678 L1284 702 L1270 726 L1292 752" />
                <path d="M1402 666 L1420 694 L1404 716" />
              </g>
              <g stroke="#a78bfa" strokeOpacity="0.4" strokeWidth="1.8" fill="none" strokeLinecap="round">
                <path d="M1344 432 L1364 452 L1352 478" />
                <path d="M1496 426 L1514 450 L1502 472" />
              </g>
            </g>

            {/* Decorative Compass Rose (bottom-left) */}
            <g transform="translate(116, 824)" opacity="0.72">
              <circle r="48" fill="rgba(12,15,20,0.7)" stroke="rgba(212,168,83,0.42)" strokeWidth="1.4" />
              <circle r="38" fill="none" stroke="rgba(212,168,83,0.2)" strokeWidth="1" strokeDasharray="3 4" />
              <path d="M0 -42 L8 -8 L42 0 L8 8 L0 42 L-8 8 L-42 0 L-8 -8 Z" fill="rgba(212,168,83,0.18)" stroke="#d4a853" strokeWidth="1.2" />
              <path d="M0 -42 L8 -8 L0 0 Z" fill="#d4a853" />
              <text x="0" y="-56" textAnchor="middle" fill="#d4a853" fontSize="13" fontWeight="700">B</text>
              <text x="0" y="66" textAnchor="middle" fill="#7c776e" fontSize="11" fontWeight="600">N</text>
              <text x="60" y="4" textAnchor="middle" fill="#7c776e" fontSize="11" fontWeight="600">Đ</text>
              <text x="-60" y="4" textAnchor="middle" fill="#7c776e" fontSize="11" fontWeight="600">T</text>
            </g>

            {/* Curved Neighbor Routes */}
            {routes.map((rt) => {
              const active =
                rt.from === selectedZone || rt.to === selectedZone || rt.from === currentZone || rt.to === currentZone;
              return (
                <path
                  key={`${rt.from}_${rt.to}`}
                  d={`M${rt.x1} ${rt.y1} Q${rt.cx} ${rt.cy} ${rt.x2} ${rt.y2}`}
                  fill="none"
                  stroke={active ? 'rgba(212,168,83,0.82)' : 'rgba(244,242,238,0.16)'}
                  strokeWidth={active ? 3 : 1.7}
                  strokeDasharray={active ? undefined : '5 6'}
                  filter={active ? 'url(#routeGlow)' : undefined}
                />
              );
            })}

            {/* Large Interactive Zone Nodes */}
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
              const threatTxt = z.baseThreat ? `x${z.baseThreat.toFixed(1)}` : 'An toàn';

              return (
                <g
                  key={zid}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  opacity={dimmed ? 0.25 : 1}
                  onClick={(e) => {
                    if (dragRef.current.moved > 6) return;
                    e.stopPropagation();
                    setSelectedZone(zid);
                  }}
                  className="cursor-pointer"
                >
                  {here && (
                    <circle r="30" fill="rgba(212,168,83,0.12)" stroke="#d4a853" strokeWidth="2" opacity="0.85" />
                  )}
                  {selected && !here && (
                    <circle r="27" fill="rgba(244,242,238,0.06)" stroke="#f4f2ee" strokeWidth="1.4" strokeDasharray="4 3" />
                  )}

                  <circle
                    r={selected ? 19 : here ? 18 : 15}
                    fill="#141519"
                    stroke={selected ? '#d4a853' : access.allowed ? dotColor : '#7c776e'}
                    strokeWidth={selected ? 3.5 : 2.5}
                    strokeDasharray={access.allowed ? undefined : '4 3'}
                  />
                  <circle r={selected ? 7.5 : 6} fill={here ? '#d4a853' : dotColor} />

                  {/* Lock indicator chip if gated */}
                  {!access.allowed && (
                    <g transform="translate(14, -14)">
                      <circle r="8.5" fill="#1b1214" stroke="#dc4c4c" strokeWidth="1.4" />
                      <path d="M-3 0 V-2.2 A3 3 0 0 1 3 -2.2 V0 M-4 0 H4 V4.5 H-4 Z" fill="none" stroke="#f87171" strokeWidth="1.2" />
                    </g>
                  )}

                  {/* Full Vietnamese Zone Nameplate Card */}
                  <rect
                    x={-84}
                    y={24}
                    width={168}
                    height={42}
                    rx={8}
                    fill={selected ? '#231f16' : 'rgba(18,19,23,0.92)'}
                    stroke={selected ? '#d4a853' : here ? 'rgba(212,168,83,0.6)' : 'rgba(244,242,238,0.15)'}
                    strokeWidth={selected ? 1.8 : 1.1}
                  />
                  <text
                    y={41}
                    textAnchor="middle"
                    fill={selected || here ? '#f4f2ee' : '#e0dbd2'}
                    fontSize="13.5"
                    fontWeight={selected || here ? '700' : '600'}
                  >
                    {pos.short}
                  </text>
                  <text
                    y={58}
                    textAnchor="middle"
                    fill={selected ? '#d4a853' : '#9c968c'}
                    fontSize="11.5"
                    fontWeight="500"
                  >
                    Lv.{z.minLevel}+ · {threatTxt}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Subtle interaction hint overlay */}
        <div className="pointer-events-none absolute left-3 top-3 rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#0f1014]/80 px-2.5 py-1 text-[11px] text-[#9c968c]">
          Kéo để di chuyển · Lăn chuột để zoom
        </div>
      </div>

      {/* Compact Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#7c776e] shrink-0">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#d4a853]" /> Đang đứng</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#3ea875]" /> Dễ (F–D)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#d4a853]" /> Vừa (C–B)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#d97736]" /> Khó (B–A)</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#dc4c4c]" /> Cấm địa (S–SSS)</span>
        <span className="inline-flex items-center gap-1.5"><Lock className="h-3 w-3 stroke-[1.5]" /> Cần điều kiện</span>
      </div>

      {/* Selected Zone & Citadel Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[rgba(244,242,238,0.1)] bg-[#121214] px-3.5 py-2 text-xs shrink-0">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-medium text-[#f4f2ee]">
            <MapPin className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
            <span>{selMeta.name}</span>
            <span className="rounded bg-[#201d17] border border-[#d4a853]/35 px-1.5 py-0.5 text-[10px] text-[#d4a853]">
              {selCitadel.shortName}
            </span>
            <span className="text-[#7c776e]">· {selRealm.name} · Lv.{selMeta.minLevel}+</span>
            {selMeta.baseThreat && (
              <span className="font-mono-num text-[#d4a853]">· x{selMeta.baseThreat.toFixed(2)}</span>
            )}
            {selOnlineCount > 0 && (
              <span className="font-mono-num text-[10px] text-[#3ea875]">· {selOnlineCount} online</span>
            )}
          </div>
          <div className="text-[10px] text-[#9c968c] truncate">
            Quái riêng: {selCitadel.exclusiveMonsters.map((m) => m.name).join(' · ')} · Boss: <span className="text-[#fca5a5]">{selCitadel.citadelBoss.name}</span>
          </div>
          {!selAccess.allowed && (
            <div className="text-[11px] text-[#dc4c4c]">{selAccess.reason}</div>
          )}
          {!levelOk && (
            <div className="text-[11px] text-[#f0cb78]">Cần đạt tối thiểu Lv.{selMeta.minLevel} để di chuyển (hiện tại Lv.{char.level}).</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isHere && (
            <button
              onClick={() => store.setActiveModal('city')}
              className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#d4a853]/50 bg-[#201d17] px-3 py-2 text-xs font-medium text-[#d4a853] cursor-pointer hover:bg-[#2a251c]"
            >
              <span>Vào Thành trì</span>
            </button>
          )}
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
            disabled={isHere || !selAccess.allowed || !levelOk}
            onClick={() => (selectedZone === 'hub' ? store.recallToHub() : store.travelToZone(selectedZone))}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#f4f2ee] px-4 py-2 text-xs font-medium text-[#0f0f11] disabled:opacity-45 cursor-pointer hover:bg-[#e5e2dc]"
          >
            <Navigation className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>{isHere ? 'Đang ở đây' : !levelOk ? `Cần Lv.${selMeta.minLevel}` : `Đến vùng (${tpFee} LT)`}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
