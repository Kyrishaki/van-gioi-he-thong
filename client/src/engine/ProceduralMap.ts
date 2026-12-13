import { rollFor, pick, shuffle, cacheAt } from '../../../shared/worldVariety';
import { districtDoors } from './CityPlan';
import type {
  RankTier,
  RealmId,
  SettlementTier,
  SurvivalAilmentKind,
  TerrainKind,
  ZoneId,
} from '../../../shared/types';
import { getRealmForZone, REALMS, TERRAIN_META } from '../../../shared/realms';
import { computeDistanceThreat, HUB_STATIONS, streetMarkets, STARTER_SAFE_RADIUS, ZONES } from '../../../shared/zones';

export interface ObstacleRect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  label?: string;
}

export interface MapShrine {
  id: string;
  x: number;
  y: number;
  radius: number;
  used: boolean;
  kind: 'fortune' | 'heal' | 'chest' | 'dungeon_chest';
  label: string;
  dangerRank?: RankTier;
}

export interface BiomePatch {
  x: number;
  y: number;
  radius: number;
  color: string;
  strokeColor?: string;
  label?: string;
  terrain: TerrainKind;
  hazard?: SurvivalAilmentKind;
}

export interface WorldPortal {
  id: string;
  targetZone: ZoneId;
  x: number;
  y: number;
  radius: number;
  color: string;
  icon: string;
  label: string;
}

export interface StarterStation {
  stall?: number;
  id: 'market' | 'craft' | 'farm' | 'fishing' | 'rift' | 'hub' | 'guild' | 'faction' | 'mentor' | 'home' | 'inn';
  label: string;
  icon: string;
  color: string;
  x: number;
  y: number;
  radius: number;
}

export interface WorldSettlement {
  id: string;
  name: string;
  tier: SettlementTier;
  x: number;
  y: number;
  radius: number;
  realm: RealmId;
  wallColor: string;
  roofColor: string;
  accentColor: string;
  stations: StarterStation[];
}

export interface WorldRoad {
  id: string;
  fromName: string;
  toName: string;
  points: Array<{ x: number; y: number }>;
  width: number;
  color: string;
  borderColor: string;
}

export interface RoadSignpost {
  x: number;
  y: number;
  text: string;
  color: string;
}

export interface WildResourceNode {
  id: string;
  x: number;
  y: number;
  kind: 'herb' | 'water' | 'ore';
  templateId: string;
  label: string;
  icon: string;
  color: string;
  respawnAt: number;
}

export interface StarterZoneInfo {
  x: number;
  y: number;
  radius: number;
  maxCornerDist: number;
  stations: StarterStation[];
}

export interface TownPet {
  kind: 'cat' | 'dog';
  name: string;
  x: number;
  y: number;
  happyUntil: number;
}

function townPets(stations: Array<{ id: string; x: number; y: number }>): TownPet[] {
  return stations.filter(st => st.id === 'inn').flatMap(st => [
    { kind: 'cat' as const, name: pick(rollFor('cat',st.x,st.y),['Mướp','Bông','Mây','Khoai','Mực','Mơ','Nếp','Quýt']), x: st.x - 64, y: st.y + 112, happyUntil: 0 },
    { kind: 'dog' as const, name: pick(rollFor('dog',st.x,st.y),['Đốm','Gấu','Vàng','Cốm','Bắp','Milo','Mun','Sóc']), x: st.x + 42, y: st.y + 118, happyUntil: 0 },
  ]);
}

export function petPosition(pet: TownPet, now: number) {
  const t = now * 0.00068 + pet.x;
  const phase = t + 0.95 * Math.sin(t);
  return { x: pet.x + 28 * Math.sin(phase), y: pet.y + 14 * Math.cos(phase),
    yaw: Math.atan2(28 * Math.cos(phase), -14 * Math.sin(phase)), stride: 0.5 + Math.cos(t) * 0.48 };
}

export interface ZoneLayout {
  pets?: TownPet[];
  zone: ZoneId;
  realm: RealmId;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  obstacles: ObstacleRect[];
  shrines: MapShrine[];
  starterZone?: StarterZoneInfo;
  biomePatches?: BiomePatch[];
  settlements?: WorldSettlement[];
  roads?: WorldRoad[];
  signposts?: RoadSignpost[];
  resourceNodes?: WildResourceNode[];
  homes?: Array<{ x: number; y: number }>;
  huntingSpots?: Array<{ x: number; y: number; boss: boolean }>;
  worldPortals?: WorldPortal[];
  exitPortal?: { x: number; y: number; radius: number; label: string };
}

const OBSTACLE_COLOR_BY_ZONE: Partial<Record<ZoneId, string>> = {
  open_world: '#1e293b',
  forest: '#14532d',
  urban_ruins: '#334155',
  desert_waste: '#713f12',
  poison_swamp: '#365314',
  volcano: '#451a03',
  glacier: '#0c4a6e',
  deep_ocean: '#155e75',
  thunder_plains: '#312e81',
  sword_grave: '#4c0519',
  ghost_nether: '#3b0764',
  demon_realm: '#450a0a',
  heaven_realm: '#854d0e',
  sky_islands: '#1e3a8a',
  chaos_abyss: '#4a044e',
  rift: '#3b0764',
};

function makeRng(seedInput: number): () => number {
  let s = (seedInput ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashZoneSeed(zone: ZoneId, extraSeed = 1): number {
  let h = extraSeed * 131;
  for (let i = 0; i < zone.length; i++) {
    h = (Math.imul(31, h) + zone.charCodeAt(i)) | 0;
  }
  return Math.abs(h) + 17;
}

function buildCurvedRoad(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rng: () => number
): Array<{ x: number; y: number }> {
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const bend = (rng() - 0.5) * Math.min(720, len * 0.24);
  const cx = (ax + bx) * 0.5 + nx * bend;
  const cy = (ay + by) * 0.5 + ny * bend;

  const steps = Math.max(10, Math.min(28, Math.round(len / 220)));
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const x = inv * inv * ax + 2 * inv * t * cx + t * t * bx;
    const y = inv * inv * ay + 2 * inv * t * cy + t * t * by;
    pts.push({ x: Math.round(x), y: Math.round(y) });
  }
  return pts;
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - ax, py - ay);
  let t = ((px - ax) * dx + (py - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function isPointOnRoad(layout: ZoneLayout, x: number, y: number): boolean {
  if (!layout.roads) return false;
  for (const rd of layout.roads) {
    const half = rd.width * 0.56;
    for (let i = 0; i < rd.points.length - 1; i++) {
      const a = rd.points[i];
      const b = rd.points[i + 1];
      if (distToSegment(x, y, a.x, a.y, b.x, b.y) <= half) {
        return true;
      }
    }
  }
  return false;
}

export function getTerrainAt(layout: ZoneLayout, x: number, y: number): TerrainKind | null {
  if (!layout.biomePatches) return null;
  let closest: BiomePatch | null = null;
  let bestDist = Infinity;
  for (const bp of layout.biomePatches) {
    const d = Math.hypot(x - bp.x, y - bp.y);
    if (d <= bp.radius && d < bestDist) {
      bestDist = d;
      closest = bp;
    }
  }
  return closest?.terrain ?? null;
}

export function findSettlementAt(layout: ZoneLayout, x: number, y: number): WorldSettlement | null {
  if (!layout.settlements) return null;
  for (const st of layout.settlements) {
    if (Math.hypot(x - st.x, y - st.y) <= st.radius) {
      return st;
    }
  }
  return null;
}

export interface NearestWaterResult {
  distPx: number;
  distM: number;
  terrain: TerrainKind;
  label: string;
  x: number;
  y: number;
  isWaterNode: boolean;
}

export function findNearestWater(
  layout: ZoneLayout,
  x: number,
  y: number
): NearestWaterResult | null {
  let best: NearestWaterResult | null = null;

  for (const bp of layout.biomePatches ?? []) {
    if (bp.terrain !== 'water' && bp.terrain !== 'swamp') continue;
    const distPx = Math.max(0, Math.hypot(x - bp.x, y - bp.y) - bp.radius);
    if (!best || distPx < best.distPx) {
      best = {
        distPx,
        distM: Math.round(distPx * 0.5),
        terrain: bp.terrain,
        label: bp.label ?? (bp.terrain === 'swamp' ? '🧪 Đầm Lầy Nước' : '🌊 Hồ Nước'),
        x: bp.x,
        y: bp.y,
        isWaterNode: false,
      };
    }
  }

  for (const rn of layout.resourceNodes ?? []) {
    if (rn.kind !== 'water') continue;
    const distPx = Math.max(0, Math.hypot(x - rn.x, y - rn.y) - 44);
    if (!best || distPx < best.distPx) {
      best = {
        distPx,
        distM: Math.round(distPx * 0.5),
        terrain: 'water',
        label: rn.label.replace(' [E]', '').replace(' [F]', ''),
        x: rn.x,
        y: rn.y,
        isWaterNode: true,
      };
    }
  }

  return best;
}

export function generateZoneLayout(zone: ZoneId, riftFloor = 1, worldSeed = 1): ZoneLayout {
  const def = ZONES[zone];
  const realm = getRealmForZone(zone);
  const realmDef = REALMS[realm];

  if (zone === 'hub') {
    return {
      zone,
      realm,
      width: def.width,
      height: def.height,
      pets: townPets(HUB_STATIONS),
      homes: districtDoors(def.width / 2, def.height / 2, 2200, HUB_STATIONS, true),
      spawnX: def.width / 2,
      spawnY: def.height / 2,
      biomePatches: [
        {
          x: def.width / 2,
          y: 3680,
          radius: 394,
          color: 'rgba(14, 165, 233, 0.34)',
          strokeColor: '#38bdf8',
          label: '🌊 Hồ Vạn Giới (Câu Cá [N])',
          terrain: 'water',
        },
      ],
      obstacles: [
        { x: 2820, y: 1570, w: 360, h: 24, color: '#475569' },
        { x: 2160, y: 520, w: 56, h: 56, color: '#334155' },
        { x: 3720, y: 520, w: 56, h: 56, color: '#334155' },
      ],
      shrines: [],
    };
  }

  if (zone === 'dungeon') {
    return {
      zone,
      realm,
      width: def.width,
      height: def.height,
      spawnX: 240,
      spawnY: def.height / 2,
      obstacles: [
        { x: 520, y: 260, w: 60, h: 90, color: '#312e81' },
        { x: 520, y: 740, w: 60, h: 90, color: '#312e81' },
        { x: 1020, y: 260, w: 60, h: 90, color: '#312e81' },
        { x: 1020, y: 740, w: 60, h: 90, color: '#312e81' },
      ],
      shrines: [],
      exitPortal: {
        x: 120,
        y: def.height / 2,
        radius: 44,
        label: 'Rời Dungeon [F]',
      },
    };
  }

  if (zone === 'pvp_arena') {
    return {
      zone,
      realm,
      width: def.width,
      height: def.height,
      spawnX: 250,
      spawnY: 410,
      obstacles: [
        { x: 460, y: 210, w: 50, h: 90, color: '#4c1d95' },
        { x: 770, y: 520, w: 50, h: 90, color: '#4c1d95' },
        { x: 615, y: 375, w: 50, h: 70, color: '#9f1239' },
      ],
      shrines: [],
    };
  }

  // Open-World Maps (15 huge maps across 7 Realms with Capital/Towns/Outposts + Winding Roads + Biome Terrains)
  if (def.isOpenWorld) {
    const rng = makeRng(hashZoneSeed(zone, worldSeed));

    // Capital spawns semi-randomly in inner 35%..65% band so exploration radiates everywhere
    const sx = Math.round(def.width * (0.34 + rng() * 0.32));
    const sy = Math.round(def.height * (0.34 + rng() * 0.32));

    const maxCornerDist = Math.round(
      Math.max(
        Math.hypot(sx, sy),
        Math.hypot(def.width - sx, sy),
        Math.hypot(sx, def.height - sy),
        Math.hypot(def.width - sx, def.height - sy)
      )
    );

    const capitalStationDefs: Array<Omit<StarterStation, 'x' | 'y' | 'radius'>> = [
      { id: 'market', label: 'Chợ & Bản Đồ [F]', icon: '🏪', color: '#facc15' },
      { id: 'craft', label: 'Dược & Rèn [F]', icon: '⚗️', color: '#fb923c' },
      { id: 'farm', label: 'Ruộng lúa [F]', icon: '🌾', color: '#4ade80' },
      { id: 'rift', label: 'Thế Giới [F]', icon: '🌍', color: '#c084fc' },
      { id: 'guild', label: 'Công Hội [F]', icon: '📜', color: '#34d399' },
      { id: 'faction', label: 'Bang & Thành [F]', icon: '🏰', color: '#a855f7' },
      { id: 'mentor', label: 'Sư Phụ Học Chiêu & Nghề [F]', icon: '🧙', color: '#38bdf8' },
      { id: 'hub', label: 'Về Thành Chính [F]', icon: '🏛️', color: '#60a5fa' },
    ];

    const capitalStations: StarterStation[] = capitalStationDefs.map((st, idx) => {
      const angle = -Math.PI * 0.85 + idx * ((Math.PI * 2) / capitalStationDefs.length);
      return {
        ...st,
        x: Math.round(sx + Math.cos(angle) * 660),
        y: Math.round(sy + Math.sin(angle) * 660),
        radius: st.id === 'farm' ? 86 : 60,
      };
    });

    const starterZone: StarterZoneInfo = {
      x: sx,
      y: sy,
      radius: STARTER_SAFE_RADIUS,
      maxCornerDist,
      stations: capitalStations,
    };

    // 5 Settlements across the map: 1 Capital + 2 Towns + 2 Outposts
    const settlements: WorldSettlement[] = [
      {
        id: `${zone}_capital`,
        name: realmDef.settlementNames.capital,
        tier: 'capital',
        x: sx,
        y: sy,
        radius: STARTER_SAFE_RADIUS,
        realm,
        wallColor: realmDef.wallColor,
        roofColor: realmDef.roofColor,
        accentColor: def.accentColor,
        stations: capitalStations,
      },
    ];

    const townSpecs: Array<{
      tier: SettlementTier;
      name: string;
      radius: number;
      angle: number;
      distRatio: number;
    }> = [
      { tier: 'town', name: realmDef.settlementNames.towns[0], radius: 960, angle: -Math.PI * 0.72 + (rng() - 0.5) * 0.35, distRatio: 0.34 },
      { tier: 'town', name: realmDef.settlementNames.towns[1], radius: 960, angle: Math.PI * 0.25 + (rng() - 0.5) * 0.35, distRatio: 0.36 },
      { tier: 'outpost', name: realmDef.settlementNames.outposts[0], radius: 620, angle: -Math.PI * 0.15 + (rng() - 0.5) * 0.35, distRatio: 0.62 },
      { tier: 'outpost', name: realmDef.settlementNames.outposts[1], radius: 620, angle: Math.PI * 0.82 + (rng() - 0.5) * 0.35, distRatio: 0.64 },
    ];

    townSpecs.forEach((sp, i) => {
      const d = maxCornerDist * sp.distRatio;
      const tx = Math.round(Math.max(1100, Math.min(def.width - 1100, sx + Math.cos(sp.angle) * d)));
      const ty = Math.round(Math.max(1100, Math.min(def.height - 1100, sy + Math.sin(sp.angle) * d)));
      const stations: StarterStation[] =
        sp.tier === 'town'
          ? [
              { id: 'market', label: 'Chợ & Bản Đồ [F]', icon: '🏪', color: '#facc15', x: tx - 350, y: ty - 55, radius: 44 },
              { id: 'craft', label: 'Lò Dược & Rèn [F]', icon: '⚗️', color: '#fb923c', x: tx + 350, y: ty - 55, radius: 44 },
              { id: 'mentor', label: 'Sư Phụ Võ Đạo [F]', icon: '🧙', color: '#38bdf8', x: tx, y: ty - 340, radius: 44 },
              { id: 'rift', label: 'Dịch Chuyển [F]', icon: '🌍', color: '#c084fc', x: tx, y: ty + 350, radius: 44 },
            ]
          : [
              { id: 'market', label: 'Tiếp Tế [F]', icon: '🏕️', color: '#facc15', x: tx - 120, y: ty + 55, radius: 40 },
              { id: 'craft', label: 'Lò rèn & dược [F]', icon: '🔥', color: '#fb923c', x: tx + 120, y: ty + 55, radius: 40 },
            ];

      settlements.push({
        id: `${zone}_${sp.tier}_${i}`,
        name: sp.name,
        tier: sp.tier,
        x: tx,
        y: ty,
        radius: sp.radius,
        realm,
        wallColor: realmDef.wallColor,
        roofColor: realmDef.roofColor,
        accentColor: def.accentColor,
        stations,
      });
    });

    for (const city of settlements) {
      city.stations.push(...streetMarkets(city.x, city.y, city.tier));
      city.stations.push({
        id: 'inn', label: 'Quán Bếp Hồng [F]', icon: '🍲', color: '#f4b461',
        x: city.x + (city.tier === 'outpost' ? 0 : 216),
        y: city.y + (city.tier === 'outpost' ? 256 : 174), radius: 94,
      });
      if (city.tier !== 'capital') {
        city.stations.push({
          id: 'farm', label: 'Ruộng lúa [F]', icon: '🌾', color: '#a3e635',
          x: city.x - 205, y: city.y - 210, radius: 86,
        });
      }
      const count = city.tier === 'capital' ? 24 : city.tier === 'town' ? 16 : 8;
      for (let i = 0; i < count; i++) {
        const angle = (i + 0.5) * Math.PI * 2 / count;
        const x = Math.round(city.x + Math.cos(angle) * city.radius * 0.76);
        const y = Math.round(city.y + Math.sin(angle) * city.radius * 0.76);
        if (Math.min(Math.abs(x - city.x), Math.abs(y - city.y)) < 126) continue;
        city.stations.push({
          id: 'home', label: 'Nhà dân ' + (i + 1) + ' [F]', icon: '🏠', color: '#fcd99c',
          x, y, radius: 85,
        });
      }
    }

    // World Portals to neighboring zones near outer edges
    const neighbors = def.neighbors ?? [];
    const worldPortals: WorldPortal[] = neighbors.map((targetId, idx) => {
      const nDef = ZONES[targetId];
      const ang = -Math.PI * 0.78 + (idx / Math.max(1, neighbors.length)) * Math.PI * 2;
      const travelDist = maxCornerDist * (0.58 + (idx % 2) * 0.14);
      const px = Math.round(Math.max(320, Math.min(def.width - 320, sx + Math.cos(ang) * travelDist)));
      const py = Math.round(Math.max(320, Math.min(def.height - 320, sy + Math.sin(ang) * travelDist)));
      return {
        id: `wp_${targetId}`,
        targetZone: targetId,
        x: px,
        y: py,
        radius: 50,
        color: nDef.accentColor,
        icon: nDef.icon,
        label: `${nDef.icon} Tới ${nDef.name} [F]`,
      };
    });

    // Connect settlements and portals with winding roads + signposts
    const roads: WorldRoad[] = [];
    const signposts: RoadSignpost[] = [];

    const addRoadWithSigns = (
      ax: number,
      ay: number,
      aName: string,
      bx: number,
      by: number,
      bName: string,
      width: number,
      idx: number
    ) => {
      // Align the last stretch with a gate, even for diagonal routes.
      const approach = (x: number, y: number, dx: number, dy: number) => {
        const city = settlements.find(st => st.x === x && st.y === y);
        if (!city || city.tier === 'outpost') return { x, y };
        const offset = Math.min(city.radius + 130, Math.hypot(dx, dy) * 0.44);
        return Math.abs(dx) > Math.abs(dy)
          ? { x: x + Math.sign(dx) * offset, y }
          : { x, y: y + Math.sign(dy) * offset };
      };
      const a = approach(ax, ay, bx - ax, by - ay);
      const b = approach(bx, by, ax - bx, ay - by);
      const pts = buildCurvedRoad(a.x, a.y, b.x, b.y, rng);
      if (a.x !== ax || a.y !== ay) pts.unshift({ x: ax, y: ay });
      if (b.x !== bx || b.y !== by) pts.push({ x: bx, y: by });
      roads.push({
        id: `road_${idx}`,
        fromName: aName,
        toName: bName,
        points: pts,
        width: width * 1.6,
        color: realmDef.roadColor,
        borderColor: realmDef.roadBorder,
      });
      const distM = Math.round(Math.hypot(bx - ax, by - ay) * 0.5);
      if (pts.length >= 4) {
        const s1 = pts[2];
        signposts.push({ x: s1.x + 28, y: s1.y - 24, text: `➜ ${bName} (${distM}m)`, color: def.accentColor });
        const s2 = pts[pts.length - 3];
        signposts.push({ x: s2.x - 28, y: s2.y + 24, text: `➜ ${aName} (${distM}m)`, color: def.accentColor });
      }
    };

    const cap = settlements[0];
    const town1 = settlements[1];
    const town2 = settlements[2];
    const out1 = settlements[3];
    const out2 = settlements[4];

    addRoadWithSigns(cap.x, cap.y, cap.name, town1.x, town1.y, town1.name, 62, 0);
    addRoadWithSigns(cap.x, cap.y, cap.name, town2.x, town2.y, town2.name, 62, 1);
    addRoadWithSigns(town1.x, town1.y, town1.name, out1.x, out1.y, out1.name, 48, 2);
    addRoadWithSigns(town2.x, town2.y, town2.name, out2.x, out2.y, out2.name, 48, 3);
    addRoadWithSigns(cap.x, cap.y, cap.name, out1.x, out1.y, out1.name, 44, 4);
    addRoadWithSigns(cap.x, cap.y, cap.name, out2.x, out2.y, out2.name, 44, 5);

    // Connect nearest settlement to each World Portal
    worldPortals.forEach((wp, idx) => {
      let nearest = cap;
      let best = Infinity;
      for (const st of settlements) {
        const d = Math.hypot(wp.x - st.x, wp.y - st.y);
        if (d < best) {
          best = d;
          nearest = st;
        }
      }
      addRoadWithSigns(nearest.x, nearest.y, nearest.name, wp.x, wp.y, ZONES[wp.targetZone].name, 42, 10 + idx);
    });

    // Terrain Biome Patches based on Realm terrainPool + Guaranteed Lake near Capital for water maps
    const biomePatches: BiomePatch[] = [];
    const pool = realmDef.terrainPool;
    const hasWaterBiome =
      pool.includes('water') ||
      pool.includes('swamp') ||
      zone === 'glacier' ||
      zone === 'poison_swamp' ||
      zone === 'deep_ocean';
    if (hasWaterBiome) {
      const lakeAng = 0.65 + rng() * 1.4;
      const lakeDist = STARTER_SAFE_RADIUS + 265;
      const lx = Math.round(Math.max(380, Math.min(def.width - 380, sx + Math.cos(lakeAng) * lakeDist)));
      const ly = Math.round(Math.max(380, Math.min(def.height - 380, sy + Math.sin(lakeAng) * lakeDist)));
      const lakeTerrain: TerrainKind = zone === 'poison_swamp' ? 'swamp' : 'water';
      const lakeMeta = TERRAIN_META[lakeTerrain];
      const lakeLabel =
        zone === 'glacier'
          ? '❄️ Băng Hồ Câu Cá [N]'
          : zone === 'poison_swamp'
            ? '🧪 Đầm Lầy Câu Cá [N]'
            : zone === 'chaos_abyss' || zone === 'heaven_realm' || zone === 'sky_islands'
              ? '🌌 Hồ Tinh Hà [N]'
              : '🌊 Hồ Câu Cá [N]';
      biomePatches.push({
        x: lx,
        y: ly,
        radius: 215,
        color: lakeMeta.color,
        strokeColor: lakeMeta.stroke,
        label: lakeLabel,
        terrain: lakeTerrain,
        hazard: lakeMeta.hazard,
      });
    }

    const patchCount = zone === 'open_world' ? 84 : 68;
    for (let i = 0; i < patchCount; i++) {
      const px = Math.round(380 + rng() * (def.width - 760));
      const py = Math.round(340 + rng() * (def.height - 680));
      const patchRadius = 480 + rng() * 440;
      if (settlements.some((st) => Math.hypot(px - st.x, py - st.y) < st.radius + patchRadius)) continue;

      const terrain = pool[i % pool.length];
      const meta = TERRAIN_META[terrain];
      biomePatches.push({
        x: px,
        y: py,
        radius: patchRadius,
        color: meta.color,
        strokeColor: meta.stroke,
        label: `${meta.icon} ${meta.label}`,
        terrain,
        hazard: meta.hazard,
      });
    }

    // Wild Resource Nodes (Herbs, Fresh Spring Water, Ores) for survival & alchemy
    const resourceNodes: WildResourceNode[] = [];
    const nodeCount = 136;
    for (let i = 0; i < nodeCount; i++) {
      const rx = Math.round(320 + rng() * (def.width - 640));
      const ry = Math.round(300 + rng() * (def.height - 600));
      if (settlements.some((st) => Math.hypot(rx - st.x, ry - st.y) < st.radius + 60)) continue;

      const terr = getTerrainAt({ zone, realm, width: def.width, height: def.height, spawnX: sx, spawnY: sy, obstacles: [], shrines: [], biomePatches }, rx, ry);
      let kind: WildResourceNode['kind'] = i % 3 === 0 ? 'water' : i % 3 === 1 ? 'herb' : 'ore';
      if (terr === 'water') kind = 'water';
      else if (terr === 'herb_grove' || terr === 'forest') kind = 'herb';
      else if (terr === 'swamp') kind = 'herb';
      else if (terr === 'ruins' || terr === 'lava') kind = 'ore';

      const find = rollFor('resources',zone,worldSeed,i)();
      if (terr === 'glacier') kind = 'ore';
      const nodeSpec =
        kind === 'ore' && terr === 'lava' && find < .16
          ? {templateId:'mat_hoa_tinh', label:'Xích Diễm Hỏa Tinh [F]', icon:'🔥',color:'#f97316'}
        : kind === 'ore' && terr === 'glacier' && find < .16
          ? {templateId:'mat_bang_tam', label:'Vạn Niên Băng Tâm [F]', icon:'🧊',color:'#67e8f9'}
        : kind === 'herb' && (terr === 'forest' || !terr) && find < .24
          ? {templateId:'mat_linh_moc', label:'Gỗ Linh Mộc [F]', icon:'🪵',color:'#a3be65'}
        : kind === 'water'
          ? { templateId: 'mat_nuoc_suoi', label: 'Suối Linh Tuyền [F]', icon: '💧', color: '#38bdf8' }
          : kind === 'herb'
            ? terr === 'swamp' || terr === 'demon_waste'
              ? { templateId: 'mat_doc_thao', label: 'Hắc Độc Thảo [F]', icon: '🥀', color: '#a3e635' }
              : { templateId: 'mat_thao_duoc', label: 'Thảo Dược Hoang [F]', icon: '🌿', color: '#4ade80' }
            : { templateId: 'mat_huyen_thiet', label: 'Mỏ Huyền Thiết [F]', icon: '⛏️', color: '#94a3b8' };

      resourceNodes.push({
        id: `res_${i}`,
        x: rx,
        y: ry,
        kind,
        ...nodeSpec,
        respawnAt: 0,
      });
    }

    // Obstacles (kept clear of settlements & roads!)
    const obstacles: ObstacleRect[] = [];
    const obsColor = OBSTACLE_COLOR_BY_ZONE[zone] ?? '#1e293b';
    const obstacleCount = 216;
    const tempRoadLayout: ZoneLayout = {
      zone,
      realm,
      width: def.width,
      height: def.height,
      spawnX: sx,
      spawnY: sy,
      obstacles: [],
      shrines: [],
      roads,
    };
    for (let i = 0; i < obstacleCount; i++) {
      const ox = Math.round(240 + rng() * (def.width - 480));
      const oy = Math.round(240 + rng() * (def.height - 480));
      if (settlements.some((st) => Math.hypot(ox - st.x, oy - st.y) < st.radius + 95)) continue;
      if (isPointOnRoad(tempRoadLayout, ox, oy)) continue;
      obstacles.push({
        x: ox,
        y: oy,
        w: 58 + rng() * 72,
        h: 58 + rng() * 72,
        color: obsColor,
      });
    }

    // Map Shrines & Wild Treasure Chests
    const shrines: MapShrine[] = [];
    const kinds=shuffle(rollFor('shrines',zone,worldSeed),
      Array.from({length:24},()=>['fortune','heal','chest'] as const).flat());
    for (let i = 0; i < 72; i++) {
      const kind = kinds[i % kinds.length];
      let x = Math.round(350 + rng() * (def.width - 700));
      let y = Math.round(340 + rng() * (def.height - 680));
      if (Math.hypot(x - sx, y - sy) < STARTER_SAFE_RADIUS + 200) {
        const ang = rng() * Math.PI * 2;
        const pushDist = STARTER_SAFE_RADIUS + 420 + rng() * 1400;
        x = Math.round(Math.max(280, Math.min(def.width - 280, sx + Math.cos(ang) * pushDist)));
        y = Math.round(Math.max(280, Math.min(def.height - 280, sy + Math.sin(ang) * pushDist)));
      }
      const dist = Math.hypot(x - sx, y - sy);
      const threat = computeDistanceThreat(dist, maxCornerDist, def.baseThreat ?? 1);
      shrines.push({
        id: `shrine_${zone}_${i}`,
        x,
        y,
        radius: 34,
        used: false,
        kind,
        dangerRank: threat.rank,
        label:
          kind === 'fortune'
            ? `Đền Kỳ Ngộ [${threat.rank}] [F]`
            : kind === 'heal'
              ? `Suối Linh Khí [F]`
              : `${cacheAt(worldSeed,zone,`shrine_${zone}_${i}`).title} [${threat.rank}] [F]`,
      });
    }

    // Stable packs in the wilderness. Only nearby packs are materialized by GameEngine.
    const huntingSpots: NonNullable<ZoneLayout['huntingSpots']> = [];
    for (let row = 800; row < def.height - 400; row += 1500) {
      for (let col = 800; col < def.width - 400; col += 1500) {
        const cx = col + (rng() - 0.5) * 420;
        const cy = row + (rng() - 0.5) * 420;
        const count = 2 + Math.floor(rng() * 3);
        for (let i = 0; i < count; i++) {
          const angle = i * Math.PI * 2 / count;
          const x = Math.round(cx + Math.cos(angle) * 105);
          const y = Math.round(cy + Math.sin(angle) * 105);
          if (settlements.some(c => Math.hypot(x - c.x, y - c.y) < c.radius + 1100)) continue;
          if (obstacles.some(o => x > o.x - 70 && x < o.x + o.w + 70 && y > o.y - 70 && y < o.y + o.h + 70)) continue;
          if (isPointOnRoad(tempRoadLayout, x, y)) continue;
          huntingSpots.push({ x, y, boss: false });
        }
      }
    }
    // One distant leader per quadrant.
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      const candidates = huntingSpots.filter(p => (p.x - sx) * dx > 0 && (p.y - sy) * dy > 0);
      candidates.sort((a, b) => Math.hypot(b.x - sx, b.y - sy) - Math.hypot(a.x - sx, a.y - sy));
      if (candidates.length) candidates[Math.floor(candidates.length * 0.12)].boss = true;
    }

    return {
      zone,
      realm,
      width: def.width,
      height: def.height,
      spawnX: sx,
      spawnY: sy,
      pets: townPets(settlements.flatMap(city => city.stations)),
      homes: settlements.flatMap(city => city.tier === 'outpost' ? [] :
        districtDoors(city.x, city.y, city.radius, city.stations)),
      huntingSpots,
      starterZone,
      biomePatches,
      settlements,
      roads,
      signposts,
      resourceNodes,
      worldPortals,
      obstacles,
      shrines,
    };
  }

  // Endless Rift procedural map
  const obstacles: ObstacleRect[] = [];
  const shrines: MapShrine[] = [];
  const pillarCount = 12 + Math.min(10, riftFloor);
  const obsColor = OBSTACLE_COLOR_BY_ZONE[zone] ?? '#3b0764';

  for (let i = 0; i < pillarCount; i++) {
    const x = 240 + Math.random() * (def.width - 480);
    const y = 220 + Math.random() * (def.height - 440);
    if (Math.hypot(x - 300, y - def.height / 2) < 180) continue;
    obstacles.push({
      x,
      y,
      w: 48 + Math.random() * 54,
      h: 48 + Math.random() * 54,
      color: obsColor,
    });
  }

  const shrineCount = 3;
  const kinds: MapShrine['kind'][] = ['fortune', 'heal', 'chest'];
  for (let i = 0; i < shrineCount; i++) {
    const kind = kinds[i % kinds.length];
    shrines.push({
      id: `shrine_${Date.now()}_${i}`,
      x: 450 + Math.random() * (def.width - 700),
      y: 220 + Math.random() * (def.height - 440),
      radius: 34,
      used: false,
      kind,
      label:
        kind === 'fortune'
          ? 'Đền Kỳ Ngộ [F]'
          : kind === 'heal'
            ? 'Suối Linh Khí [F]'
            : 'Bảo Rương Bí Ẩn [F]',
    });
  }

  return {
    zone,
    realm,
    width: def.width,
    height: def.height,
    spawnX: 220,
    spawnY: def.height / 2,
    obstacles,
    shrines,
    exitPortal: {
      x: 130,
      y: def.height / 2,
      radius: 46,
      label: `Về Thành / Sang Tầng ${riftFloor + 1} [F]`,
    },
  };
}
