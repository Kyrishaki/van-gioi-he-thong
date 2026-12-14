import { memo, useMemo, useRef, useState } from 'react';
import {
  Compass,
  LocateFixed,
  MapPin,
  Navigation,
  Pin,
  PinOff,
  ShieldAlert,
} from 'lucide-react';
import { OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import { getRealmForZone, REALM_ORDER, REALMS } from '../../../shared/realms';
import type { RealmId, ZoneId } from '../../../shared/types';

const SITES: Partial<Record<ZoneId, [number, number, string]>> = {
  open_world: [244, 289, 'Vạn Giới'],
  forest: [179, 199, 'Thanh Mộc'],
  urban_ruins: [394, 321, 'Mạt Thế'],
  desert_waste: [294, 414, 'Hoang Mạc'],
  poison_swamp: [144, 382, 'Vạn Độc'],
  volcano: [432, 464, 'Hỏa Diệm'],
  glacier: [386, 105, 'Băng Tinh'],
  deep_ocean: [563, 229, 'Long Cung'],
  thunder_plains: [709, 352, 'Lôi Đình'],
  sword_grave: [344, 202, 'Cổ Kiếm'],
  ghost_nether: [660, 507, 'U Minh'],
  demon_realm: [827, 450, 'Huyết Ma'],
  heaven_realm: [751, 101, 'Thiên Giới'],
  sky_islands: [870, 182, 'Đảo Bay'],
  chaos_abyss: [837, 276, 'Hồng Mông'],
};

const LANDS = [
  'M52 174L97 139 127 148 167 97 232 113 270 76 313 91 384 45 480 54 481 97 441 126 447 167 392 182 408 233 349 255 382 280 456 273 485 319 440 352 376 360 393 402 448 413 487 474 458 496 413 489 357 446 309 465 235 430 224 363 180 338 186 305 128 272 113 225 64 211Z',
  'M56 381L99 356 126 318 152 352 156 391 196 428 195 461 257 495 307 508 249 535 139 512 97 465 47 447Z',
  'M584 475L610 430 652 408 687 380 646 345 686 295 721 305 742 240 801 205 833 237 920 235 950 288 925 356 886 372 858 460 785 492 761 469 731 524 639 546Z',
  'M659 83L722 50 822 72 848 100 792 126 754 169 707 128 673 119Z',
  'M815 161L862 139 923 157 952 193 888 203 839 196Z',
  'M536 206L571 179 604 223 573 256 524 243Z',
];

const COMPASS_INTERCARDINALS: Array<[number, string]> = [
  [45, 'ĐB'],
  [135, 'ĐN'],
  [225, 'TN'],
  [315, 'TB'],
];

const COMPASS_CARDINALS: Array<[number, string]> = [
  [0, 'B'],
  [90, 'Đ'],
  [180, 'N'],
  [270, 'T'],
];

function threatTierInfo(baseThreat = 1): { label: string; color: string; tier: string } {
  if (baseThreat >= 2.0) return { label: 'Cấm địa', color: '#e5484d', tier: 'S–SSS' };
  if (baseThreat >= 1.65) return { label: 'Hung hiểm', color: '#f59e0b', tier: 'B–A' };
  if (baseThreat >= 1.3) return { label: 'Nguy hiểm', color: '#d4a853', tier: 'C–B' };
  return { label: 'Ngoại vi', color: '#4cc38a', tier: 'F–D' };
}

const AtlasArt = memo(function AtlasArt() {
  const degreeTicks = Array.from({ length: 24 }, (_, idx) => idx * 15);

  return (
    <>
      <defs>
        <radialGradient id="atlasSea" cx="50%" cy="48%" r="65%">
          <stop offset="0%" stopColor="#1b4353" />
          <stop offset="62%" stopColor="#102934" />
          <stop offset="100%" stopColor="#0a1820" />
        </radialGradient>
        <linearGradient id="atlasVellumLand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dfd3b6" />
          <stop offset="30%" stopColor="#b0b484" />
          <stop offset="62%" stopColor="#7a8c5c" />
          <stop offset="84%" stopColor="#c59e5f" />
          <stop offset="100%" stopColor="#8a5438" />
        </linearGradient>
        <pattern id="atlasChartGrid" width="44" height="44" patternUnits="userSpaceOnUse">
          <path d="M44 0H0V44" stroke="#d4a853" strokeOpacity="0.11" fill="none" />
        </pattern>
        <filter id="atlasCoastline" x="-12%" y="-12%" width="124%" height="124%">
          <feTurbulence type="fractalNoise" baseFrequency=".072" numOctaves="4" seed="42" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="24" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <pattern id="atlasTerrainInk" width="76" height="64" patternUnits="userSpaceOnUse">
          <path d="M3 38L12 22L17 29L22 17L34 38M16 35L22 17L25 32" stroke="#3d2f22" fill="#6b5a42" strokeWidth="1.2" />
          <path d="M47 55l5 -13 5 13zm10 -6 6 -16 6 16z" fill="#274030" />
        </pattern>
      </defs>

      {/* Deep sea background */}
      <rect width="1000" height="580" fill="url(#atlasSea)" />

      {/* Astronomical Armillary Rings */}
      <g fill="none" stroke="#d4a853" strokeOpacity="0.16">
        <circle cx="500" cy="290" r="245" strokeWidth="1" strokeDasharray="3 5" />
        <circle cx="500" cy="290" r="205" strokeWidth="1" />
        <circle cx="500" cy="290" r="145" strokeWidth="0.8" strokeDasharray="8 6" />
        {degreeTicks.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = 500 + Math.cos(rad) * 239;
          const y1 = 290 + Math.sin(rad) * 239;
          const x2 = 500 + Math.cos(rad) * 249;
          const y2 = 290 + Math.sin(rad) * 249;
          return <line key={deg} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={deg % 45 === 0 ? 1.6 : 0.9} />;
        })}
      </g>

      {/* Subtle sea lanes */}
      <g stroke="#79aec0" strokeOpacity="0.22" strokeWidth="1.4" strokeDasharray="5 6" fill="none">
        <path d="M244 289 Q 410 210 563 229" />
        <path d="M563 229 Q 635 360 660 507" />
        <path d="M386 105 Q 560 72 751 101" />
      </g>

      {/* Landmasses */}
      <g filter="url(#atlasCoastline)">
        {LANDS.map((d, i) => (
          <g key={d}>
            <path d={d} fill="none" stroke="#5da8a2" strokeOpacity="0.28" strokeWidth="18" />
            <path d={d} stroke="#231c15" strokeWidth="8" fill="url(#atlasVellumLand)" />
            <path d={d} stroke="#e3c68c" strokeWidth="2.4" fill="url(#atlasTerrainInk)" fillOpacity={i === 2 ? 0.55 : 0.32} />
          </g>
        ))}
        <path d="M325 111Q263 154 302 197T308 282L346 322M737 321Q819 312 789 410L798 487" fill="none" stroke="#397282" strokeWidth="5.5" />
      </g>

      {/* Climate Landmarks */}
      <g opacity="0.78">
        <path d="M362 92 L378 66 L392 92 M386 92 L404 62 L420 92" stroke="#e2f2ff" strokeWidth="2.2" fill="#cfe8ff" fillOpacity="0.45" />
        <circle cx="432" cy="464" r="20" fill="#d95f2b" fillOpacity="0.24" stroke="#e8834a" strokeWidth="1.2" strokeDasharray="3 3" />
        <path d="M266 426 Q284 416 302 426 M278 438 Q298 428 318 438" stroke="#e5c78e" strokeWidth="1.8" fill="none" />
        <ellipse cx="870" cy="182" rx="42" ry="17" fill="none" stroke="#d4a853" strokeOpacity="0.48" strokeDasharray="4 4" />
      </g>

      {/* Cartographic Grid */}
      <rect width="1000" height="580" fill="url(#atlasChartGrid)" />

      {/* 8-Direction Brass Compass Rose */}
      <g transform="translate(556 382)" fill="none">
        <circle r="54" stroke="#d4a853" strokeOpacity="0.35" strokeWidth="1" />
        <circle r="44" stroke="#d4a853" strokeOpacity="0.7" strokeWidth="1.2" />
        <circle r="36" stroke="#d4a853" strokeOpacity="0.45" strokeDasharray="1.5 4.5" strokeWidth="4" />

        {/* 4 Intercardinal Points (ĐB, ĐN, TN, TB) */}
        {COMPASS_INTERCARDINALS.map(([deg, label]) => (
          <g key={deg} transform={`rotate(${deg})`}>
            <path d="M0 -42 L5 -8 L0 0 L-5 -8 Z" fill="#a88442" fillOpacity="0.85" />
            <text
              transform={`translate(0 -48) rotate(${-deg})`}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#c4bdb2"
              fontSize="10"
              fontWeight="600"
            >
              {label}
            </text>
          </g>
        ))}

        {/* 4 Cardinal Points (B, Đ, N, T) */}
        {COMPASS_CARDINALS.map(([deg, label]) => (
          <g key={deg} transform={`rotate(${deg})`}>
            <path d="M0 -52 L7 0 L0 10 L-7 0 Z" fill={deg === 0 ? '#d4a853' : '#efe9de'} fillOpacity={deg === 0 ? 1 : 0.85} />
            <path d="M0 -52 L7 0 L0 0 Z" fill="#1c1a18" fillOpacity="0.45" />
            <text
              transform={`translate(0 -64) rotate(${-deg})`}
              textAnchor="middle"
              dominantBaseline="central"
              fill={deg === 0 ? '#d4a853' : '#efe9de'}
              fontSize="13"
              fontWeight="700"
            >
              {label}
            </text>
          </g>
        ))}
        <circle r="4.5" fill="#1c1a18" stroke="#d4a853" strokeWidth="1.8" />
      </g>

      {/* Leather & Brass Frame Border */}
      <rect x="8" y="8" width="984" height="564" fill="none" stroke="#9e7a41" strokeWidth="2.5" />
      <rect x="14" y="14" width="972" height="552" fill="none" stroke="#d4a853" strokeOpacity="0.5" strokeWidth="1" />

      {/* Top-Left Title Cartouche */}
      <g transform="translate(26 24)">
        <rect width="236" height="44" rx="6" fill="#161411" fillOpacity="0.88" stroke="#d4a853" strokeOpacity="0.55" strokeWidth="1" />
        <text x="14" y="18" fill="#d4a853" fontSize="11" fontWeight="600">
          VẠN GIỚI HẢI ĐỒ
        </text>
        <text x="14" y="34" fill="#c4bdb2" fontSize="10.5">
          15 Giới Vực · Tuyến Truyền Tống Thiên Văn
        </text>
      </g>
    </>
  );
});

export const WorldAtlas = memo(function WorldAtlas({ current }: { current: ZoneId }) {
  const initialZone: ZoneId = SITES[current] ? current : 'open_world';
  const [selected, select] = useState<ZoneId>(initialZone);
  const [pinnedZone, setPinnedZone] = useState<ZoneId | null>(null);
  const [focusRealm, setFocusRealm] = useState<RealmId | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const zone = ZONES[selected];
  const [sx, sy] = SITES[selected]!;
  const selectedRealm = REALMS[getRealmForZone(selected)];
  const threatInfo = threatTierInfo(zone.baseThreat);

  // Deduplicated baseline routes across all 15 open world zones
  const allRoutes = useMemo(() => {
    const seen = new Set<string>();
    const pairs: Array<[ZoneId, ZoneId]> = [];
    for (const id of OPEN_WORLD_ZONE_IDS) {
      const neighbors = ZONES[id].neighbors ?? [];
      for (const nb of neighbors) {
        if (!SITES[nb]) continue;
        const key = id < nb ? `${id}|${nb}` : `${nb}|${id}`;
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push([id, nb]);
        }
      }
    }
    return pairs;
  }, []);

  const focusOnZone = (targetId: ZoneId) => {
    select(targetId);
    const el = scrollContainerRef.current;
    const coords = SITES[targetId];
    if (el && coords) {
      const [zx] = coords;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      if (maxScroll > 0) {
        const ratio = zx / 1000;
        el.scrollTo({
          left: Math.max(0, Math.min(maxScroll, ratio * el.scrollWidth - el.clientWidth / 2)),
          behavior: 'smooth',
        });
      }
    }
  };

  const handleReturnToPlayer = () => {
    const target: ZoneId = SITES[current] ? current : 'open_world';
    setFocusRealm(null);
    focusOnZone(target);
  };

  const togglePinSelected = () => {
    setPinnedZone((prev) => (prev === selected ? null : selected));
  };

  return (
    <section className="mb-4 overflow-hidden rounded-[14px] border border-[#9e7a41]/55 bg-[#171310]">
      {/* Top Cartography Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(212,168,83,0.2)] bg-[#1d1712] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-[#efe9de]">
          <Compass className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />
          <span className="font-medium">Hải đồ Da Thuộc & Vòng Tròn Thiên Văn</span>
          {current === 'hub' && (
            <span className="rounded-[4px] border border-[#4cc38a]/40 bg-[#4cc38a]/10 px-2 py-0.5 text-[11px] text-[#4cc38a]">
              Đang ở Vạn Giới Thành (An toàn)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReturnToPlayer}
            className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-[#4cc38a] cursor-pointer"
          >
            <LocateFixed className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Về vị trí nhân vật</span>
          </button>

          <button
            type="button"
            onClick={togglePinSelected}
            className={`inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              pinnedZone === selected
                ? 'border-[#d4a853] bg-[#d4a853]/15 text-[#d4a853]'
                : 'border-[rgba(239,233,222,0.14)] bg-[#26211b] text-[#c4bdb2] hover:text-[#efe9de]'
            }`}
          >
            {pinnedZone === selected ? (
              <PinOff className="h-3.5 w-3.5 stroke-[1.5]" />
            ) : (
              <Pin className="h-3.5 w-3.5 stroke-[1.5]" />
            )}
            <span>{pinnedZone === selected ? 'Bỏ ghim điểm' : 'Ghim điểm này'}</span>
          </button>
        </div>
      </div>

      {/* Interactive SVG Atlas */}
      <div ref={scrollContainerRef} className="overflow-x-auto bg-[#0c1a22]">
        <svg
          viewBox="0 0 1000 580"
          className="block w-full min-w-[720px]"
          aria-label="Hải đồ 15 vùng và các cổng liên thông"
        >
          <AtlasArt />

          {/* Baseline network connections */}
          <g stroke="#d4a853" strokeOpacity="0.16" strokeWidth="1.2" strokeDasharray="3 5" fill="none">
            {allRoutes.map(([a, b]) => {
              const [ax, ay] = SITES[a]!;
              const [bx, by] = SITES[b]!;
              return <path key={`${a}-${b}`} d={`M${ax} ${ay} Q${(ax + bx) / 2} ${(ay + by) / 2 - 26} ${bx} ${by}`} />;
            })}
          </g>

          {/* Active Travel / Teleport Connections for Selected Zone */}
          {zone.neighbors?.map((id) => {
            const targetSite = SITES[id];
            if (!targetSite) return null;
            const [tx, ty] = targetSite;
            const mx = (sx + tx) / 2;
            const my = (sy + ty) / 2 - 42;
            return (
              <g key={id}>
                <path
                  d={`M${sx} ${sy} Q${mx} ${my} ${tx} ${ty}`}
                  stroke="#d4a853"
                  strokeWidth="2.6"
                  strokeDasharray="6 4"
                  fill="none"
                />
                <circle cx={mx} cy={(sy + ty) / 2 - 21} r="3.5" fill="#171310" stroke="#d4a853" strokeWidth="1.4" />
              </g>
            );
          })}

          {/* Zone Pins */}
          {OPEN_WORLD_ZONE_IDS.map((id) => {
            const site = SITES[id];
            if (!site) return null;
            const [px, py, shortName] = site;
            const zDef = ZONES[id];
            const zRealm = REALMS[getRealmForZone(id)];
            const active = selected === id;
            const isHere = id === current;
            const isPinned = id === pinnedZone;
            const isDimmed = focusRealm !== null && getRealmForZone(id) !== focusRealm && !active && !isHere;
            const threat = threatTierInfo(zDef.baseThreat);

            return (
              <g
                key={id}
                transform={`translate(${px} ${py})`}
                role="button"
                tabIndex={0}
                opacity={isDimmed ? 0.32 : 1}
                aria-label={`${zDef.name} (${zRealm.name})`}
                aria-pressed={active}
                className="cursor-pointer"
                onClick={() => select(id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    select(id);
                  }
                }}
              >
                {/* Current player location double astrolabe ring */}
                {isHere && (
                  <>
                    <circle r="20" fill="none" stroke="#4cc38a" strokeOpacity="0.6" strokeWidth="1.8" strokeDasharray="4 3" />
                    <circle r="25" fill="none" stroke="#4cc38a" strokeOpacity="0.28" strokeWidth="1" />
                  </>
                )}

                {/* User Waypoint Pin Beacon */}
                {isPinned && (
                  <g transform="translate(14 -24)">
                    <path d="M0 14 L-6 2 Q-6 -5 0 -5 Q6 -5 6 2 Z" fill="#e5484d" stroke="#efe9de" strokeWidth="1.2" />
                    <circle cy="0" r="2.2" fill="#efe9de" />
                  </g>
                )}

                {/* Outer Pin Node */}
                <circle
                  r={active ? 14 : 9.5}
                  fill="#171310"
                  stroke={isHere ? '#4cc38a' : active ? '#d4a853' : zRealm.color}
                  strokeWidth={active ? 2.8 : 2}
                />
                <path
                  d="M0 -6L4.5 0L0 6L-4.5 0Z"
                  fill={isHere ? '#4cc38a' : active ? '#d4a853' : threat.color}
                />

                {/* Engraved Label Plate */}
                <rect
                  x="-58"
                  y="14"
                  width="116"
                  height="26"
                  rx="5"
                  fill={active ? '#d4a853' : '#171310'}
                  fillOpacity={active ? 0.96 : 0.9}
                  stroke={active ? '#efe9de' : zRealm.color}
                  strokeOpacity={active ? 0.9 : 0.65}
                  strokeWidth="1.1"
                />
                <text
                  textAnchor="middle"
                  y="31"
                  fontSize="13.5"
                  fontWeight="600"
                  fill={active ? '#12110f' : '#efe9de'}
                >
                  {shortName} · {zDef.minLevel}+
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend Bar: 7 Realms & Danger Scale */}
      <div className="border-t border-[rgba(212,168,83,0.18)] bg-[#1a1510] px-4 py-2.5 text-[11px] space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[#9c958a] font-medium mr-1">Chú giải 7 Giới Vực:</span>
          {REALM_ORDER.map((rid) => {
            const rm = REALMS[rid];
            const isFocused = focusRealm === rid;
            return (
              <button
                key={rid}
                type="button"
                onClick={() => setFocusRealm((prev) => (prev === rid ? null : rid))}
                className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2 py-0.5 transition-colors cursor-pointer ${
                  isFocused
                    ? 'border-[#d4a853] bg-[#26211b] text-[#efe9de]'
                    : 'border-[rgba(239,233,222,0.1)] bg-[#14110e] text-[#c4bdb2] hover:border-[rgba(239,233,222,0.22)]'
                }`}
              >
                <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: rm.color }} />
                <span>{rm.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#9c958a]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
            <span>Cấp nguy hiểm:</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#4cc38a]">
            <span className="h-2 w-2 rotate-45 bg-[#4cc38a]" />
            <span className="font-mono-num">F–D (x1.0–1.25)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#d4a853]">
            <span className="h-2 w-2 rotate-45 bg-[#d4a853]" />
            <span className="font-mono-num">C–B (x1.3–1.6)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#f59e0b]">
            <span className="h-2 w-2 rotate-45 bg-[#f59e0b]" />
            <span className="font-mono-num">A (x1.65–1.95)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#e5484d]">
            <span className="h-2 w-2 rotate-45 bg-[#e5484d]" />
            <span className="font-mono-num">S–SSS (x2.0+)</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#c4bdb2] ml-auto">
            <Navigation className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
            <span>Nét đứt vàng: Đường dịch chuyển</span>
          </span>
        </div>
      </div>

      {/* Selected Zone Detail Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(212,168,83,0.2)] bg-[#14110e] px-4 py-3 text-xs text-[#c4bdb2]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="h-4 w-4 stroke-[1.5] text-[#d4a853] shrink-0" />
            <strong className="text-sm font-semibold text-[#efe9de]">{zone.name}</strong>
            <span
              className="rounded-[4px] border border-[rgba(239,233,222,0.12)] bg-[#1c1a18] px-2 py-0.5 text-[11px] font-medium"
              style={{ color: selectedRealm.color }}
            >
              {selectedRealm.name}
            </span>
            <span className="font-mono-num rounded-[4px] bg-[#1c1a18] px-2 py-0.5 text-[11px] text-[#c4bdb2]">
              {zone.width} × {zone.height}
            </span>
            <span className="font-mono-num rounded-[4px] bg-[#1c1a18] px-2 py-0.5 text-[11px]" style={{ color: threatInfo.color }}>
              Lv.{zone.minLevel}+ · {threatInfo.label} (x{(zone.baseThreat ?? 1).toFixed(2)})
            </span>
            {selected === current && (
              <span className="rounded-[4px] border border-[#4cc38a]/40 bg-[#4cc38a]/15 px-2 py-0.5 text-[11px] font-medium text-[#4cc38a]">
                Vị trí hiện tại
              </span>
            )}
            {pinnedZone && (
              <span className="rounded-[4px] border border-[#e5484d]/40 bg-[#e5484d]/10 px-2 py-0.5 text-[11px] text-[#f2a3a6]">
                Đã ghim: {ZONES[pinnedZone]?.name}
              </span>
            )}
          </div>
          <p className="text-xs text-[#9c958a]">
            Cổng liên thông:{' '}
            <span className="text-[#c4bdb2]">
              {zone.neighbors?.map((id) => SITES[id]?.[2] ?? ZONES[id]?.name ?? id).join(', ')}
            </span>
          </p>
        </div>

        <button
          type="button"
          className="lg-btn-primary cursor-pointer rounded-[8px] px-3.5 py-2 text-xs font-semibold shrink-0"
          onClick={() => document.getElementById('atlas-' + selected)?.scrollIntoView({ block: 'center', behavior: 'smooth' })}
        >
          Xem điều kiện di chuyển
        </button>
      </div>
    </section>
  );
});
