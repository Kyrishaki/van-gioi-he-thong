import type { RankTier, WeaponStyle, ZoneId } from '../../../shared/types';
import { RANK_META } from '../../../shared/ranks';
import { RARITY_COLOR } from '../../../shared/stats';
import type { ObstacleRect } from './ProceduralMap';

export interface CultivatorDrawOpts {
  x: number;
  y: number;
  aimAngle: number;
  cloakColor: string;
  auraColor: string;
  name: string;
  sub: string;
  hpRatio: number;
  shielded: boolean;
  walkPhase?: number;
  isMoving?: boolean;
  weaponStyle?: WeaponStyle;
  attackSwing?: number;
  now?: number;
  isPlayer?: boolean;
}

export interface MonsterDrawInput {
  speciesId: string;
  name: string;
  level: number;
  rank: RankTier;
  isBoss: boolean;
  isElite: boolean;
  isDummy?: boolean;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  color: string;
  captureBaseRate: number;
  chargeTelegraph: number;
  chargeAngle: number;
  burnUntil: number;
  slowUntil: number;
  poisonUntil: number;
  stunUntil: number;
  bleedUntil: number;
  hitFlash: number;
}

export interface AllyDrawInput {
  kind: 'pet' | 'undead' | 'turret' | 'clone';
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  color: string;
}

export function drawAnimatedCultivator(ctx: CanvasRenderingContext2D, opts: CultivatorDrawOpts) {
  const {
    x,
    y,
    aimAngle,
    cloakColor,
    auraColor,
    name,
    sub,
    hpRatio,
    shielded,
    walkPhase = 0,
    isMoving = false,
    weaponStyle = 'melee',
    attackSwing = 0,
    now = Date.now(),
    isPlayer = false,
  } = opts;

  const bob = isMoving ? Math.sin(walkPhase * 2) * 2.2 : Math.sin(now * 0.004) * 1.1;
  const stride = isMoving ? Math.sin(walkPhase) * 5.5 : 0;

  ctx.save();

  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.beginPath();
  ctx.ellipse(x, y + 17, 15, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotating Qi / System rune ring under player's feet
  if (isPlayer) {
    ctx.save();
    ctx.translate(x, y + 11);
    ctx.rotate(now * 0.0014);
    ctx.strokeStyle = `${auraColor}66`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.strokeStyle = `${auraColor}55`;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // Hexagonal Energy Shield
  if (shielded) {
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(now * 0.0022);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 29;
      const py = Math.sin(a) * 29;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#fde047';
    ctx.stroke();
    ctx.restore();
  }

  // Fluttering cloak behind character (opposite aim/move)
  const backAngle = aimAngle + Math.PI;
  const flutter = Math.sin(now * 0.012 + walkPhase) * 3.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(backAngle);
  ctx.beginPath();
  ctx.moveTo(-2, -10);
  ctx.quadraticCurveTo(14, -12 + flutter * 0.5, 22 + (isMoving ? 4 : 0), -5 + flutter);
  ctx.lineTo(22 + (isMoving ? 4 : 0), 5 + flutter);
  ctx.quadraticCurveTo(14, 12 + flutter * 0.5, -2, 10);
  ctx.closePath();
  ctx.fillStyle = cloakColor;
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // Animated feet
  const perpX = Math.cos(aimAngle + Math.PI / 2);
  const perpY = Math.sin(aimAngle + Math.PI / 2);
  const fwdX = Math.cos(aimAngle);
  const fwdY = Math.sin(aimAngle);

  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x + perpX * 6 + fwdX * stride, y + 12 + perpY * 3 + fwdY * stride, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - perpX * 6 - fwdX * stride, y + 12 - perpY * 3 - fwdY * stride, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Armor / Torso
  ctx.beginPath();
  ctx.arc(x, y + bob, 14.5, 0, Math.PI * 2);
  ctx.fillStyle = cloakColor;
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = '#f8fafc';
  ctx.stroke();

  // Shoulder pauldrons
  ctx.fillStyle = '#f5b942';
  ctx.beginPath();
  ctx.arc(x + perpX * 12, y + bob + perpY * 12, 4.2, 0, Math.PI * 2);
  ctx.arc(x - perpX * 12, y + bob - perpY * 12, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Head + Glowing Cultivator Eyes facing aimAngle
  ctx.beginPath();
  ctx.arc(x, y + bob - 5, 8.8, 0, Math.PI * 2);
  ctx.fillStyle = '#fde68a';
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Hair / Crown
  ctx.beginPath();
  ctx.arc(x - fwdX * 2, y + bob - 7 - fwdY * 2, 7.5, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fillStyle = '#0f172a';
  ctx.fill();

  // Glowing eyes
  ctx.fillStyle = auraColor;
  ctx.beginPath();
  ctx.arc(x + fwdX * 4 + perpX * 2.5, y + bob - 5 + fwdY * 4 + perpY * 2.5, 1.7, 0, Math.PI * 2);
  ctx.arc(x + fwdX * 4 - perpX * 2.5, y + bob - 5 + fwdY * 4 - perpY * 2.5, 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Held Weapon + Swing Animation
  const swingOffset = attackSwing > 0 ? Math.sin(attackSwing * Math.PI) * 1.15 : 0;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(aimAngle + swingOffset);
  if (weaponStyle === 'ranged' || weaponStyle === 'beam') {
    // Spirit Staff / Jade Orb
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 8);
    ctx.lineTo(28, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(30, 4, 5 + Math.sin(now * 0.01) * 1.2, 0, Math.PI * 2);
    ctx.fillStyle = weaponStyle === 'beam' ? '#22d3ee' : '#c084fc';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (weaponStyle === 'spread') {
    // Twin Spirit Daggers
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(14, -9, 14, 3);
    ctx.fillRect(14, 6, 14, 3);
  } else {
    // Immortal Spirit Sword
    ctx.fillStyle = RARITY_COLOR.legendary;
    ctx.fillRect(12, -2, 6, 4);
    ctx.beginPath();
    ctx.moveTo(18, -3.5);
    ctx.lineTo(36, 0);
    ctx.lineTo(18, 3.5);
    ctx.closePath();
    ctx.fillStyle = attackSwing > 0 ? '#ffffff' : '#38bdf8';
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // HP Bar with sleek border
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(x - 25, y - 34, 50, 6);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(x - 24, y - 33, 48 * Math.max(0, Math.min(1, hpRatio)), 4);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 25, y - 34, 50, 6);

  // Name & Level
  ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(name, x, y - 40);
  ctx.font = '10px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(sub, x, y + 30);

  ctx.restore();
}

type MonsterArchetype = 'dummy' | 'slime' | 'dragon' | 'beast' | 'mecha' | 'undead' | 'swordsman' | 'plant_eye';

function getMonsterArchetype(speciesId: string, isBoss: boolean): MonsterArchetype {
  if (speciesId === 'dummy') return 'dummy';
  if (speciesId.includes('slime') || speciesId.includes('coc_')) return 'slime';
  if (speciesId.includes('long') || speciesId.includes('hoang') || speciesId.includes('phuong') || speciesId.includes('chim') || speciesId.includes('si')) {
    return 'dragon';
  }
  if (speciesId.includes('co_giap') || speciesId.includes('khoi_loi') || speciesId.includes('ve_si')) return 'mecha';
  if (speciesId.includes('kiem')) return 'swordsman';
  if (speciesId.includes('tang_thi') || speciesId.includes('binh') || speciesId.includes('da_xoa') || speciesId.includes('quy') || speciesId.includes('pharaoh') || speciesId.includes('ma_')) {
    return 'undead';
  }
  if (speciesId.includes('hoa') || speciesId.includes('nhan') || speciesId.includes('tinh_linh') || speciesId.includes('dien_linh') || speciesId.includes('xuc_tu')) {
    return 'plant_eye';
  }
  if (isBoss && speciesId.includes('thu')) return 'beast';
  return 'beast';
}

export function drawAnimatedMonster(
  ctx: CanvasRenderingContext2D,
  m: MonsterDrawInput,
  now: number,
  captureBonus: number,
  appraised = false
) {
  const rMeta = RANK_META[m.rank] ?? RANK_META.F;
  const archetype = getMonsterArchetype(m.speciesId, m.isBoss);
  const pulse = Math.sin(now * 0.006 + m.x * 0.02);
  const fillCol = m.hitFlash > 0 ? '#ffffff' : m.color;
  const borderCol = m.isBoss ? '#fde047' : m.isElite ? '#c084fc' : rMeta.color;

  ctx.save();

  // Charger red telegraph lane
  if (m.chargeTelegraph > 0) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.chargeAngle);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
    ctx.fillRect(0, -m.radius, 240, m.radius * 2);
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, -m.radius, 240, m.radius * 2);
    ctx.restore();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.beginPath();
  ctx.ellipse(m.x, m.y + m.radius * 0.85, m.radius * 0.9, m.radius * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boss / S / SSS rotating magic array under monster
  if (!m.isDummy && (m.rank === 'S' || m.rank === 'SSS' || m.isBoss)) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(-now * 0.0018);
    ctx.strokeStyle = `${rMeta.color}88`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, m.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(m.x, m.y);

  if (archetype === 'dummy') {
    const wobble = m.hitFlash > 0 ? (Math.random() - 0.5) * 0.22 : 0;
    ctx.rotate(wobble);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-10, -24, 20, 44);
    ctx.fillRect(-22, -10, 44, 10);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -24, 20, 44);
    ctx.beginPath();
    ctx.arc(0, -10, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
  } else if (archetype === 'slime') {
    const sx = 1 + pulse * 0.12;
    const sy = 1 - pulse * 0.12;
    ctx.scale(sx, sy);
    ctx.beginPath();
    ctx.arc(0, 2, m.radius, Math.PI, 0);
    ctx.quadraticCurveTo(m.radius, m.radius * 0.9, 0, m.radius * 0.85);
    ctx.quadraticCurveTo(-m.radius, m.radius * 0.9, -m.radius, 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = borderCol;
    ctx.stroke();
    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-m.radius * 0.3, 0, 3, 0, Math.PI * 2);
    ctx.arc(m.radius * 0.3, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (archetype === 'dragon') {
    const flap = Math.sin(now * 0.012 + m.x) * 0.35;
    // Left & Right Wings
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(flap);
      ctx.beginPath();
      ctx.moveTo(m.radius * 0.3, -4);
      ctx.lineTo(m.radius * 1.45, -m.radius * 0.75);
      ctx.lineTo(m.radius * 1.15, m.radius * 0.35);
      ctx.closePath();
      ctx.fillStyle = `${fillCol}cc`;
      ctx.fill();
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
    // Core body
    ctx.beginPath();
    ctx.arc(0, pulse * 2.5, m.radius * 0.88, 0, Math.PI * 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = borderCol;
    ctx.stroke();
    // Horns + fierce eyes
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(-m.radius * 0.3, -m.radius * 0.6);
    ctx.lineTo(-m.radius * 0.55, -m.radius * 1.1);
    ctx.lineTo(-m.radius * 0.05, -m.radius * 0.75);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(m.radius * 0.3, -m.radius * 0.6);
    ctx.lineTo(m.radius * 0.55, -m.radius * 1.1);
    ctx.lineTo(m.radius * 0.05, -m.radius * 0.75);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-m.radius * 0.28, -2, 3.2, 0, Math.PI * 2);
    ctx.arc(m.radius * 0.28, -2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (archetype === 'mecha') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const r = m.radius * (i % 2 === 0 ? 1.0 : 0.9);
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = borderCol;
    ctx.stroke();
    // Visor
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-m.radius * 0.55, -4, m.radius * 1.1, 6);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 6, 4 + pulse, 0, Math.PI * 2);
    ctx.fill();
  } else if (archetype === 'swordsman') {
    // Floating spirit swords orbiting
    for (let i = 0; i < 3; i++) {
      const sa = now * 0.005 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(sa) * (m.radius + 9);
      const sy = Math.sin(sa) * (m.radius + 9);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sa + Math.PI / 2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-2, -10, 4, 20);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, pulse * 2, m.radius * 0.88, 0, Math.PI * 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = borderCol;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-m.radius * 0.35, -3, 5, 3);
    ctx.fillRect(m.radius * 0.15, -3, 5, 3);
  } else if (archetype === 'undead') {
    const hover = pulse * 3;
    ctx.beginPath();
    ctx.moveTo(0, -m.radius + hover);
    ctx.quadraticCurveTo(m.radius, -m.radius * 0.3 + hover, m.radius * 0.85, m.radius * 0.8 + hover);
    ctx.lineTo(m.radius * 0.3, m.radius * 0.55 + hover);
    ctx.lineTo(0, m.radius * 0.9 + hover);
    ctx.lineTo(-m.radius * 0.3, m.radius * 0.55 + hover);
    ctx.lineTo(-m.radius * 0.85, m.radius * 0.8 + hover);
    ctx.quadraticCurveTo(-m.radius, -m.radius * 0.3 + hover, 0, -m.radius + hover);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = borderCol;
    ctx.stroke();
    // Eerie glowing eyes
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.arc(-m.radius * 0.28, -3 + hover, 3.2, 0, Math.PI * 2);
    ctx.arc(m.radius * 0.28, -3 + hover, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (archetype === 'plant_eye') {
    const petals = 6;
    for (let i = 0; i < petals; i++) {
      const pa = (i / petals) * Math.PI * 2 + now * 0.0012;
      ctx.beginPath();
      ctx.arc(Math.cos(pa) * m.radius * 0.6, Math.sin(pa) * m.radius * 0.6, m.radius * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = `${fillCol}cc`;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, m.radius * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Central eye
    ctx.beginPath();
    ctx.arc(0, 0, m.radius * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#fde047';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pulse * 2, 0, m.radius * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
  } else {
    // Beast / Scorpion / Wolf / Bear
    ctx.beginPath();
    ctx.arc(0, pulse * 1.8, m.radius, 0, Math.PI * 2);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.lineWidth = m.isBoss ? 3 : 2;
    ctx.strokeStyle = borderCol;
    ctx.stroke();
    // Beast ears
    ctx.beginPath();
    ctx.moveTo(-m.radius * 0.7, -m.radius * 0.35);
    ctx.lineTo(-m.radius * 0.85, -m.radius * 0.95);
    ctx.lineTo(-m.radius * 0.2, -m.radius * 0.75);
    ctx.fillStyle = fillCol;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(m.radius * 0.7, -m.radius * 0.35);
    ctx.lineTo(m.radius * 0.85, -m.radius * 0.95);
    ctx.lineTo(m.radius * 0.2, -m.radius * 0.75);
    ctx.fill();
    // Glowing eyes
    ctx.fillStyle = m.isBoss ? '#fde047' : '#ef4444';
    ctx.beginPath();
    ctx.arc(-m.radius * 0.32, -2, 3.2, 0, Math.PI * 2);
    ctx.arc(m.radius * 0.32, -2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Boss Crown
  if (m.isBoss && !m.isDummy) {
    ctx.fillStyle = '#fde047';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('👑', 0, -m.radius - 26);
  }

  ctx.restore();

  // Status badges
  if (m.stunUntil > now) {
    ctx.fillStyle = '#fde047';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('💫', m.x, m.y - m.radius - 30);
  } else if (m.burnUntil > now) {
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔥', m.x + m.radius, m.y - m.radius);
  } else if (m.poisonUntil > now) {
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('☠️', m.x + m.radius, m.y - m.radius);
  }

  // HP Bar
  const hpW = m.isBoss ? 80 : 50;
  const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
  ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx.fillRect(m.x - hpW / 2, m.y - m.radius - 13, hpW, 6);
  ctx.fillStyle = m.isBoss ? '#f43f5e' : '#ef4444';
  ctx.fillRect(m.x - hpW / 2 + 1, m.y - m.radius - 12, (hpW - 2) * ratio, 4);

  ctx.font = '700 11px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = m.isDummy ? '#f1f5f9' : rMeta.color;
  ctx.textAlign = 'center';
  const captureTag =
    appraised && !m.isDummy && ratio < 0.7
      ? ` [Bắt ${Math.min(95, Math.round((m.captureBaseRate * (1.35 - ratio) + captureBonus) * 100))}%]`
      : '';
  const title = m.isDummy
    ? m.name
    : appraised
      ? `👁 [${m.rank}] Lv.${m.level} ${m.name}${captureTag}`
      : `${m.isBoss ? '👑 ' : ''}${m.name}`;
  ctx.fillText(title, m.x, m.y - m.radius - 18);

  ctx.restore();
}

export function drawAnimatedAlly(ctx: CanvasRenderingContext2D, al: AllyDrawInput, now: number) {
  const pulse = Math.sin(now * 0.008 + al.x);
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(al.x, al.y + al.radius * 0.8, al.radius * 0.8, al.radius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  if (al.kind === 'turret') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(al.x - al.radius, al.y - al.radius, al.radius * 2, al.radius * 2);
    ctx.strokeStyle = al.color;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(al.x - al.radius, al.y - al.radius, al.radius * 2, al.radius * 2);
    ctx.beginPath();
    ctx.arc(al.x, al.y, al.radius * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = al.color;
    ctx.fill();
  } else {
    const hover = pulse * 2;
    ctx.beginPath();
    ctx.arc(al.x, al.y + hover, al.radius, 0, Math.PI * 2);
    ctx.fillStyle = al.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = al.kind === 'pet' ? '#fde047' : '#e2e8f0';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(al.x - 4, al.y - 2 + hover, 2, 0, Math.PI * 2);
    ctx.arc(al.x + 4, al.y - 2 + hover, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  const ratio = Math.max(0, Math.min(1, al.hp / al.maxHp));
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(al.x - 18, al.y - al.radius - 11, 36, 4);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(al.x - 18, al.y - al.radius - 11, 36 * ratio, 4);

  ctx.font = '600 10px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'center';
  ctx.fillText(al.name, al.x, al.y - al.radius - 16);
  ctx.restore();
}

export function drawStyledObstacle(ctx: CanvasRenderingContext2D, ob: ObstacleRect, zone: ZoneId) {
  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.fillRect(ob.x + 6, ob.y + 8, ob.w, ob.h);

  // Main body
  ctx.fillStyle = ob.color;
  ctx.fillRect(ob.x, ob.y, ob.w, ob.h);

  // Top highlight face (2.5D depth)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(ob.x, ob.y, ob.w, Math.min(14, ob.h * 0.25));

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(ob.x, ob.y, ob.w, ob.h);

  // Biome accent detail
  if (zone === 'forest' || zone === 'open_world') {
    ctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
    ctx.beginPath();
    ctx.arc(ob.x + ob.w / 2, ob.y + ob.h / 2, Math.min(ob.w, ob.h) * 0.38, 0, Math.PI * 2);
    ctx.fill();
  } else if (zone === 'volcano') {
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
    ctx.beginPath();
    ctx.moveTo(ob.x + 6, ob.y + ob.h * 0.4);
    ctx.lineTo(ob.x + ob.w - 8, ob.y + ob.h * 0.65);
    ctx.stroke();
  } else if (zone === 'glacier') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.2)';
    ctx.beginPath();
    ctx.moveTo(ob.x + ob.w * 0.5, ob.y + 6);
    ctx.lineTo(ob.x + ob.w - 8, ob.y + ob.h - 8);
    ctx.lineTo(ob.x + 8, ob.y + ob.h - 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawAnimatedPortal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  icon: string,
  label: string,
  now: number
) {
  ctx.save();
  const pulseR = radius + Math.sin(now * 0.005) * 4;

  // Outer swirling rune ring
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(now * 0.0018);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner counter-rotating ring
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-now * 0.0028);
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, pulseR * 0.68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Radial core glow
  const grad = ctx.createRadialGradient(x, y, 4, x, y, pulseR);
  grad.addColorStop(0, `${color}66`);
  grad.addColorStop(1, `${color}12`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, pulseR, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon, x, y);

  ctx.font = '700 12px "Be Vietnam Pro", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(label, x, y - radius - 14);
  ctx.restore();
}
