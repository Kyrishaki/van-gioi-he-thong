import type { ZoneId } from '../../../shared/types';

export interface VfxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
  shape: 'circle' | 'spark' | 'diamond' | 'smoke';
  glow?: boolean;
  rotation?: number;
  rotSpeed?: number;
}

export interface VfxShockwave {
  x: number;
  y: number;
  startRadius: number;
  endRadius: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

export interface VfxLightning {
  points: Array<{ x: number; y: number }>;
  color: string;
  width: number;
  life: number;
  maxLife: number;
}

export interface VfxDecal {
  x: number;
  y: number;
  radius: number;
  kind: 'scorch' | 'frost' | 'poison' | 'rune';
  color: string;
  life: number;
  maxLife: number;
  rotation: number;
}

export interface VfxAfterimage {
  x: number;
  y: number;
  aimAngle: number;
  cloakColor: string;
  auraColor: string;
  walkPhase: number;
  life: number;
  maxLife: number;
}

const MAX_PARTICLES = 420;
const MAX_SHOCKWAVES = 40;
const MAX_LIGHTNING = 24;
const MAX_DECALS = 28;
const MAX_AFTERIMAGES = 18;

export class VfxSystem {
  private particles: VfxParticle[] = [];
  private shockwaves: VfxShockwave[] = [];
  private lightnings: VfxLightning[] = [];
  private decals: VfxDecal[] = [];
  private afterimages: VfxAfterimage[] = [];

  private shakeTime = 0;
  private shakeDuration = 0;
  private shakeIntensity = 0;
  private ambientAccum = 0;

  public clear() {
    this.particles = [];
    this.shockwaves = [];
    this.lightnings = [];
    this.decals = [];
    this.afterimages = [];
    this.shakeTime = 0;
  }

  public triggerShake(intensity: number, duration = 0.2) {
    if (intensity >= this.shakeIntensity || this.shakeTime <= 0) {
      this.shakeIntensity = Math.min(18, intensity);
      this.shakeDuration = duration;
      this.shakeTime = duration;
    }
  }

  public getShakeOffset(): { x: number; y: number } {
    if (this.shakeTime <= 0 || this.shakeDuration <= 0) return { x: 0, y: 0 };
    const ratio = this.shakeTime / this.shakeDuration;
    const amp = this.shakeIntensity * ratio;
    return {
      x: (Math.random() - 0.5) * 2 * amp,
      y: (Math.random() - 0.5) * 2 * amp,
    };
  }

  public getParticles(): readonly VfxParticle[] {
    return this.particles;
  }

  public getShockwaves(): readonly VfxShockwave[] {
    return this.shockwaves;
  }

  public getLightnings(): readonly VfxLightning[] {
    return this.lightnings;
  }

  public getDecals(): readonly VfxDecal[] {
    return this.decals;
  }

  public getAfterimages(): readonly VfxAfterimage[] {
    return this.afterimages;
  }

  private pushParticle(p: VfxParticle) {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  private pushShockwave(s: VfxShockwave) {
    if (this.shockwaves.length >= MAX_SHOCKWAVES) {
      this.shockwaves.shift();
    }
    this.shockwaves.push(s);
  }

  public update(dt: number) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    const nextParticles: VfxParticle[] = [];
    for (const p of this.particles) {
      p.life -= dt;
      if (p.life <= 0) continue;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.rotation !== undefined && p.rotSpeed !== undefined) {
        p.rotation += p.rotSpeed * dt;
      }
      nextParticles.push(p);
    }
    this.particles = nextParticles;

    this.shockwaves = this.shockwaves.filter((s) => {
      s.life -= dt;
      return s.life > 0;
    });

    this.lightnings = this.lightnings.filter((l) => {
      l.life -= dt;
      return l.life > 0;
    });

    this.decals = this.decals.filter((d) => {
      d.life -= dt;
      return d.life > 0;
    });

    this.afterimages = this.afterimages.filter((a) => {
      a.life -= dt;
      return a.life > 0;
    });
  }

  public emitHitSparks(x: number, y: number, color: string, isCrit: boolean, dirAngle: number) {
    const count = isCrit ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const ang = dirAngle + (Math.random() - 0.5) * (isCrit ? 2.4 : 1.5);
      const spd = (isCrit ? 170 : 110) + Math.random() * (isCrit ? 220 : 140);
      this.pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: isCrit ? 4 + Math.random() * 4 : 2.5 + Math.random() * 2.5,
        color: i % 3 === 0 ? '#ffffff' : color,
        alpha: 1,
        life: 0.22 + Math.random() * 0.2,
        maxLife: 0.42,
        drag: 0.9,
        shape: 'spark',
        glow: true,
        rotation: ang,
      });
    }
    if (isCrit) {
      this.pushShockwave({
        x,
        y,
        startRadius: 8,
        endRadius: 56,
        color: '#fde047',
        lineWidth: 3,
        life: 0.22,
        maxLife: 0.22,
      });
    }
  }

  public emitSlashBurst(x: number, y: number, angle: number, radius: number, color: string) {
    for (let i = 0; i < 14; i++) {
      const a = angle - 0.72 + (i / 13) * 1.44;
      const r = radius * (0.72 + Math.random() * 0.28);
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      const tangent = a + Math.PI / 2;
      const spd = 70 + Math.random() * 90;
      this.pushParticle({
        x: px,
        y: py,
        vx: Math.cos(tangent) * spd + Math.cos(a) * 40,
        vy: Math.sin(tangent) * spd + Math.sin(a) * 40,
        size: 3 + Math.random() * 3,
        color: i % 4 === 0 ? '#ffffff' : color,
        alpha: 0.95,
        life: 0.24 + Math.random() * 0.14,
        maxLife: 0.38,
        drag: 0.92,
        shape: i % 2 === 0 ? 'spark' : 'diamond',
        glow: true,
        rotation: tangent,
      });
    }
  }

  public emitExplosion(
    x: number,
    y: number,
    radius: number,
    color: string,
    status?: 'burn' | 'slow' | 'poison' | 'stun' | 'bleed'
  ) {
    this.pushShockwave({
      x,
      y,
      startRadius: 12,
      endRadius: radius,
      color,
      lineWidth: 4.5,
      life: 0.36,
      maxLife: 0.36,
    });
    this.pushShockwave({
      x,
      y,
      startRadius: 6,
      endRadius: radius * 0.65,
      color: '#ffffff',
      lineWidth: 2,
      life: 0.24,
      maxLife: 0.24,
    });

    const count = Math.min(34, Math.max(14, Math.round(radius / 5.5)));
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 80 + Math.random() * (radius * 2.1);
      const isSmoke = i % 4 === 0;
      this.pushParticle({
        x: x + Math.cos(ang) * 8,
        y: y + Math.sin(ang) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: isSmoke ? 10 + Math.random() * 12 : 3 + Math.random() * 4.5,
        color: isSmoke ? '#1e293b' : i % 3 === 0 ? '#ffffff' : color,
        alpha: isSmoke ? 0.45 : 0.95,
        life: isSmoke ? 0.55 + Math.random() * 0.3 : 0.32 + Math.random() * 0.26,
        maxLife: 0.85,
        drag: isSmoke ? 0.93 : 0.91,
        shape: isSmoke ? 'smoke' : i % 2 === 0 ? 'spark' : 'diamond',
        glow: !isSmoke,
        rotation: ang,
      });
    }

    const kind: VfxDecal['kind'] =
      status === 'slow' ? 'frost' : status === 'poison' ? 'poison' : status === 'stun' ? 'rune' : 'scorch';
    if (this.decals.length >= MAX_DECALS) this.decals.shift();
    this.decals.push({
      x,
      y,
      radius: Math.min(95, radius * 0.6),
      kind,
      color,
      life: 4.5,
      maxLife: 4.5,
      rotation: Math.random() * Math.PI * 2,
    });

    if (radius >= 110) {
      this.triggerShake(Math.min(10, radius / 22), 0.18);
    }
  }

  public emitLightningArc(x1: number, y1: number, x2: number, y2: number, color: string, width = 3) {
    if (this.lightnings.length >= MAX_LIGHTNING) this.lightnings.shift();
    const segs = 9;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const jitter = (Math.random() - 0.5) * Math.min(46, len * 0.14);
      pts.push({
        x: x1 + dx * t + nx * jitter,
        y: y1 + dy * t + ny * jitter,
      });
    }
    pts.push({ x: x2, y: y2 });

    this.lightnings.push({
      points: pts,
      color,
      width,
      life: 0.22,
      maxLife: 0.22,
    });
  }

  public emitDashBurst(x: number, y: number, angle: number, cloakColor: string, auraColor: string) {
    this.pushShockwave({
      x,
      y,
      startRadius: 10,
      endRadius: 58,
      color: auraColor,
      lineWidth: 2.5,
      life: 0.22,
      maxLife: 0.22,
    });
    for (let i = 0; i < 14; i++) {
      const back = angle + Math.PI + (Math.random() - 0.5) * 1.1;
      const spd = 90 + Math.random() * 170;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(back) * spd,
        vy: Math.sin(back) * spd,
        size: 3 + Math.random() * 3.5,
        color: i % 2 === 0 ? auraColor : cloakColor,
        alpha: 0.9,
        life: 0.26 + Math.random() * 0.16,
        maxLife: 0.42,
        drag: 0.9,
        shape: 'spark',
        glow: true,
        rotation: back,
      });
    }
  }

  public addAfterimage(
    x: number,
    y: number,
    aimAngle: number,
    cloakColor: string,
    auraColor: string,
    walkPhase: number
  ) {
    if (this.afterimages.length >= MAX_AFTERIMAGES) this.afterimages.shift();
    this.afterimages.push({
      x,
      y,
      aimAngle,
      cloakColor,
      auraColor,
      walkPhase,
      life: 0.26,
      maxLife: 0.26,
    });
  }

  public emitProjectileTrail(x: number, y: number, color: string, radius: number) {
    this.pushParticle({
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 4,
      vx: (Math.random() - 0.5) * 24,
      vy: (Math.random() - 0.5) * 24,
      size: Math.max(2, radius * 0.55),
      color,
      alpha: 0.85,
      life: 0.16,
      maxLife: 0.16,
      drag: 0.9,
      shape: 'circle',
      glow: true,
    });
  }

  public emitDeathBurst(x: number, y: number, color: string, isBoss: boolean) {
    this.pushShockwave({
      x,
      y,
      startRadius: 10,
      endRadius: isBoss ? 190 : 72,
      color: isBoss ? '#fde047' : color,
      lineWidth: isBoss ? 5 : 3,
      life: isBoss ? 0.48 : 0.28,
      maxLife: isBoss ? 0.48 : 0.28,
    });
    const count = isBoss ? 42 : 18;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * (isBoss ? 290 : 170);
      this.pushParticle({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: (isBoss ? 4 : 2.5) + Math.random() * 4,
        color: i % 4 === 0 ? '#fde047' : color,
        alpha: 1,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        drag: 0.92,
        shape: i % 2 === 0 ? 'diamond' : 'spark',
        glow: true,
        rotation: ang,
        rotSpeed: 4,
      });
    }
    if (isBoss) {
      this.triggerShake(11, 0.32);
    }
  }

  public emitLevelUpAura(x: number, y: number) {
    this.pushShockwave({
      x,
      y,
      startRadius: 18,
      endRadius: 210,
      color: '#fde047',
      lineWidth: 4,
      life: 0.55,
      maxLife: 0.55,
    });
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      this.pushParticle({
        x: x + Math.cos(ang) * 20,
        y: y + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 140,
        vy: Math.sin(ang) * 140 - 70,
        size: 4 + Math.random() * 3,
        color: i % 2 === 0 ? '#fde047' : '#22d3ee',
        alpha: 1,
        life: 0.65,
        maxLife: 0.65,
        drag: 0.94,
        shape: 'diamond',
        glow: true,
        rotation: ang,
        rotSpeed: 5,
      });
    }
    this.triggerShake(6, 0.22);
  }

  public emitAmbient(zone: ZoneId, camX: number, camY: number, viewW: number, viewH: number, dt: number) {
    this.ambientAccum += dt;
    if (this.ambientAccum < 0.08) return;
    this.ambientAccum = 0;
    if (this.particles.length > MAX_PARTICLES - 60) return;

    const x = camX + Math.random() * viewW;
    const y = camY + Math.random() * viewH;

    if (zone === 'volcano') {
      this.pushParticle({
        x,
        y,
        vx: (Math.random() - 0.5) * 18,
        vy: -35 - Math.random() * 35,
        size: 2 + Math.random() * 2.5,
        color: Math.random() < 0.5 ? '#fb923c' : '#fde047',
        alpha: 0.75,
        life: 1.4,
        maxLife: 1.4,
        drag: 0.99,
        shape: 'circle',
        glow: true,
      });
    } else if (zone === 'glacier' || zone === 'deep_ocean') {
      this.pushParticle({
        x,
        y,
        vx: -12 + Math.random() * 24,
        vy: 18 + Math.random() * 22,
        size: 2 + Math.random() * 2.5,
        color: zone === 'glacier' ? '#bae6fd' : '#67e8f9',
        alpha: 0.65,
        life: 1.6,
        maxLife: 1.6,
        drag: 0.99,
        shape: 'circle',
        glow: true,
      });
    } else if (zone === 'thunder_plains' || zone === 'sky_islands' || zone === 'chaos_abyss' || zone === 'rift') {
      this.pushParticle({
        x,
        y,
        vx: (Math.random() - 0.5) * 26,
        vy: (Math.random() - 0.5) * 26,
        size: 2.2 + Math.random() * 2.5,
        color: zone === 'chaos_abyss' ? '#f43f5e' : zone === 'thunder_plains' ? '#a5b4fc' : '#c084fc',
        alpha: 0.75,
        life: 1.2,
        maxLife: 1.2,
        drag: 0.98,
        shape: 'diamond',
        glow: true,
        rotation: Math.random() * Math.PI,
        rotSpeed: 2,
      });
    } else if (zone === 'forest' || zone === 'open_world' || zone === 'poison_swamp') {
      this.pushParticle({
        x,
        y,
        vx: (Math.random() - 0.5) * 16,
        vy: -14 - Math.random() * 14,
        size: 2 + Math.random() * 2,
        color: zone === 'poison_swamp' ? '#a3e635' : '#4ade80',
        alpha: 0.55,
        life: 1.5,
        maxLife: 1.5,
        drag: 0.99,
        shape: 'circle',
        glow: true,
      });
    }
  }

  public renderGroundDecals(
    ctx: CanvasRenderingContext2D,
    viewLeft: number,
    viewRight: number,
    viewTop: number,
    viewBottom: number
  ) {
    for (const d of this.decals) {
      if (
        d.x + d.radius < viewLeft ||
        d.x - d.radius > viewRight ||
        d.y + d.radius < viewTop ||
        d.y - d.radius > viewBottom
      ) {
        continue;
      }
      const alpha = Math.min(0.45, (d.life / d.maxLife) * 0.5);
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rotation);
      ctx.globalAlpha = alpha;

      if (d.kind === 'rune') {
        ctx.strokeStyle = d.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(-d.radius * 0.65, -d.radius * 0.65, d.radius * 1.3, d.radius * 1.3);
      } else {
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, d.radius);
        grad.addColorStop(
          0,
          d.kind === 'frost'
            ? 'rgba(56, 189, 248, 0.5)'
            : d.kind === 'poison'
              ? 'rgba(163, 230, 53, 0.5)'
              : 'rgba(15, 23, 42, 0.7)'
        );
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, d.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  public renderAfterimages(ctx: CanvasRenderingContext2D) {
    for (const a of this.afterimages) {
      const ratio = a.life / a.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * 0.45;
      ctx.translate(a.x, a.y);

      // Ghost cloak + core silhouette
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fillStyle = a.auraColor;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fillStyle = a.cloakColor;
      ctx.fill();
      ctx.restore();
    }
  }

  public renderOverlays(
    ctx: CanvasRenderingContext2D,
    viewLeft: number,
    viewRight: number,
    viewTop: number,
    viewBottom: number
  ) {
    // Shockwaves
    for (const s of this.shockwaves) {
      const prog = 1 - s.life / s.maxLife;
      const r = s.startRadius + (s.endRadius - s.startRadius) * (1 - Math.pow(1 - prog, 2));
      if (s.x + r < viewLeft || s.x - r > viewRight || s.y + r < viewTop || s.y - r > viewBottom) {
        continue;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, (s.life / s.maxLife) * 0.85);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(1, s.lineWidth * (1 - prog * 0.65));
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      if (p.x < viewLeft || p.x > viewRight || p.y < viewTop || p.y > viewBottom) continue;
      const alpha = Math.max(0, (p.life / p.maxLife) * p.alpha);
      ctx.save();
      if (p.glow) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.shape === 'spark') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation ?? Math.atan2(p.vy, p.vx));
        ctx.fillRect(-p.size * 1.4, -p.size * 0.38, p.size * 2.8, p.size * 0.76);
      } else if (p.shape === 'diamond') {
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation ?? 0) + Math.PI / 4);
        ctx.fillRect(-p.size * 0.7, -p.size * 0.7, p.size * 1.4, p.size * 1.4);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Lightning arcs
    for (const l of this.lightnings) {
      const alpha = Math.max(0, l.life / l.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.beginPath();
      l.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = l.color;
      ctx.lineWidth = l.width * 2.4;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, l.width * 0.75);
      ctx.stroke();
      ctx.restore();
    }
  }
}
