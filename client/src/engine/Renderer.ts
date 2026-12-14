import type {
  CharacterState,
  DerivedStats,
  ManualActionState,
  OnlinePlayerPresence,
  PlayerCityInfo,
  RankTier,
  SharedWorldBoss,
  WorldRelicEvent,
  WorldTombstone,
  ZoneId,
} from '../../../shared/types';
import { DANGER_RINGS, HUB_STATIONS, STARTER_SAFE_RADIUS, ZONES } from '../../../shared/zones';
import { normalizeWorldMinutes } from '../../../shared/timeSystem';
import type { ZoneLayout } from './ProceduralMap';
import type { VfxSystem } from './VfxSystem';
import {
  drawAnimatedAlly,
  drawAnimatedCultivator,
  drawAnimatedMonster,
  drawAnimatedPortal,
  drawStyledObstacle,
} from './SpriteRenderer';

export interface SimMonster {
  uid: string;
  speciesId: string;
  name: string;
  level: number;
  rank: RankTier;
  isBoss: boolean;
  isElite: boolean;
  isDummy?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  color: string;
  behavior: 'chaser' | 'ranged' | 'charger' | 'exploder' | 'boss';
  captureBaseRate: number;
  expReward: number;
  goldReward: [number, number];
  attackTimer: number;
  chargeTelegraph: number;
  chargeAngle: number;
  burnUntil: number;
  slowUntil: number;
  poisonUntil: number;
  stunUntil: number;
  bleedUntil: number;
  hitFlash: number;
}

export interface SimProjectile {
  id: string;
  from: 'player' | 'pet' | 'enemy' | 'turret';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isCrit: boolean;
  color: string;
  life: number;
  pierce: number;
  hitSet: Set<string>;
  statusEffect?: 'burn' | 'slow' | 'poison' | 'stun' | 'bleed';
  isCaptureOrb?: boolean;
  capturePower?: number;
  boomerang?: boolean;
  returning?: boolean;
  spinAngle?: number;
}

export interface SimZoneFx {
  id: string;
  kind:
    | 'aoe'
    | 'formation'
    | 'trap'
    | 'slash'
    | 'beam'
    | 'sword_orbit'
    | 'black_hole'
    | 'meteor_rain'
    | 'time_freeze'
    | 'blood_nova';
  x: number;
  y: number;
  radius: number;
  angle: number;
  color: string;
  life: number;
  maxLife: number;
  damagePerTick?: number;
  tickTimer?: number;
  healPerTick?: number;
  fromEnemy?: boolean;
  formationMode?: 'heal' | 'thunder' | 'void';
  ownerIsPlayer?: boolean;
  meteorCount?: number;
  meteorTarget?: { x: number; y: number };
}

export interface SimAllyUnit {
  uid: string;
  kind: 'pet' | 'undead' | 'turret' | 'clone';
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  radius: number;
  color: string;
  life: number; // -1 for permanent pets
  attackCd: number;
}

export interface SimDrop {
  id: string;
  x: number;
  y: number;
  kind: 'gold' | 'soul' | 'item' | 'ticket';
  label: string;
  color: string;
  value: number;
  life: number;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface SkillAimPreview {
  slot: 0 | 1 | 2 | 3 | 'system';
  label: string;
  color: string;
  canCast: boolean;
  reason?: string;
  shape: 'cone' | 'lines' | 'aoe_cursor' | 'aoe_self' | 'dash_aoe' | 'beam' | 'triple_aoe';
  originX: number;
  originY: number;
  targetX: number;
  targetY: number;
  angle: number;
  range: number;
  radius: number;
  halfAngle?: number;
  lineAngles?: number[];
  tripleCenters?: Array<{ x: number; y: number }>;
}

export interface AppraisedTargetInfo {
  id: string;
  name: string;
  rank: RankTier;
  level: number;
  isBoss: boolean;
  isElite: boolean;
  isWorldBoss?: boolean;
  behavior: string;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  captureBaseRate: number;
  expReward: number;
  goldReward: [number, number];
  color: string;
  statuses: string[];
  topDamager?: string;
}

export interface RenderSnapshot {
  zone: ZoneId;
  layout: ZoneLayout;
  camX: number;
  camY: number;
  playerX: number;
  playerY: number;
  aimAngle: number;
  dashTime: number;
  shieldUntil: number;
  walkPhase: number;
  isMoving: boolean;
  attackSwing: number;
  vfx: VfxSystem;
  aimPreview: SkillAimPreview | null;
  char: CharacterState;
  derived: DerivedStats;
  monsters: SimMonster[];
  allies: SimAllyUnit[];
  projectiles: SimProjectile[];
  fxList: SimZoneFx[];
  drops: SimDrop[];
  texts: FloatingText[];
  onlinePlayers: OnlinePlayerPresence[];
  shadowOpponent?: {
    name: string;
    x: number;
    y: number;
    aimAngle: number;
    hp: number;
    maxHp: number;
    cloakColor: string;
    shieldUntil: number;
  } | null;
  liveOpponent?: {
    name: string;
    x: number;
    y: number;
    aimAngle: number;
    hp: number;
    maxHp: number;
    cloakColor: string;
  } | null;
  nearbyPrompt: string | null;
  dungeonBgColor?: string;
  worldEvent?: WorldRelicEvent | null;
  worldBoss?: SharedWorldBoss | null;
  worldCities?: PlayerCityInfo[];
  worldTombstones?: WorldTombstone[];
  caravanPos?: { x: number; y: number; hp: number; maxHp: number; targetX: number; targetY: number; targetName: string } | null;
  relicCarrierActive?: boolean;
  questWaypoint?: { x: number; y: number; label: string; color: string } | null;
  appraisedMonsterUids?: Set<string>;
  smoothWorldTimeMinutes?: number;
  manualAction?: ManualActionState | null;
  campfire?: { x: number; y: number; remainingSec: number } | null;
}

export function renderGameFrame(ctx: CanvasRenderingContext2D, w: number, h: number, snap: RenderSnapshot): void {
  const zoneDef = ZONES[snap.zone];
  const now = Date.now();
  const viewLeft = snap.camX - 120;
  const viewRight = snap.camX + w + 120;
  const viewTop = snap.camY - 120;
  const viewBottom = snap.camY + h + 120;
  const shake = snap.vfx.getShakeOffset();

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = snap.dungeonBgColor ?? zoneDef.bgColor;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(-snap.camX + shake.x, -snap.camY + shake.y);

  // Biome terrain patches with terrain-specific surface motifs (Open-World)
  if (snap.layout.biomePatches) {
    for (const bp of snap.layout.biomePatches) {
      if (
        bp.x + bp.radius < viewLeft ||
        bp.x - bp.radius > viewRight ||
        bp.y + bp.radius < viewTop ||
        bp.y - bp.radius > viewBottom
      ) {
        continue;
      }
      ctx.save();
      const grad = ctx.createRadialGradient(bp.x, bp.y, bp.radius * 0.15, bp.x, bp.y, bp.radius);
      grad.addColorStop(0, bp.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle terrain texture accents (culled)
      ctx.strokeStyle = `${bp.strokeColor ?? '#94a3b8'}44`;
      ctx.fillStyle = `${bp.strokeColor ?? '#94a3b8'}33`;
      ctx.lineWidth = 1.6;
      if (bp.terrain === 'swamp' || bp.terrain === 'water') {
        if (bp.terrain === 'water') {
          ctx.beginPath();
          ctx.arc(bp.x, bp.y, bp.radius, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.strokeStyle = `${bp.strokeColor ?? '#94a3b8'}55`;
          ctx.lineWidth = 1.6;
        }
        for (let i = 0; i < 4; i++) {
          const ang = i * 1.57 + (bp.x % 3);
          const rx = bp.x + Math.cos(ang) * bp.radius * 0.42;
          const ry = bp.y + Math.sin(ang) * bp.radius * 0.42;
          ctx.beginPath();
          ctx.arc(rx, ry, 26 + ((i * 11) % 24), 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (bp.terrain === 'lava' || bp.terrain === 'demon_waste') {
        ctx.beginPath();
        ctx.moveTo(bp.x - bp.radius * 0.4, bp.y - 30);
        ctx.lineTo(bp.x - 10, bp.y + 12);
        ctx.lineTo(bp.x + bp.radius * 0.38, bp.y - 18);
        ctx.stroke();
      } else if (bp.terrain === 'glacier' || bp.terrain === 'celestial') {
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, bp.radius * 0.48, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (bp.label) {
        ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = `${bp.strokeColor ?? '#94a3b8'}aa`;
        ctx.textAlign = 'center';
        ctx.fillText(bp.label, bp.x, bp.y - 8);
      }
      ctx.restore();
    }
  }

  // Winding World Roads connecting Settlements & Portals
  if (snap.layout.roads) {
    for (const rd of snap.layout.roads) {
      if (rd.points.length < 2) continue;
      // Fast bbox cull
      let anyVisible = false;
      for (const pt of rd.points) {
        if (pt.x >= viewLeft - 240 && pt.x <= viewRight + 240 && pt.y >= viewTop - 240 && pt.y <= viewBottom + 240) {
          anyVisible = true;
          break;
        }
      }
      if (!anyVisible) continue;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Road border
      ctx.beginPath();
      ctx.moveTo(rd.points[0].x, rd.points[0].y);
      for (let i = 1; i < rd.points.length; i++) ctx.lineTo(rd.points[i].x, rd.points[i].y);
      ctx.strokeStyle = rd.borderColor;
      ctx.lineWidth = rd.width + 10;
      ctx.stroke();

      // Road core surface
      ctx.strokeStyle = rd.color;
      ctx.lineWidth = rd.width;
      ctx.globalAlpha = 0.72;
      ctx.stroke();

      // Center trail dashes
      ctx.setLineDash([14, 18]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Grid tiles
  const tileSize = 80;
  const startX = Math.max(0, Math.floor(snap.camX / tileSize) * tileSize);
  const endX = Math.min(snap.layout.width, snap.camX + w + tileSize);
  const startY = Math.max(0, Math.floor(snap.camY / tileSize) * tileSize);
  const endY = Math.min(snap.layout.height, snap.camY + h + tileSize);

  ctx.strokeStyle = zoneDef.gridColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = startX; gx <= endX; gx += tileSize) {
    ctx.moveTo(gx, startY);
    ctx.lineTo(gx, endY);
  }
  for (let gy = startY; gy <= endY; gy += tileSize) {
    ctx.moveTo(startX, gy);
    ctx.lineTo(endX, gy);
  }
  ctx.stroke();

  // Scorch / Frost / Poison / Rune ground decals
  snap.vfx.renderGroundDecals(ctx, viewLeft, viewRight, viewTop, viewBottom);

  // Concentric Danger Rings + Randomized Starter Safe Zone
  if (snap.layout.starterZone) {
    const sz = snap.layout.starterZone;
    const span = Math.max(1400, sz.maxCornerDist - STARTER_SAFE_RADIUS);

    for (let i = 0; i < DANGER_RINGS.length; i++) {
      const ring = DANGER_RINGS[i];
      const r = STARTER_SAFE_RADIUS + span * ring.maxT;
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sz.x, sz.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = 0.72;
      ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = ring.color;
      ctx.textAlign = 'center';
      const tag = ring.rank === 'SSS' ? `☠️ Cấm Địa [${ring.rank}]` : `⚠️ Vùng [${ring.rank}] • ${ring.label}`;
      const offsets: Array<[number, number]> = [
        [sz.x, sz.y - r - 8],
        [sz.x + r, sz.y - 8],
        [sz.x, sz.y + r + 14],
        [sz.x - r, sz.y - 8],
      ];
      for (const [lx, ly] of offsets) {
        if (lx >= viewLeft && lx <= viewRight && ly >= viewTop && ly <= viewBottom) {
          ctx.fillText(tag, lx, ly);
        }
      }
      ctx.restore();
    }

    // Multi-Tier Settlements (Capital Walls + Towns + Outposts)
    if (snap.layout.settlements) {
      for (const st of snap.layout.settlements) {
        if (
          st.x + st.radius + 80 < viewLeft ||
          st.x - st.radius - 80 > viewRight ||
          st.y + st.radius + 80 < viewTop ||
          st.y - st.radius - 80 > viewBottom
        ) {
          continue;
        }
        ctx.save();
        // Safe zone aura
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.radius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34, 197, 94, 0.08)';
        ctx.fill();
        ctx.lineWidth = st.tier === 'capital' ? 3 : 2;
        ctx.strokeStyle = `${st.accentColor}aa`;
        ctx.stroke();

        if (st.tier === 'capital') {
          // Draw grand square fortress walls with 4 gates & 4 corner guard towers
          const wallHalf = st.radius * 0.72;
          const gateHalf = 54;
          ctx.strokeStyle = st.wallColor;
          ctx.lineWidth = 10;
          const segs: Array<[number, number, number, number]> = [
            [st.x - wallHalf, st.y - wallHalf, st.x - gateHalf, st.y - wallHalf],
            [st.x + gateHalf, st.y - wallHalf, st.x + wallHalf, st.y - wallHalf],
            [st.x - wallHalf, st.y + wallHalf, st.x - gateHalf, st.y + wallHalf],
            [st.x + gateHalf, st.y + wallHalf, st.x + wallHalf, st.y + wallHalf],
            [st.x - wallHalf, st.y - wallHalf, st.x - wallHalf, st.y - gateHalf],
            [st.x - wallHalf, st.y + gateHalf, st.x - wallHalf, st.y + wallHalf],
            [st.x + wallHalf, st.y - wallHalf, st.x + wallHalf, st.y - gateHalf],
            [st.x + wallHalf, st.y + gateHalf, st.x + wallHalf, st.y + wallHalf],
          ];
          ctx.beginPath();
          for (const [x1, y1, x2, y2] of segs) {
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
          }
          ctx.stroke();

          // 4 Corner Towers
          const corners: Array<[number, number]> = [
            [st.x - wallHalf, st.y - wallHalf],
            [st.x + wallHalf, st.y - wallHalf],
            [st.x - wallHalf, st.y + wallHalf],
            [st.x + wallHalf, st.y + wallHalf],
          ];
          for (const [tx, ty] of corners) {
            ctx.fillStyle = st.roofColor;
            ctx.strokeStyle = st.accentColor;
            ctx.lineWidth = 2;
            ctx.fillRect(tx - 16, ty - 16, 32, 32);
            ctx.strokeRect(tx - 16, ty - 16, 32, 32);
          }
        } else if (st.tier === 'town') {
          // Town courtyard & watch buildings
          ctx.fillStyle = `${st.roofColor}cc`;
          ctx.strokeStyle = st.wallColor;
          ctx.lineWidth = 2;
          ctx.fillRect(st.x - 110, st.y - 105, 58, 38);
          ctx.strokeRect(st.x - 110, st.y - 105, 58, 38);
          ctx.fillRect(st.x + 52, st.y - 105, 58, 38);
          ctx.strokeRect(st.x + 52, st.y - 105, 58, 38);
        } else {
          // Outpost tents
          ctx.fillStyle = `${st.roofColor}bb`;
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(st.x - 65, st.y - 48, 22, 0, Math.PI * 2);
          ctx.arc(st.x + 65, st.y - 48, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Center Banner + Warm Campfire / Core
        ctx.beginPath();
        ctx.arc(st.x, st.y, 26, 0, Math.PI * 2);
        ctx.fillStyle = st.tier === 'capital' ? 'rgba(74, 222, 128, 0.22)' : 'rgba(251, 146, 60, 0.24)';
        ctx.fill();
        ctx.font = '22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(st.tier === 'capital' ? '🏰' : st.tier === 'town' ? '🏘️' : '⛺', st.x, st.y);

        const tierPrefix = st.tier === 'capital' ? '[ĐẠI THÀNH]' : st.tier === 'town' ? '[THỊ TRẤN]' : '[TIỀN ĐỒN]';
        ctx.font = '800 13px "Be Vietnam Pro", sans-serif';
        ctx.fillStyle = '#fde68a';
        ctx.fillText(`${tierPrefix} ${st.name}`, st.x, st.y - 38);

        // Stations in this settlement
        for (const sub of st.stations) {
          ctx.beginPath();
          ctx.arc(sub.x, sub.y, sub.radius, 0, Math.PI * 2);
          ctx.fillStyle = `${sub.color}20`;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = `${sub.color}99`;
          ctx.stroke();
          ctx.font = '18px sans-serif';
          ctx.fillText(sub.icon, sub.x, sub.y);
          ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(sub.label, sub.x, sub.y + sub.radius + 14);
        }
        ctx.restore();
      }
    }
  }

  // Road Signposts
  if (snap.layout.signposts) {
    for (const sp of snap.layout.signposts) {
      if (sp.x < viewLeft - 120 || sp.x > viewRight + 120 || sp.y < viewTop - 60 || sp.y > viewBottom + 60) continue;
      ctx.save();
      ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
      const tw = ctx.measureText(sp.text).width + 18;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = 1.4;
      ctx.fillRect(sp.x - tw / 2, sp.y - 12, tw, 22);
      ctx.strokeRect(sp.x - tw / 2, sp.y - 12, tw, 22);
      ctx.fillStyle = '#fef3c7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🪧 ${sp.text}`, sp.x, sp.y - 1);
      ctx.restore();
    }
  }

  // Wild Resource Nodes (Herbs, Springs, Ores)
  if (snap.layout.resourceNodes) {
    for (const rn of snap.layout.resourceNodes) {
      if (rn.respawnAt > now) continue;
      if (rn.x < viewLeft - 50 || rn.x > viewRight + 50 || rn.y < viewTop - 50 || rn.y > viewBottom + 50) continue;
      ctx.save();
      ctx.beginPath();
      ctx.arc(rn.x, rn.y, 18 + Math.sin(now * 0.006) * 2, 0, Math.PI * 2);
      ctx.fillStyle = `${rn.color}25`;
      ctx.fill();
      ctx.strokeStyle = rn.color;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rn.icon, rn.x, rn.y);
      ctx.font = '700 10px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(rn.label, rn.x, rn.y - 25);
      ctx.restore();
    }
  }

  // Active Treasure Map Marker
  if (snap.char.activeTreasureMarker && snap.char.activeTreasureMarker.zone === snap.zone) {
    const tm = snap.char.activeTreasureMarker;
    ctx.save();
    ctx.beginPath();
    ctx.arc(tm.x, tm.y, 26 + Math.sin(now * 0.008) * 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('❌', tm.x, tm.y);
    ctx.font = '800 12px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`${tm.label} [F]`, tm.x, tm.y - 34);
    ctx.restore();
  }

  // Daily Server-Wide Random Relic Event Marker in World
  if (snap.worldEvent && !snap.worldEvent.claimedByCharId && snap.worldEvent.zone === snap.zone) {
    const ev = snap.worldEvent;
    const pulse = 1 + Math.sin(now * 0.008) * 0.16;
    ctx.save();
    // Vertical sky beam
    const grad = ctx.createLinearGradient(ev.x, ev.y - 260, ev.x, ev.y + 10);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(1, `${ev.relicColor || '#fde047'}aa`);
    ctx.fillStyle = grad;
    ctx.fillRect(ev.x - 18, ev.y - 260, 36, 260);
    ctx.beginPath();
    ctx.arc(ev.x, ev.y, 44 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = ev.relicColor || '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = '28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ev.relicIcon || '👑', ev.x, ev.y);
    ctx.font = '800 12px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`✨ [${ev.relicRank}] ${ev.relicName} [F]`, ev.x, ev.y - 46);
    ctx.restore();
  }

  // Player-Founded Cities rendered directly on World Canvas
  if (snap.worldCities) {
    for (const c of snap.worldCities) {
      if (c.isAutonomous || c.zone !== snap.zone) continue;
      if (c.x < viewLeft - 240 || c.x > viewRight + 240 || c.y < viewTop - 240 || c.y > viewBottom + 240) continue;
      const wallR = 220 + (c.buildings?.walls ?? 1) * 24;
      ctx.save();
      ctx.beginPath();
      ctx.arc(c.x, c.y, wallR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();

      ctx.fillStyle = '#312e81';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.fillRect(c.x - 32, c.y - 26, 64, 52);
      ctx.strokeRect(c.x - 32, c.y - 26, 64, 52);

      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('👑', c.x, c.y);

      ctx.font = '800 13px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`👑 ${c.name} (Lv.${c.level}) [F]`, c.x, c.y - 42);
      ctx.font = '600 11px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = '#c4b5fd';
      ctx.fillText(`Chợ: ${c.marketName} • Thành Chủ: ${c.ownerName}`, c.x, c.y + 42);
      ctx.restore();
    }
  }

  // Permadeath World Tombstones
  if (snap.worldTombstones) {
    for (const tb of snap.worldTombstones) {
      if (tb.zone !== snap.zone) continue;
      if (tb.x < viewLeft - 100 || tb.x > viewRight + 100 || tb.y < viewTop - 100 || tb.y > viewBottom + 100) continue;
      ctx.save();
      ctx.beginPath();
      ctx.arc(tb.x, tb.y, 24, 0, Math.PI * 2);
      ctx.fillStyle = tb.lootedByName ? 'rgba(100,116,139,0.22)' : 'rgba(244,63,94,0.2)';
      ctx.fill();
      ctx.strokeStyle = tb.lootedByName ? '#94a3b8' : '#fda4af';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = '22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🪦', tb.x, tb.y);
      ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = tb.lootedByName ? '#cbd5e1' : '#fecdd3';
      ctx.fillText(
        `🪦 ${tb.charName} Lv.${tb.level} (${tb.lootedByName ? 'Bái Tế [F]' : 'Di Sản [F]'})`,
        tb.x,
        tb.y - 30
      );
      ctx.restore();
    }
  }

  // Shared Server World Boss
  if (snap.worldBoss && snap.worldBoss.active && snap.worldBoss.zone === snap.zone) {
    const wb = snap.worldBoss;
    const pulse = 1 + Math.sin(now * 0.008) * 0.1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(wb.x, wb.y, wb.radius * 1.9 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = `${wb.color}24`;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = wb.color;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(wb.x, wb.y, wb.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#090d16';
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = '36px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🐉', wb.x, wb.y);

    // Overhead HP Bar
    const bw = 130;
    const bx = wb.x - bw / 2;
    const by = wb.y - wb.radius - 26;
    ctx.fillStyle = 'rgba(2,6,23,0.9)';
    ctx.fillRect(bx, by, bw, 9);
    ctx.fillStyle = wb.color;
    ctx.fillRect(bx + 1, by + 1, Math.max(0, ((bw - 2) * wb.hp) / Math.max(1, wb.maxHp)), 7);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, 9);

    ctx.font = '800 13px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(`🐉 [${wb.rank}] ${wb.name}`, wb.x, by - 10);
    ctx.restore();
  }

  // Caravan Escort Cart + Waypoint Guide
  if (snap.caravanPos) {
    const cv = snap.caravanPos;
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([8, 6]);
    ctx.moveTo(cv.x, cv.y);
    ctx.lineTo(cv.targetX, cv.targetY);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(cv.x, cv.y, 24, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🚚', cv.x, cv.y);
    ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(`Xe Tiêu (${Math.round(cv.hp)}/${cv.maxHp}) → ${cv.targetName}`, cv.x, cv.y - 30);
    ctx.restore();
  }

  // Relic Carrier Golden Bounty Ring around Player
  if (snap.relicCarrierActive) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(snap.playerX, snap.playerY, 38 + Math.sin(now * 0.012) * 5, 0, Math.PI * 2);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Map border
  ctx.strokeStyle = zoneDef.accentColor;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, snap.layout.width - 4, snap.layout.height - 4);

  // Hub stations & live 2D Farm plots
  if (snap.zone === 'hub') {
    for (const st of HUB_STATIONS) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.radius, 0, Math.PI * 2);
      ctx.fillStyle = `${st.color}1a`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = `${st.color}88`;
      ctx.stroke();

      ctx.font = '24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.icon, st.x, st.y - 6);

      ctx.font = '600 12px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(st.label, st.x, st.y + st.radius + 16);

      ctx.font = '11px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(st.subLabel, st.x, st.y + st.radius + 32);
      ctx.restore();
    }

    const startPlotX = 520;
    const startPlotY = 1620;
    snap.char.farm.plots.slice(0, 12).forEach((plot, i) => {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const px = startPlotX + col * 52;
      const py = startPlotY + row * 48;

      ctx.fillStyle = !plot.unlocked ? 'rgba(30,41,59,0.5)' : plot.watered ? '#1e3a2f' : '#2e2116';
      ctx.strokeStyle = plot.ready ? '#facc15' : plot.mutated ? '#e879f9' : '#475569';
      ctx.lineWidth = plot.ready ? 2.5 : 1.5;
      ctx.fillRect(px, py, 44, 40);
      ctx.strokeRect(px, py, 44, 40);

      if (plot.seedId) {
        const progress = plot.ready
          ? 1
          : Math.min(1, (now - plot.plantedAt) / Math.max(1000, plot.growDurationMs));
        ctx.fillStyle = plot.ready ? '#4ade80' : '#22c55e';
        ctx.beginPath();
        ctx.arc(px + 22, py + 20, 5 + progress * 10, 0, Math.PI * 2);
        ctx.fill();
        if (plot.ready) {
          ctx.fillStyle = '#fef08a';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('✨', px + 34, py + 12);
        }
      }
    });
  }

  // Animated World Portals
  if (snap.layout.worldPortals) {
    for (const wp of snap.layout.worldPortals) {
      if (
        wp.x + wp.radius < viewLeft ||
        wp.x - wp.radius > viewRight ||
        wp.y + wp.radius < viewTop ||
        wp.y - wp.radius > viewBottom
      ) {
        continue;
      }
      drawAnimatedPortal(ctx, wp.x, wp.y, wp.radius, wp.color, wp.icon, wp.label, now);
    }
  }

  // Exit portal (Rift / Dungeon)
  if (snap.layout.exitPortal) {
    const p = snap.layout.exitPortal;
    drawAnimatedPortal(ctx, p.x, p.y, p.radius, '#c084fc', '🌀', p.label, now);
  }

  // Shrines & Chests (culled)
  for (const sh of snap.layout.shrines) {
    if (
      sh.x + sh.radius < viewLeft ||
      sh.x - sh.radius > viewRight ||
      sh.y + sh.radius < viewTop ||
      sh.y - sh.radius > viewBottom
    ) {
      continue;
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(sh.x, sh.y, sh.radius + (sh.used ? 0 : Math.sin(now * 0.005) * 2), 0, Math.PI * 2);
    ctx.fillStyle = sh.used
      ? 'rgba(71, 85, 105, 0.25)'
      : sh.kind === 'chest' || sh.kind === 'dungeon_chest'
        ? 'rgba(250, 204, 21, 0.35)'
        : sh.kind === 'heal'
          ? 'rgba(34, 211, 238, 0.25)'
          : 'rgba(168, 85, 247, 0.28)';
    ctx.fill();
    ctx.lineWidth = sh.kind === 'dungeon_chest' ? 3 : 2;
    ctx.strokeStyle = sh.used ? '#475569' : '#facc15';
    ctx.stroke();
    ctx.font = sh.kind === 'dungeon_chest' ? '26px sans-serif' : '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      sh.used ? '✓' : sh.kind === 'chest' || sh.kind === 'dungeon_chest' ? '🧰' : sh.kind === 'heal' ? '⛲' : '⛩️',
      sh.x,
      sh.y
    );
    if (!sh.used) {
      ctx.font = '600 11px "Be Vietnam Pro", sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(sh.label, sh.x, sh.y - sh.radius - 10);
    }
    ctx.restore();
  }

  // Hitbox Aim Preview on ground while holding Q / E / R / F / T!
  if (snap.aimPreview) {
    drawSkillAimPreview(ctx, snap.aimPreview, snap.monsters, now);
  }

  // Styled 2.5D Obstacles (culled)
  for (const ob of snap.layout.obstacles) {
    if (ob.x + ob.w < viewLeft || ob.x > viewRight || ob.y + ob.h < viewTop || ob.y > viewBottom) continue;
    drawStyledObstacle(ctx, ob, snap.zone);
  }

  // Zone FX (enhanced holographic/plasma ground formations, AoE, traps, slashes, beams)
  for (const fx of snap.fxList) {
    const alpha = Math.max(0.12, fx.life / fx.maxLife);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    if (fx.kind === 'slash') {
      ctx.translate(fx.x, fx.y);
      ctx.rotate(fx.angle);
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius, -0.78, 0.78);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 14;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius - 3, -0.68, 0.68);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
    } else if (fx.kind === 'beam') {
      ctx.translate(fx.x, fx.y);
      ctx.rotate(fx.angle);
      ctx.fillStyle = fx.color;
      ctx.fillRect(0, -14, fx.radius, 28);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, -5, fx.radius, 10);
    } else if (fx.kind === 'formation') {
      ctx.translate(fx.x, fx.y);
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius, 0, Math.PI * 2);
      ctx.fillStyle = `${fx.color}24`;
      ctx.fill();
      ctx.save();
      ctx.rotate(now * 0.002);
      ctx.setLineDash([14, 8]);
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = fx.color;
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.rotate(-now * 0.0028);
      ctx.setLineDash([6, 8]);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (fx.kind === 'aoe') {
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.radius, 0, Math.PI * 2);
      ctx.fillStyle = `${fx.color}33`;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = fx.color;
      ctx.stroke();
    } else if (fx.kind === 'trap') {
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 16, 0, Math.PI * 2);
      ctx.fillStyle = fx.color;
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (fx.kind === 'sword_orbit') {
      ctx.translate(fx.x, fx.y);
      ctx.rotate(fx.angle);
      ctx.fillStyle = fx.color;
      ctx.fillRect(-3, -20, 6, 40);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.5, -16, 3, 32);
    } else if (fx.kind === 'black_hole') {
      ctx.translate(fx.x, fx.y);
      const pulse = 0.92 + Math.sin(now * 0.012) * 0.08;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, fx.radius * pulse);
      g.addColorStop(0, '#020617ee');
      g.addColorStop(0.42, `${fx.color}aa`);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(now * 0.005);
      ctx.setLineDash([12, 10]);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.kind === 'meteor_rain') {
      ctx.translate(fx.x, fx.y);
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius, 0, Math.PI * 2);
      ctx.fillStyle = `${fx.color}22`;
      ctx.fill();
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.setLineDash([]);
      // Animated falling streaks
      const streakPhase = (now * 0.006) % 1;
      for (let i = -1; i <= 1; i++) {
        const sx = i * fx.radius * 0.36;
        const sy = -110 + streakPhase * 120;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx + 25, sy - 40);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    } else if (fx.kind === 'time_freeze') {
      ctx.translate(fx.x, fx.y);
      ctx.beginPath();
      ctx.arc(0, 0, fx.radius, 0, Math.PI * 2);
      ctx.fillStyle = `${fx.color}20`;
      ctx.fill();
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Clock ticks
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * fx.radius * 0.86, Math.sin(a) * fx.radius * 0.86);
        ctx.lineTo(Math.cos(a) * fx.radius * 0.96, Math.sin(a) * fx.radius * 0.96);
        ctx.stroke();
      }
    } else if (fx.kind === 'blood_nova') {
      const progress = 1 - fx.life / Math.max(0.01, fx.maxLife);
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, Math.max(12, fx.radius * (0.35 + progress * 0.65)), 0, Math.PI * 2);
      ctx.fillStyle = `${fx.color}36`;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = fx.color;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Drops (culled)
  for (const d of snap.drops) {
    if (d.x < viewLeft || d.x > viewRight || d.y < viewTop || d.y > viewBottom) continue;
    ctx.save();
    ctx.beginPath();
    ctx.arc(d.x, d.y + Math.sin(now * 0.008 + d.x) * 3, 8, 0, Math.PI * 2);
    ctx.fillStyle = d.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.font = '10px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(d.label, d.x, d.y - 12);
    ctx.restore();
  }

  // Online remote players
  for (const op of snap.onlinePlayers) {
    if (op.charId === snap.char.id || op.zone !== snap.zone || op.inPvp) continue;
    drawAnimatedCultivator(ctx, {
      x: op.x,
      y: op.y,
      aimAngle: 0,
      cloakColor: op.cloakColor,
      auraColor: '#f5b942',
      name: op.name,
      sub: `Lv.${op.level}`,
      hpRatio: 1,
      shielded: false,
      now,
    });
  }

  // Animated Allies
  for (const al of snap.allies) {
    drawAnimatedAlly(ctx, al, now);
  }

  // Animated Monsters (culled)
  for (const m of snap.monsters) {
    if (
      m.x + m.radius + 70 < viewLeft ||
      m.x - m.radius - 70 > viewRight ||
      m.y + m.radius + 70 < viewTop ||
      m.y - m.radius - 70 > viewBottom
    ) {
      continue;
    }
    drawAnimatedMonster(ctx, m, now, snap.derived.captureBonus, Boolean(snap.appraisedMonsterUids?.has(m.uid)));
  }

  // PvP Opponents
  if (snap.shadowOpponent) {
    const o = snap.shadowOpponent;
    drawAnimatedCultivator(ctx, {
      x: o.x,
      y: o.y,
      aimAngle: o.aimAngle,
      cloakColor: o.cloakColor,
      auraColor: '#f43f5e',
      name: o.name,
      sub: `HP ${Math.round(o.hp)}/${Math.round(o.maxHp)}`,
      hpRatio: o.hp / Math.max(1, o.maxHp),
      shielded: o.shieldUntil > now,
      now,
    });
  }
  if (snap.liveOpponent) {
    const o = snap.liveOpponent;
    drawAnimatedCultivator(ctx, {
      x: o.x,
      y: o.y,
      aimAngle: o.aimAngle,
      cloakColor: o.cloakColor,
      auraColor: '#f43f5e',
      name: o.name,
      sub: `HP ${Math.round(o.hp)}/${Math.round(o.maxHp)}`,
      hpRatio: o.hp / Math.max(1, o.maxHp),
      shielded: false,
      now,
    });
  }

  // Dash Afterimages behind Player
  snap.vfx.renderAfterimages(ctx);

  // Player (with walk animation, cloak flutter, weapon swing & rune ring)
  drawAnimatedCultivator(ctx, {
    x: snap.playerX,
    y: snap.playerY,
    aimAngle: snap.aimAngle,
    cloakColor: snap.char.avatar.cloakColor,
    auraColor: snap.char.avatar.auraColor,
    name: snap.char.name,
    sub: `Lv.${snap.char.level}`,
    hpRatio: snap.char.hp / Math.max(1, snap.derived.maxHp),
    shielded: snap.shieldUntil > now || snap.dashTime > 0,
    walkPhase: snap.walkPhase,
    isMoving: snap.isMoving,
    weaponStyle: snap.char.equipment.weapon?.weaponStyle ?? 'melee',
    attackSwing: snap.attackSwing,
    now,
    isPlayer: true,
  });

  // Glowing Projectiles
  for (const pr of snap.projectiles) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (pr.boomerang) {
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.spinAngle ?? now * 0.018);
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 1.1, 0, Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 0.72, Math.PI * 0.3, Math.PI * 1.8);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius * 1.55, 0, Math.PI * 2);
      ctx.fillStyle = `${pr.color}44`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      ctx.fillStyle = pr.color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      if (pr.isCaptureOrb) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Shockwaves, Additive Particles & Lightning Arcs
  snap.vfx.renderOverlays(ctx, viewLeft, viewRight, viewTop, viewBottom);

  // Floating damage / system texts
  for (const ft of snap.texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.font = `800 ${ft.size}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore();

  // Day/Night Stardew Atmospheric Lighting Overlay (Open-World outdoors)
  if (zoneDef.isOpenWorld && snap.char.survival) {
    const mins = normalizeWorldMinutes(snap.smoothWorldTimeMinutes ?? snap.char.survival.worldTimeMinutes);
    if (mins >= 1200) {
      const progress = Math.min(1, (mins - 1200) / 180);
      const edgeAlpha = (0.34 + progress * 0.26).toFixed(3);
      ctx.save();
      const px = snap.playerX - snap.camX;
      const py = snap.playerY - snap.camY;
      const darkness = ctx.createRadialGradient(px, py, 145, px, py, Math.max(w, h) * 0.72);
      darkness.addColorStop(0, 'rgba(4, 10, 28, 0.08)');
      darkness.addColorStop(1, `rgba(4, 10, 28, ${edgeAlpha})`);
      ctx.fillStyle = darkness;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (mins >= 1080) {
      const sunsetAlpha = (((mins - 1080) / 120) * 0.22).toFixed(3);
      ctx.save();
      ctx.fillStyle = `rgba(217, 119, 6, ${sunsetAlpha})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  // Nearby interaction prompt
  if (snap.nearbyPrompt) {
    ctx.save();
    ctx.font = '700 13px "Be Vietnam Pro", sans-serif';
    const textW = ctx.measureText(snap.nearbyPrompt).width + 28;
    const bx = w / 2 - textW / 2;
    const by = h - 140;
    ctx.fillStyle = 'rgba(4, 12, 28, 0.9)';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.5;
    ctx.fillRect(bx, by, textW, 30);
    ctx.strokeRect(bx, by, textW, 30);
    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(snap.nearbyPrompt, w / 2, by + 15);
    ctx.restore();
  }

  drawQuestWaypoint(ctx, w, h, snap);
  drawMinimap(ctx, w, h, snap);
}

function drawQuestWaypoint(ctx: CanvasRenderingContext2D, w: number, h: number, snap: RenderSnapshot) {
  const wp = snap.questWaypoint;
  if (!wp) return;

  const dx = wp.x - snap.playerX;
  const dy = wp.y - snap.playerY;
  const distPx = Math.hypot(dx, dy);
  if (distPx < 90) return;

  const angle = Math.atan2(dy, dx);
  const distMeters = Math.round(distPx / 18);
  const sx = wp.x - snap.camX;
  const sy = wp.y - snap.camY;
  const padX = 96;
  const padTop = 88;
  const padBottom = 158;
  const onScreen = sx >= padX && sx <= w - padX && sy >= padTop && sy <= h - padBottom;

  let ax = sx;
  let ay = sy - 38;
  if (!onScreen) {
    const cx = w / 2;
    const cy = h / 2;
    const vx = sx - cx;
    const vy = sy - cy;
    const rx = vx !== 0 ? (vx > 0 ? w - padX - cx : padX - cx) / vx : Infinity;
    const ry = vy !== 0 ? (vy > 0 ? h - padBottom - cy : padTop - cy) / vy : Infinity;
    const scale = Math.min(Math.abs(rx), Math.abs(ry), 1);
    ax = cx + vx * scale;
    ay = cy + vy * scale;
  }

  ctx.save();
  const pulse = 1 + Math.sin(Date.now() * 0.006) * 0.08;
  // Directional chevron pointer
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = wp.color;
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-7, -8);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Pill label
  const labelText = `${wp.label} • ${distMeters}m`;
  ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
  const tw = ctx.measureText(labelText).width + 16;
  const lx = Math.max(12, Math.min(w - tw - 12, ax - tw / 2));
  const ly = ay > h - 180 ? ay - 32 : ay + 16;
  ctx.fillStyle = 'rgba(4, 12, 28, 0.88)';
  ctx.strokeStyle = wp.color;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.roundRect(lx, ly, tw, 22, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, lx + tw / 2, ly + 11);
  ctx.restore();
}

function isMonsterInsidePreview(m: SimMonster, p: SkillAimPreview): boolean {
  if (m.isDummy && p.slot !== 'system' && p.shape === 'aoe_self') return true;
  if (p.shape === 'aoe_cursor') {
    return Math.hypot(m.x - p.targetX, m.y - p.targetY) <= p.radius + m.radius;
  }
  if (p.shape === 'aoe_self') {
    return Math.hypot(m.x - p.originX, m.y - p.originY) <= p.radius + m.radius;
  }
  if (p.shape === 'triple_aoe' && p.tripleCenters) {
    return p.tripleCenters.some((c) => Math.hypot(m.x - c.x, m.y - c.y) <= p.radius + m.radius);
  }
  if (p.shape === 'dash_aoe') {
    if (Math.hypot(m.x - p.targetX, m.y - p.targetY) <= p.radius + m.radius) return true;
    // Also check corridor
    return pointToSegmentDist(m.x, m.y, p.originX, p.originY, p.targetX, p.targetY) <= 22 + m.radius;
  }
  if (p.shape === 'cone' || p.shape === 'beam') {
    const dx = m.x - p.originX;
    const dy = m.y - p.originY;
    const dist = Math.hypot(dx, dy);
    if (dist > p.range + m.radius) return false;
    let diff = Math.atan2(dy, dx) - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.abs(diff) <= (p.halfAngle ?? 0.35) || dist < 34;
  }
  if (p.shape === 'lines') {
    const angles = p.lineAngles ?? [p.angle];
    return angles.some((ang) => {
      const ex = p.originX + Math.cos(ang) * p.range;
      const ey = p.originY + Math.sin(ang) * p.range;
      return pointToSegmentDist(m.x, m.y, p.originX, p.originY, ex, ey) <= m.radius + 14;
    });
  }
  return false;
}

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - x1, py - y1);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - x2, py - y2);
  const b = c1 / c2;
  return Math.hypot(px - (x1 + b * vx), py - (y1 + b * vy));
}

function drawSkillAimPreview(
  ctx: CanvasRenderingContext2D,
  p: SkillAimPreview,
  monsters: SimMonster[],
  now: number
) {
  const strokeCol = p.canCast ? p.color : '#f43f5e';
  const fillCol = p.canCast ? `${p.color}28` : 'rgba(244, 63, 94, 0.16)';
  const dashOffset = -(now * 0.04) % 24;

  ctx.save();

  if (p.shape === 'cone') {
    const half = p.halfAngle ?? 1.5;
    ctx.beginPath();
    ctx.moveTo(p.originX, p.originY);
    ctx.arc(p.originX, p.originY, p.range, p.angle - half, p.angle + half);
    ctx.closePath();
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = strokeCol;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = dashOffset;
    ctx.stroke();
  } else if (p.shape === 'beam') {
    const beamHalfW = Math.max(22, p.range * Math.tan(p.halfAngle ?? 0.25));
    ctx.save();
    ctx.translate(p.originX, p.originY);
    ctx.rotate(p.angle);
    ctx.fillStyle = fillCol;
    ctx.fillRect(0, -beamHalfW * 0.35, p.range, beamHalfW * 0.7);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = dashOffset;
    ctx.strokeRect(0, -beamHalfW * 0.35, p.range, beamHalfW * 0.7);
    ctx.restore();
  } else if (p.shape === 'lines') {
    const angles = p.lineAngles ?? [p.angle];
    for (const ang of angles) {
      const ex = p.originX + Math.cos(ang) * p.range;
      const ey = p.originY + Math.sin(ang) * p.range;
      ctx.beginPath();
      ctx.moveTo(p.originX, p.originY);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 8;
      ctx.globalAlpha = 0.25;
      ctx.stroke();

      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = dashOffset;
      ctx.stroke();

      // Arrow tip
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(ex, ey, 5, 0, Math.PI * 2);
      ctx.fillStyle = strokeCol;
      ctx.fill();
    }
  } else if (p.shape === 'aoe_cursor') {
    // Cast range boundary ring around player
    ctx.beginPath();
    ctx.arc(p.originX, p.originY, p.range, 0, Math.PI * 2);
    ctx.strokeStyle = `${strokeCol}55`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 8]);
    ctx.stroke();

    // Target AoE blast circle
    ctx.beginPath();
    ctx.arc(p.targetX, p.targetY, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = dashOffset;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = strokeCol;
    ctx.stroke();

    // Center crosshair
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(p.targetX - 10, p.targetY);
    ctx.lineTo(p.targetX + 10, p.targetY);
    ctx.moveTo(p.targetX, p.targetY - 10);
    ctx.lineTo(p.targetX, p.targetY + 10);
    ctx.stroke();
  } else if (p.shape === 'aoe_self') {
    ctx.beginPath();
    ctx.arc(p.originX, p.originY, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = strokeCol;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = dashOffset;
    ctx.stroke();
  } else if (p.shape === 'dash_aoe') {
    // Dash path
    ctx.beginPath();
    ctx.moveTo(p.originX, p.originY);
    ctx.lineTo(p.targetX, p.targetY);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 16;
    ctx.globalAlpha = 0.22;
    ctx.stroke();

    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 6]);
    ctx.lineDashOffset = dashOffset;
    ctx.stroke();

    // Landing AoE ring
    ctx.beginPath();
    ctx.arc(p.targetX, p.targetY, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.stroke();
  } else if (p.shape === 'triple_aoe' && p.tripleCenters) {
    for (const c of p.tripleCenters) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = strokeCol;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = dashOffset;
      ctx.stroke();
    }
  }

  // Highlight targets inside Hitbox Preview with holographic [LOCK] brackets
  ctx.setLineDash([]);
  for (const m of monsters) {
    if (isMonsterInsidePreview(m, p)) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(now * 0.004);
      ctx.strokeStyle = p.canCast ? '#fde047' : '#f43f5e';
      ctx.lineWidth = 2.2;
      const lr = m.radius + 9;
      ctx.beginPath();
      ctx.arc(0, 0, lr, 0, Math.PI * 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, lr, Math.PI * 0.5, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, lr, Math.PI, Math.PI * 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, lr, Math.PI * 1.5, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Aim floating label near target
  const labelX = p.shape === 'aoe_self' ? p.originX : p.targetX;
  const labelY = (p.shape === 'aoe_self' ? p.originY - p.radius : p.targetY) - 18;
  ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  const text = p.canCast ? `🎯 ${p.label} (Thả để tung)` : `⏳ ${p.reason ?? 'Chưa sẵn sàng'}`;
  const tw = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(labelX - tw / 2, labelY - 11, tw, 20);
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(labelX - tw / 2, labelY - 11, tw, 20);
  ctx.fillStyle = p.canCast ? '#e0f2fe' : '#fda4af';
  ctx.fillText(text, labelX, labelY + 3);

  ctx.restore();
}

function drawCultivator(
  _ctx: CanvasRenderingContext2D,
  _x: number,
  _y: number
) {
  // Retained unused stub not needed; drawAnimatedCultivator handles all rendering
}
void drawCultivator;

export function drawMinimap(ctx: CanvasRenderingContext2D, w: number, h: number, snap: RenderSnapshot) {
  const isCompact = w < 768;
  const radius = isCompact ? 46 : 64;
  const isOpenWorld = Boolean(ZONES[snap.zone]?.isOpenWorld);
  const hasMap = !isOpenWorld || Boolean(snap.char.unlockedMaps?.includes(snap.zone));
  const cx = isCompact ? w - radius - 14 : w - radius - 22;
  const cy = isCompact ? 56 + radius : h - radius - (hasMap ? 22 : 34);
  const viewWorldRadius = snap.zone === 'hub' ? 1200 : 1550;
  const scale = radius / viewWorldRadius;

  const toMini = (wx: number, wy: number) => ({
    x: cx + (wx - snap.playerX) * scale,
    y: cy + (wy - snap.playerY) * scale,
  });

  ctx.save();
  // Soft drop shadow behind circular compass
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.arc(cx, cy + 2, radius + 3, 0, Math.PI * 2);
  ctx.fill();

  // Warm Obsidian circular backdrop
  const bgGrad = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius);
  bgGrad.addColorStop(0, '#1e1b18');
  bgGrad.addColorStop(1, '#12110f');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Clip map layers inside compass glass
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 1, 0, Math.PI * 2);
  ctx.clip();

  // Map playable bounds backdrop
  const tl = toMini(0, 0);
  ctx.strokeStyle = 'rgba(212, 168, 83, 0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(tl.x, tl.y, snap.layout.width * scale, snap.layout.height * scale);

  // Subtle range ring & crosshairs
  ctx.strokeStyle = 'rgba(212, 168, 83, 0.08)';
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.5, 0, Math.PI * 2);
  ctx.moveTo(cx - radius, cy);
  ctx.lineTo(cx + radius, cy);
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx, cy + radius);
  ctx.stroke();

  if (snap.layout.biomePatches) {
    for (const bp of snap.layout.biomePatches) {
      const p = toMini(bp.x, bp.y);
      ctx.fillStyle = bp.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(3.5, bp.radius * scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Winding Roads on minimap
  if (snap.layout.roads) {
    ctx.strokeStyle = 'rgba(214, 203, 184, 0.34)';
    ctx.lineWidth = 1.6;
    for (const rd of snap.layout.roads) {
      if (rd.points.length < 2) continue;
      const p0 = toMini(rd.points[0].x, rd.points[0].y);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < rd.points.length; i++) {
        const pi = toMini(rd.points[i].x, rd.points[i].y);
        ctx.lineTo(pi.x, pi.y);
      }
      ctx.stroke();
    }
  }

  // Hub NPC Stations
  if (snap.zone === 'hub') {
    for (const st of HUB_STATIONS) {
      if (st.id === 'dummy') continue;
      const p = toMini(st.x, st.y);
      ctx.fillStyle = st.color || '#d4a853';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Settlements on minimap (visible if hasMap OR discovered)
  if (snap.layout.settlements) {
    const disc = new Set(snap.char.discoveredSettlements ?? []);
    for (const st of snap.layout.settlements) {
      if (!hasMap && st.tier !== 'capital' && !disc.has(st.id)) continue;
      const p = toMini(st.x, st.y);
      ctx.fillStyle = st.tier === 'capital' ? 'rgba(76, 195, 138, 0.32)' : 'rgba(212, 168, 83, 0.28)';
      ctx.strokeStyle = st.tier === 'capital' ? '#4cc38a' : '#d4a853';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, st.tier === 'capital' ? 6 : st.tier === 'town' ? 4.2 : 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  if (snap.layout.worldPortals) {
    for (const wp of snap.layout.worldPortals) {
      if (!hasMap && Math.hypot(wp.x - snap.playerX, wp.y - snap.playerY) > 1300) continue;
      const p = toMini(wp.x, wp.y);
      ctx.fillStyle = wp.color;
      ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
    }
  }

  if (snap.char.activeTreasureMarker && snap.char.activeTreasureMarker.zone === snap.zone) {
    const p = toMini(snap.char.activeTreasureMarker.x, snap.char.activeTreasureMarker.y);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#d4a853';
  for (const sh of snap.layout.shrines) {
    if (!sh.used) {
      if (!hasMap && Math.hypot(sh.x - snap.playerX, sh.y - snap.playerY) > 1100) continue;
      const p = toMini(sh.x, sh.y);
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
  }

  for (const m of snap.monsters) {
    if (!hasMap && Math.hypot(m.x - snap.playerX, m.y - snap.playerY) > 1100) continue;
    const p = toMini(m.x, m.y);
    ctx.fillStyle = m.isBoss ? '#fde047' : '#e5484d';
    const sz = m.isBoss ? 4.8 : 2.4;
    ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
  }

  if (snap.worldCities) {
    for (const c of snap.worldCities) {
      if (c.isAutonomous || c.zone !== snap.zone) continue;
      const p = toMini(c.x, c.y);
      ctx.fillStyle = '#d4a853';
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
  }

  if (snap.worldTombstones) {
    for (const tb of snap.worldTombstones) {
      if (tb.zone !== snap.zone) continue;
      const p = toMini(tb.x, tb.y);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(p.x - 1.8, p.y - 1.8, 3.6, 3.6);
    }
  }

  if (snap.caravanPos) {
    const p = toMini(snap.caravanPos.targetX, snap.caravanPos.targetY);
    ctx.fillStyle = '#4cc38a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fog-of-War dusk mask outside explored local sight when zone map isn't purchased
  if (!hasMap) {
    const visionR = 1100 * scale;
    ctx.save();
    ctx.fillStyle = 'rgba(14, 13, 12, 0.72)';
    ctx.beginPath();
    ctx.rect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.arc(cx, cy, Math.max(18, visionR), 0, Math.PI * 2, true);
    ctx.fill();
    ctx.restore();
  }

  // Helper to draw beacons clamped cleanly onto the compass perimeter when out of radar range
  const drawRimOrDot = (wx: number, wy: number, fill: string, stroke: string, rDot: number) => {
    const dx = (wx - snap.playerX) * scale;
    const dy = (wy - snap.playerY) * scale;
    const dist = Math.hypot(dx, dy);
    const maxR = radius - 6;
    const clamped = dist > maxR ? maxR / dist : 1;
    const px = cx + dx * clamped;
    const py = cy + dy * clamped;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(px, py, rDot, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };

  if (snap.worldEvent && !snap.worldEvent.claimedByCharId && snap.worldEvent.zone === snap.zone) {
    drawRimOrDot(snap.worldEvent.x, snap.worldEvent.y, '#fde047', '#e5484d', 4.5);
  }

  if (snap.worldBoss && snap.worldBoss.active && snap.worldBoss.zone === snap.zone) {
    drawRimOrDot(snap.worldBoss.x, snap.worldBoss.y, '#e5484d', '#fde047', 4.8);
  }

  if (snap.questWaypoint) {
    drawRimOrDot(snap.questWaypoint.x, snap.questWaypoint.y, snap.questWaypoint.color, '#efe9de', 4.2);
  }

  // Directional gold player chevron at center
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(snap.aimAngle || 0);
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#12110f';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(6.5, 0);
  ctx.lineTo(-4.2, 4.2);
  ctx.lineTo(-2.2, 0);
  ctx.lineTo(-4.2, -4.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // Gilded double compass bezel & cardinal ticks
  ctx.save();
  ctx.strokeStyle = hasMap ? 'rgba(212, 168, 83, 0.72)' : 'rgba(212, 168, 83, 0.45)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(239, 233, 222, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 3, 0, Math.PI * 2);
  ctx.stroke();

  const cardinals: Array<[string, number, number]> = [
    ['B', cx, cy - radius + 1],
    ['N', cx, cy + radius + 5],
    ['Đ', cx + radius + 4, cy + 3],
    ['T', cx - radius - 4, cy + 3],
  ];
  ctx.font = '700 8.5px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  for (const [lbl, lx, ly] of cardinals) {
    ctx.fillStyle = lbl === 'B' ? '#fde047' : '#d6cbb8';
    ctx.fillText(lbl, lx, ly);
  }

  if (!hasMap) {
    const labelW = isCompact ? 104 : 124;
    const lx = cx - labelW / 2;
    const ly = cy + radius + 9;
    ctx.fillStyle = 'rgba(18, 17, 15, 0.92)';
    ctx.strokeStyle = 'rgba(212, 168, 83, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(lx, ly, labelW, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.font = '600 9px "Be Vietnam Pro", sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('Chưa có Bản Đồ [M]', cx, ly + 10.5);
  }
  ctx.restore();
}
