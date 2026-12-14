import * as THREE from 'three';
import type { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { SeasonId, ZoneId } from '../../../../shared/types';
import { normalizeWorldMinutes, SEASON_META } from '../../../../shared/timeSystem';
import type { ZoneTheme3D } from './AlbionMaterials';
import {
  createFantasySkyShaderMaterial,
  createOrganicRockGeo,
  createVolumetricSunbeamMaterial,
  sharedShaderUniforms,
} from './AlbionShaders';

export type AtmosphereParticleKind = 'dust' | 'snow' | 'ember' | 'spore';
export type SeasonalParticleMode = 'sakura' | 'sun_mote' | 'firefly' | 'autumn_leaf' | 'snow' | 'ember' | 'spore';

interface SunbeamSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  offsetX: number;
  offsetZ: number;
  phase: number;
  baseScaleX: number;
  baseScaleY: number;
}

interface FloatingCitadelSlot {
  group: THREE.Group;
  baseAngle: number;
  radius: number;
  baseY: number;
  bobPhase: number;
  bobAmp: number;
  rings: THREE.Mesh[];
}

export interface FantasyAtmosphereUpdateArgs {
  worldMin: number;
  season: SeasonId;
  now: number;
  dt: number;
  camTargetX: number;
  camTargetZ: number;
  graphicsQuality: 'high' | 'medium';
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hearthLight: THREE.PointLight;
  bloomPass: UnrealBloomPass | null;
  renderer: THREE.WebGLRenderer;
  nightGlowMats: THREE.MeshStandardMaterial[];
}

const ENCLOSED_ZONES = new Set<ZoneId>([
  'dungeon',
  'rift',
  'chaos_abyss',
  'demon_realm',
  'ghost_nether',
]);

function makeCanvasTexture(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSakuraPetalTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(64, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    ctx.clearRect(0, 0, s, s);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.35);
    const grad = ctx.createRadialGradient(0, -4, 2, 0, 0, 26);
    grad.addColorStop(0, 'rgba(255, 248, 252, 1.0)');
    grad.addColorStop(0.55, 'rgba(255, 224, 238, 0.96)');
    grad.addColorStop(1, 'rgba(255, 196, 222, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.bezierCurveTo(-18, 6, -16, -16, -4, -18);
    ctx.lineTo(0, -12); // classic sakura petal notch
    ctx.lineTo(4, -18);
    ctx.bezierCurveTo(16, -16, 18, 6, 0, 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
}

function createAutumnLeafTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(64, (ctx, s) => {
    const cx = s / 2;
    const cy = s / 2;
    ctx.clearRect(0, 0, s, s);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.28);
    const grad = ctx.createLinearGradient(-16, -18, 16, 18);
    grad.addColorStop(0, 'rgba(255, 244, 214, 0.98)');
    grad.addColorStop(0.6, 'rgba(255, 220, 175, 0.95)');
    grad.addColorStop(1, 'rgba(240, 170, 120, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(6, -10);
    ctx.lineTo(18, -11);
    ctx.lineTo(11, 0);
    ctx.lineTo(16, 10);
    ctx.lineTo(3, 9);
    ctx.lineTo(0, 20);
    ctx.lineTo(-3, 9);
    ctx.lineTo(-16, 10);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-18, -11);
    ctx.lineTo(-6, -10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
}

function createMoteGlowTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(64, (ctx, s) => {
    const c = s / 2;
    const grad = ctx.createRadialGradient(c, c, 1, c, c, c);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.78)');
    grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.22)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  return makeCanvasTexture(64, (ctx, s) => {
    const c = s / 2;
    const grad = ctx.createRadialGradient(c, c, 2, c, c, c * 0.92);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.45, 'rgba(235, 248, 255, 0.82)');
    grad.addColorStop(1, 'rgba(210, 238, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
  });
}

export class FantasyAtmosphere {
  private scene: THREE.Scene;
  private envRT: THREE.WebGLRenderTarget | null = null;

  // Dynamic Celestial Sky Dome
  private skyGeo: THREE.BufferGeometry;
  private skyMat: THREE.ShaderMaterial;
  private skyDome: THREE.Mesh;

  // Distant Floating Sky Citadels & Arcane Rings
  private horizonGroup = new THREE.Group();
  private citadels: FloatingCitadelSlot[] = [];
  private citadelMat: THREE.MeshBasicMaterial;
  private citadelBeaconMat: THREE.MeshBasicMaterial;
  private arcaneRingMat: THREE.MeshBasicMaterial;
  private horizonDisposables: THREE.BufferGeometry[] = [];

  // Volumetric God-Rays (Dawn & Golden Hour)
  private sunbeamGroup = new THREE.Group();
  private sunbeamGeo: THREE.BufferGeometry;
  private sunbeams: SunbeamSlot[] = [];

  // Seasonal & Time-of-Day Particle Pool (0 per-frame allocations)
  private particleCount = 240;
  private atmoOffsets: Float32Array;
  private atmoPhases: Float32Array;
  private atmoColors: Float32Array;
  private atmoGeo: THREE.BufferGeometry;
  private atmoMat: THREE.PointsMaterial;
  private atmoPoints: THREE.Points;
  private texSakura: THREE.CanvasTexture;
  private texLeaf: THREE.CanvasTexture;
  private texMote: THREE.CanvasTexture;
  private texSnow: THREE.CanvasTexture;
  private activeParticleMode: SeasonalParticleMode | null = null;

  // Zone & Theme state
  private currentTheme: ZoneTheme3D | null = null;
  private currentZone: ZoneId = 'open_world';
  private particleKind: AtmosphereParticleKind = 'dust';
  private isEnclosedZone = false;

  // Pre-allocated scratchpads (zero GC per frame)
  private tmpColorA = new THREE.Color();
  private tmpColorB = new THREE.Color();
  private tmpColorC = new THREE.Color();
  private tmpColorD = new THREE.Color();
  private tmpColorE = new THREE.Color();
  private tmpVecA = new THREE.Vector3();
  private tmpVecB = new THREE.Vector3();

  // Diurnal & Seasonal Palettes (Ghibli / Frieren light-novel tone)
  private dawnHorizon = new THREE.Color('#f7b58d');
  private dawnZenith = new THREE.Color('#47699e');
  private sunsetHorizon = new THREE.Color('#f28b5e');
  private sunsetZenith = new THREE.Color('#35396e');
  private nightSkyColor = new THREE.Color('#101933');
  private nightZenithColor = new THREE.Color('#060a18');
  private sunriseSunColor = new THREE.Color('#ffd3a1');
  private sunsetSunColor = new THREE.Color('#ffb26b');
  private middaySunColor = new THREE.Color('#fff5dc');
  private nightMoonLightColor = new THREE.Color('#95bef5');
  private cloudDaySun = new THREE.Color('#fff9ef');
  private cloudDayShadow = new THREE.Color('#8ea8cf');
  private cloudTwilightSun = new THREE.Color('#ffd4a8');
  private cloudTwilightShadow = new THREE.Color('#6b5e87');
  private cloudNightSun = new THREE.Color('#364970');
  private cloudNightShadow = new THREE.Color('#141c33');
  private seasonTintColor = new THREE.Color('#d8f5d2');
  private sakuraPalette = [
    new THREE.Color('#fbcfe8'),
    new THREE.Color('#fdf2f8'),
    new THREE.Color('#f9a8d4'),
  ];
  private autumnPalette = [
    new THREE.Color('#fbbf24'),
    new THREE.Color('#ea580c'),
    new THREE.Color('#f59e0b'),
  ];
  private fireflyPalette = [
    new THREE.Color('#fde68a'),
    new THREE.Color('#bef264'),
    new THREE.Color('#fef08a'),
  ];
  private sunMotePalette = [
    new THREE.Color('#fffbeb'),
    new THREE.Color('#fef3c7'),
    new THREE.Color('#fde68a'),
  ];
  private snowPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#e0f2fe'),
    new THREE.Color('#dbeafe'),
  ];
  private emberPalette = [
    new THREE.Color('#fb923c'),
    new THREE.Color('#fdba74'),
    new THREE.Color('#f97316'),
  ];

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;

    // 1. Rich Fantasy PMREM IBL Environment (Sky + Warm Horizon Bounce + Sun Key + Earth Bounce)
    this.buildFantasyIBL(renderer);

    // 2. Dynamic Celestial Sky Dome
    this.skyGeo = new THREE.SphereGeometry(3100, 32, 20);
    this.skyMat = createFantasySkyShaderMaterial('#8db8d9', '#386291');
    this.skyDome = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // 3. Distant Floating Sky Citadels & Arcane Rings along Horizon
    this.citadelMat = new THREE.MeshBasicMaterial({
      color: '#5b7599',
      transparent: true,
      opacity: 0.56,
      fog: false,
      depthWrite: false,
    });
    this.citadelBeaconMat = new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.25,
      fog: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.arcaneRingMat = new THREE.MeshBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.22,
      fog: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.buildFloatingCitadels();
    this.scene.add(this.horizonGroup);

    // 4. Volumetric Dawn / Golden-Hour Sunbeams
    this.sunbeamGeo = new THREE.PlaneGeometry(170, 480, 1, 1);
    const beamOffsets: Array<[number, number, number, number]> = [
      [-320, -180, 0.0, 1.0],
      [-110, -260, 1.3, 1.15],
      [140, -190, 2.7, 0.95],
      [340, -110, 4.1, 1.05],
      [-210, 90, 5.2, 0.9],
      [190, 120, 6.4, 1.1],
    ];
    for (const [ox, oz, phase, scaleMul] of beamOffsets) {
      const mat = createVolumetricSunbeamMaterial('#ffe5ad');
      const mesh = new THREE.Mesh(this.sunbeamGeo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      this.sunbeamGroup.add(mesh);
      this.sunbeams.push({
        mesh,
        mat,
        offsetX: ox,
        offsetZ: oz,
        phase,
        baseScaleX: scaleMul,
        baseScaleY: 0.95 + (scaleMul - 1.0) * 0.6,
      });
    }
    this.sunbeamGroup.visible = false;
    this.scene.add(this.sunbeamGroup);

    // 5. Seasonal & Time-of-Day Particle System
    this.texSakura = createSakuraPetalTexture();
    this.texLeaf = createAutumnLeafTexture();
    this.texMote = createMoteGlowTexture();
    this.texSnow = createSnowflakeTexture();

    this.atmoOffsets = new Float32Array(this.particleCount * 3);
    this.atmoPhases = new Float32Array(this.particleCount);
    this.atmoColors = new Float32Array(this.particleCount * 3);
    const posBuf = new Float32Array(this.particleCount * 3);

    for (let i = 0; i < this.particleCount; i++) {
      const i3 = i * 3;
      this.atmoOffsets[i3] = (Math.random() - 0.5) * 1480;
      this.atmoOffsets[i3 + 1] = 10 + Math.random() * 255;
      this.atmoOffsets[i3 + 2] = (Math.random() - 0.5) * 1480;
      this.atmoPhases[i] = Math.random() * Math.PI * 2;
      this.atmoColors[i3] = 1;
      this.atmoColors[i3 + 1] = 0.95;
      this.atmoColors[i3 + 2] = 0.9;
    }

    this.atmoGeo = new THREE.BufferGeometry();
    this.atmoGeo.setAttribute('position', new THREE.BufferAttribute(posBuf, 3));
    this.atmoGeo.setAttribute('color', new THREE.BufferAttribute(this.atmoColors, 3));
    this.atmoMat = new THREE.PointsMaterial({
      size: 6.5,
      map: this.texMote,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.atmoPoints = new THREE.Points(this.atmoGeo, this.atmoMat);
    this.atmoPoints.frustumCulled = false;
    this.scene.add(this.atmoPoints);
  }

  private buildFantasyIBL(renderer: THREE.WebGLRenderer): void {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#6f96bd');

    const envDomeGeo = new THREE.SphereGeometry(24, 16, 10);
    const envDomeMat = new THREE.MeshBasicMaterial({ color: '#cce4ff', side: THREE.BackSide });
    const envDome = new THREE.Mesh(envDomeGeo, envDomeMat);

    const envHorizonGeo = new THREE.CylinderGeometry(20, 20, 8, 18, 1, true);
    const envHorizonMat = new THREE.MeshBasicMaterial({ color: '#ffe5c4', side: THREE.BackSide });
    const envHorizon = new THREE.Mesh(envHorizonGeo, envHorizonMat);
    envHorizon.position.y = -1;

    const envSunGeo = new THREE.SphereGeometry(3.6, 10, 10);
    const envSunMat = new THREE.MeshBasicMaterial({ color: '#fff3d1' });
    const envSun = new THREE.Mesh(envSunGeo, envSunMat);
    envSun.position.set(-11, 14, 7);

    const envCoolFillGeo = new THREE.SphereGeometry(4.5, 8, 8);
    const envCoolFillMat = new THREE.MeshBasicMaterial({ color: '#9fc5f8' });
    const envCoolFill = new THREE.Mesh(envCoolFillGeo, envCoolFillMat);
    envCoolFill.position.set(12, 9, -9);

    const envGroundGeo = new THREE.PlaneGeometry(46, 46);
    const envGroundMat = new THREE.MeshBasicMaterial({ color: '#544636', side: THREE.DoubleSide });
    const envGround = new THREE.Mesh(envGroundGeo, envGroundMat);
    envGround.rotation.x = -Math.PI / 2;
    envGround.position.y = -6.5;

    envScene.add(envDome, envHorizon, envSun, envCoolFill, envGround);
    this.envRT = pmrem.fromScene(envScene, 0.045);
    this.scene.environment = this.envRT.texture;

    envDomeGeo.dispose();
    envDomeMat.dispose();
    envHorizonGeo.dispose();
    envHorizonMat.dispose();
    envSunGeo.dispose();
    envSunMat.dispose();
    envCoolFillGeo.dispose();
    envCoolFillMat.dispose();
    envGroundGeo.dispose();
    envGroundMat.dispose();
    pmrem.dispose();
  }

  private buildFloatingCitadels(): void {
    const islandGeo = createOrganicRockGeo(1.0, 1, 709, 0.65);
    const spireGeo = new THREE.ConeGeometry(1.0, 1.0, 6);
    const towerGeo = new THREE.CylinderGeometry(0.85, 1.0, 1.0, 6);
    const beaconGeo = new THREE.SphereGeometry(1.0, 6, 6);
    const ringGeo = new THREE.TorusGeometry(1.0, 0.025, 6, 42);
    this.horizonDisposables.push(islandGeo, spireGeo, towerGeo, beaconGeo, ringGeo);

    const specs: Array<{ angle: number; radius: number; y: number; scale: number; hasRings: boolean }> = [
      { angle: -Math.PI * 0.56, radius: 2420, y: 310, scale: 1.35, hasRings: true },
      { angle: -Math.PI * 0.34, radius: 2520, y: 240, scale: 0.95, hasRings: false },
      { angle: -Math.PI * 0.78, radius: 2480, y: 260, scale: 1.05, hasRings: true },
      { angle: -Math.PI * 0.16, radius: 2560, y: 195, scale: 0.85, hasRings: false },
      { angle: Math.PI * 0.86, radius: 2540, y: 215, scale: 0.88, hasRings: false },
    ];

    for (let i = 0; i < specs.length; i++) {
      const sp = specs[i];
      const g = new THREE.Group();
      const s = sp.scale;

      // Floating island base + inverted tapered underside
      const island = new THREE.Mesh(islandGeo, this.citadelMat);
      island.scale.set(96 * s, 32 * s, 72 * s);
      g.add(island);

      const keel = new THREE.Mesh(spireGeo, this.citadelMat);
      keel.rotation.x = Math.PI;
      keel.position.y = -48 * s;
      keel.scale.set(66 * s, 86 * s, 54 * s);
      g.add(keel);

      // Citadel main keep & slender fantasy spires
      const keep = new THREE.Mesh(towerGeo, this.citadelMat);
      keep.position.set(0, 44 * s, 0);
      keep.scale.set(22 * s, 68 * s, 22 * s);
      g.add(keep);

      const mainSpire = new THREE.Mesh(spireGeo, this.citadelMat);
      mainSpire.position.set(0, 106 * s, 0);
      mainSpire.scale.set(19 * s, 66 * s, 19 * s);
      g.add(mainSpire);

      const wingOffsets: Array<[number, number, number]> = [
        [-28, 30, 10],
        [30, 26, -8],
      ];
      for (const [wx, wy, wz] of wingOffsets) {
        const subTower = new THREE.Mesh(towerGeo, this.citadelMat);
        subTower.position.set(wx * s, wy * s, wz * s);
        subTower.scale.set(11 * s, 42 * s, 11 * s);
        const subRoof = new THREE.Mesh(spireGeo, this.citadelMat);
        subRoof.position.set(wx * s, (wy + 35) * s, wz * s);
        subRoof.scale.set(12 * s, 34 * s, 12 * s);
        g.add(subTower, subRoof);
      }

      // Soft celestial beacon lantern on spire
      const beacon = new THREE.Mesh(beaconGeo, this.citadelBeaconMat);
      beacon.position.set(0, 82 * s, 0);
      beacon.scale.setScalar(6.5 * s);
      g.add(beacon);

      const rings: THREE.Mesh[] = [];
      if (sp.hasRings) {
        const r1 = new THREE.Mesh(ringGeo, this.arcaneRingMat);
        r1.position.set(0, 52 * s, 0);
        r1.scale.setScalar(135 * s);
        r1.rotation.set(Math.PI * 0.36, 0.25, 0.18);
        g.add(r1);
        rings.push(r1);

        const r2 = new THREE.Mesh(ringGeo, this.arcaneRingMat);
        r2.position.set(0, 56 * s, 0);
        r2.scale.setScalar(102 * s);
        r2.rotation.set(Math.PI * 0.44, -0.32, -0.24);
        g.add(r2);
        rings.push(r2);
      }

      this.horizonGroup.add(g);
      this.citadels.push({
        group: g,
        baseAngle: sp.angle,
        radius: sp.radius,
        baseY: sp.y,
        bobPhase: i * 1.4,
        bobAmp: 9 + i * 2.5,
        rings,
      });
    }
  }

  public setZoneTheme(theme: ZoneTheme3D, zone: ZoneId): void {
    this.currentTheme = theme;
    this.currentZone = zone;
    this.particleKind = theme.particleKind;
    this.isEnclosedZone = ENCLOSED_ZONES.has(zone);
    this.horizonGroup.visible = !this.isEnclosedZone;
    this.activeParticleMode = null;
  }

  private resolveSeasonalParticleMode(season: SeasonId, nightFactor: number): SeasonalParticleMode {
    if (this.particleKind === 'ember') return 'ember';
    if (this.particleKind === 'snow') return 'snow';
    if (this.particleKind === 'spore' && this.currentZone !== 'forest') return 'spore';

    if (season === 'winter') return 'snow';
    if (nightFactor > 0.58) return 'firefly';
    if (season === 'spring') return 'sakura';
    if (season === 'autumn') return 'autumn_leaf';
    return 'sun_mote';
  }

  private applyParticlePalette(mode: SeasonalParticleMode, themeColor: string): void {
    const colAttr = this.atmoGeo.getAttribute('color') as THREE.BufferAttribute;
    let palette: THREE.Color[];
    if (mode === 'sakura') {
      palette = this.sakuraPalette;
      this.atmoMat.map = this.texSakura;
      this.atmoMat.size = 7.4;
      this.atmoMat.blending = THREE.NormalBlending;
    } else if (mode === 'autumn_leaf') {
      palette = this.autumnPalette;
      this.atmoMat.map = this.texLeaf;
      this.atmoMat.size = 7.8;
      this.atmoMat.blending = THREE.NormalBlending;
    } else if (mode === 'firefly') {
      palette = this.fireflyPalette;
      this.atmoMat.map = this.texMote;
      this.atmoMat.size = 6.8;
      this.atmoMat.blending = THREE.AdditiveBlending;
    } else if (mode === 'snow') {
      palette = this.snowPalette;
      this.atmoMat.map = this.texSnow;
      this.atmoMat.size = 6.2;
      this.atmoMat.blending = THREE.NormalBlending;
    } else if (mode === 'ember') {
      palette = this.emberPalette;
      this.atmoMat.map = this.texMote;
      this.atmoMat.size = 6.4;
      this.atmoMat.blending = THREE.AdditiveBlending;
    } else if (mode === 'spore') {
      this.tmpColorD.set(themeColor);
      this.tmpColorE.copy(this.tmpColorD).offsetHSL(0.05, 0.05, 0.1);
      palette = [this.tmpColorD, this.tmpColorE, this.tmpColorD];
      this.atmoMat.map = this.texMote;
      this.atmoMat.size = 6.0;
      this.atmoMat.blending = THREE.AdditiveBlending;
    } else {
      palette = this.sunMotePalette;
      this.atmoMat.map = this.texMote;
      this.atmoMat.size = 5.2;
      this.atmoMat.blending = THREE.AdditiveBlending;
    }

    for (let i = 0; i < this.particleCount; i++) {
      const c = palette[i % palette.length];
      const i3 = i * 3;
      this.atmoColors[i3] = c.r;
      this.atmoColors[i3 + 1] = c.g;
      this.atmoColors[i3 + 2] = c.b;
    }
    colAttr.needsUpdate = true;
    this.atmoMat.needsUpdate = true;
  }

  public update(args: FantasyAtmosphereUpdateArgs): void {
    const theme = this.currentTheme;
    if (!theme) return;

    const {
      worldMin,
      season,
      now,
      dt,
      camTargetX,
      camTargetZ,
      graphicsQuality,
      hemiLight,
      sunLight,
      rimLight,
      hearthLight,
      bloomPass,
      renderer,
      nightGlowMats,
    } = args;

    const t = normalizeWorldMinutes(worldMin);
    const sunriseFactor = Math.max(0, 1 - Math.abs(t - 405) / 115);
    const sunsetFactor = Math.max(0, 1 - Math.abs(t - 1130) / 115);
    const twilightFactor = Math.max(sunriseFactor * 0.78, sunsetFactor);

    let dayFactor = 1;
    if (t < 465) {
      dayFactor = 0.42 + ((t - 360) / 105) * 0.58;
    } else if (t > 1080) {
      const nightProgress = Math.min(1, (t - 1080) / 175);
      dayFactor = Math.max(0.06, 1 - nightProgress * 0.94);
    }
    const nightFactor = 1 - dayFactor;

    // Smooth solar arc (06:00 East -> Noon Zenith -> 20:00 West), then moon arc
    const solarPhase = Math.max(0, Math.min(Math.PI, ((t - 360) / 840) * Math.PI));
    const sinSun = t < 1200 ? Math.sin(solarPhase) : 0.28 + Math.sin(((t - 1200) / 360) * Math.PI) * 0.22;
    const sunElev = 220 + Math.max(0, sinSun) * 480;
    const sunOrbitX = t < 1200 ? Math.cos(solarPhase) * 560 : -Math.cos(((t - 1200) / 360) * Math.PI) * 380;
    sunLight.position.set(camTargetX - sunOrbitX, sunElev, camTargetZ + 310);

    sharedShaderUniforms.uSunDir.value.set(-sunOrbitX, sunElev, 310).normalize();
    sharedShaderUniforms.uDayFactor.value = dayFactor;
    sharedShaderUniforms.uNightFactor.value = nightFactor;
    sharedShaderUniforms.uTwilightFactor.value = twilightFactor;

    // Moon direction arcs smoothly across the night sky
    const moonPhase = Math.max(0, Math.min(Math.PI, ((t - 1080) / 480) * Math.PI));
    this.tmpVecA
      .set(Math.cos(moonPhase) * 0.65, 0.25 + Math.sin(moonPhase) * 0.62, -0.58)
      .normalize();
    (this.skyMat.uniforms.uMoonDir.value as THREE.Vector3).copy(this.tmpVecA);

    // 1. Seasonal & Diurnal Sky Gradient Colors
    this.seasonTintColor.set(SEASON_META[season].tintHex);
    const twilightHorizon = sunriseFactor > sunsetFactor ? this.dawnHorizon : this.sunsetHorizon;
    const twilightZenith = sunriseFactor > sunsetFactor ? this.dawnZenith : this.sunsetZenith;

    // Horizon color
    this.tmpColorA.set(theme.skyColor).lerp(this.seasonTintColor, dayFactor * 0.16);
    this.tmpColorB.copy(this.tmpColorA).lerp(twilightHorizon, twilightFactor * 0.58);
    this.tmpColorB.lerp(this.nightSkyColor, nightFactor * 0.84);
    sharedShaderUniforms.uSkyHorizon.value.copy(this.tmpColorB);
    (this.skyMat.uniforms.uHorizonColor.value as THREE.Color).copy(this.tmpColorB);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.tmpColorB);
    }

    // Zenith color
    this.tmpColorC.set(theme.skyZenith).lerp(this.seasonTintColor, dayFactor * 0.08);
    this.tmpColorC.lerp(twilightZenith, twilightFactor * 0.5);
    this.tmpColorC.lerp(this.nightZenithColor, nightFactor * 0.88);
    sharedShaderUniforms.uSkyZenith.value.copy(this.tmpColorC);
    (this.skyMat.uniforms.uZenithColor.value as THREE.Color).copy(this.tmpColorC);

    // Mid sky color
    this.tmpColorD.copy(this.tmpColorB).lerp(this.tmpColorC, 0.46);
    (this.skyMat.uniforms.uMidColor.value as THREE.Color).copy(this.tmpColorD);

    // Sun & Cloud shader tints
    this.tmpColorE
      .copy(this.middaySunColor)
      .lerp(sunriseFactor > sunsetFactor ? this.sunriseSunColor : this.sunsetSunColor, twilightFactor * 0.85);
    (this.skyMat.uniforms.uSunColor.value as THREE.Color).copy(this.tmpColorE);

    this.tmpColorA
      .copy(this.cloudDaySun)
      .lerp(this.cloudTwilightSun, twilightFactor * 0.78)
      .lerp(this.cloudNightSun, nightFactor * 0.85);
    (this.skyMat.uniforms.uCloudSunColor.value as THREE.Color).copy(this.tmpColorA);

    this.tmpColorA
      .copy(this.cloudDayShadow)
      .lerp(this.cloudTwilightShadow, twilightFactor * 0.72)
      .lerp(this.cloudNightShadow, nightFactor * 0.86);
    (this.skyMat.uniforms.uCloudShadowColor.value as THREE.Color).copy(this.tmpColorA);
    this.skyMat.uniforms.uCloudDensity.value =
      this.isEnclosedZone ? 0.14 : season === 'winter' ? 0.56 : season === 'summer' ? 0.44 : 0.5;

    this.skyDome.position.set(camTargetX, 0, camTargetZ);

    // 2. Exponential Fog
    this.tmpColorC.set(theme.fogColor).lerp(this.seasonTintColor, dayFactor * 0.14);
    this.tmpColorC.lerp(twilightHorizon, twilightFactor * 0.36);
    this.tmpColorC.lerp(this.nightSkyColor, nightFactor * 0.78);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.tmpColorC);
      this.scene.fog.density = theme.fogDensity * (0.72 + nightFactor * 0.22);
    }

    // 3. Three-point + Hearth Lighting
    this.tmpColorA.set(theme.sunColor).lerp(
      sunriseFactor > sunsetFactor ? this.sunriseSunColor : this.sunsetSunColor,
      twilightFactor * 0.62
    );
    this.tmpColorA.lerp(this.nightMoonLightColor, nightFactor * 0.78);
    sunLight.color.copy(this.tmpColorA);
    sunLight.intensity = theme.sunIntensity * (0.24 + dayFactor * 0.84);

    hemiLight.intensity = theme.hemiIntensity * (0.42 + dayFactor * 0.56);
    rimLight.intensity = theme.rimIntensity * (0.68 + nightFactor * 0.52);
    hearthLight.intensity =
      theme.hearthIntensity * (0.85 + nightFactor * 1.48) + Math.sin(now * 0.01) * 0.08;
    hearthLight.distance = 400 + nightFactor * 260;

    // 4. PMREM IBL, ACESFilmicToneMapping Exposure, and Selective UnrealBloomPass Tuning
    this.scene.environmentIntensity = 0.15 + dayFactor * 0.34 + twilightFactor * 0.08;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94 + twilightFactor * 0.09 + nightFactor * 0.13;

    if (bloomPass) {
      // High threshold during bright noon prevents washed-out stone/snow; lower at dusk/night for lantern & rune glow
      bloomPass.threshold = 0.95 - twilightFactor * 0.07 - nightFactor * 0.11;
      bloomPass.strength = 0.22 + twilightFactor * 0.11 + nightFactor * 0.17;
      bloomPass.radius = 0.42 + nightFactor * 0.12;
    }

    for (let i = 0; i < nightGlowMats.length; i++) {
      nightGlowMats[i].emissiveIntensity = 0.42 + nightFactor * 1.65 + twilightFactor * 0.75;
    }

    // 5. Distant Horizon Silhouettes (Floating Sky Citadels & Arcane Rings)
    if (!this.isEnclosedZone) {
      this.horizonGroup.position.set(camTargetX, 0, camTargetZ);
      this.citadelMat.color.copy(this.tmpColorB).lerp(this.tmpColorC, 0.38);
      this.citadelMat.opacity = 0.44 + twilightFactor * 0.14 - nightFactor * 0.12;
      this.citadelBeaconMat.opacity = 0.18 + nightFactor * 0.62 + twilightFactor * 0.32;
      this.arcaneRingMat.opacity = 0.14 + twilightFactor * 0.14 + nightFactor * 0.22;

      const timeSec = now * 0.001;
      for (let i = 0; i < this.citadels.length; i++) {
        const slot = this.citadels[i];
        const ang = slot.baseAngle + Math.sin(timeSec * 0.03 + slot.bobPhase) * 0.015;
        slot.group.position.set(
          Math.cos(ang) * slot.radius,
          slot.baseY + Math.sin(timeSec * 0.42 + slot.bobPhase) * slot.bobAmp,
          Math.sin(ang) * slot.radius
        );
        slot.group.lookAt(camTargetX, slot.baseY * 0.5, camTargetZ);
        for (let r = 0; r < slot.rings.length; r++) {
          slot.rings[r].rotation.z += dt * (r === 0 ? 0.18 : -0.26);
        }
      }
    }

    // 6. Lightweight Volumetric Sunbeams (auto-off at night, enclosed zones, or graphicsQuality === 'medium')
    const showSunbeams =
      graphicsQuality === 'high' &&
      !this.isEnclosedZone &&
      nightFactor < 0.68 &&
      sharedShaderUniforms.uSunDir.value.y > 0.08;

    this.sunbeamGroup.visible = showSunbeams;
    if (showSunbeams) {
      const beamStrength = Math.max(0, (0.28 + twilightFactor * 0.92) * (1 - nightFactor * 1.35));
      const beamOpacity = Math.min(0.24, 0.075 + beamStrength * 0.14);
      const sunDx = sharedShaderUniforms.uSunDir.value.x;
      const sunDz = sharedShaderUniforms.uSunDir.value.z;
      const tiltZ = Math.atan2(sunDx, Math.max(0.22, sharedShaderUniforms.uSunDir.value.y)) * 0.55;
      const tiltX = Math.atan2(sunDz, Math.max(0.22, sharedShaderUniforms.uSunDir.value.y)) * 0.35;

      this.tmpColorA
        .copy(this.middaySunColor)
        .lerp(sunriseFactor > sunsetFactor ? this.sunriseSunColor : this.sunsetSunColor, twilightFactor * 0.72);

      for (let i = 0; i < this.sunbeams.length; i++) {
        const sb = this.sunbeams[i];
        const driftX = Math.sin(now * 0.00028 + sb.phase) * 32;
        const driftZ = Math.cos(now * 0.00022 + sb.phase) * 24;
        sb.mesh.position.set(camTargetX + sb.offsetX + driftX, 175, camTargetZ + sb.offsetZ + driftZ);
        sb.mesh.rotation.set(tiltX, 0.18 * (i % 2 === 0 ? 1 : -1), tiltZ);
        sb.mesh.scale.set(sb.baseScaleX, sb.baseScaleY, 1);
        (sb.mat.uniforms.uColor.value as THREE.Color).copy(this.tmpColorA);
        sb.mat.uniforms.uOpacity.value = beamOpacity * (0.82 + 0.18 * Math.sin(now * 0.001 + sb.phase));
      }
    }

    // 7. Seasonal & Time-of-Day Atmospheric Particles
    const mode = this.resolveSeasonalParticleMode(season, nightFactor);
    if (mode !== this.activeParticleMode) {
      this.activeParticleMode = mode;
      this.applyParticlePalette(mode, theme.particleColor);
    }

    if (mode === 'firefly') {
      this.atmoMat.opacity = 0.68 + Math.sin(now * 0.0055) * 0.18;
    } else if (mode === 'sakura' || mode === 'autumn_leaf') {
      this.atmoMat.opacity = 0.84;
    } else if (mode === 'snow') {
      this.atmoMat.opacity = 0.78;
    } else {
      this.atmoMat.opacity = 0.64;
    }

    const posAttr = this.atmoGeo.getAttribute('position') as THREE.BufferAttribute;
    const pArr = posAttr.array as Float32Array;
    const stepDt = Math.max(0.001, Math.min(0.05, dt));
    const timeSec = now * 0.001;

    for (let i = 0; i < this.particleCount; i++) {
      const idx = i * 3;
      const phase = this.atmoPhases[i];

      if (mode === 'snow') {
        this.atmoOffsets[idx + 1] -= 44 * stepDt;
        this.atmoOffsets[idx] += (Math.sin(timeSec * 1.8 + phase) * 18 - 8) * stepDt;
        this.atmoOffsets[idx + 2] += Math.cos(timeSec * 1.4 + phase) * 10 * stepDt;
        if (this.atmoOffsets[idx + 1] < 4) this.atmoOffsets[idx + 1] = 250;
      } else if (mode === 'sakura') {
        this.atmoOffsets[idx + 1] -= 28 * stepDt;
        this.atmoOffsets[idx] += (22 + Math.sin(timeSec * 2.3 + phase) * 26) * stepDt;
        this.atmoOffsets[idx + 2] += (10 + Math.cos(timeSec * 1.9 + phase) * 18) * stepDt;
        if (this.atmoOffsets[idx + 1] < 4) this.atmoOffsets[idx + 1] = 250;
        if (this.atmoOffsets[idx] > 740) this.atmoOffsets[idx] = -740;
        if (this.atmoOffsets[idx + 2] > 740) this.atmoOffsets[idx + 2] = -740;
      } else if (mode === 'autumn_leaf') {
        this.atmoOffsets[idx + 1] -= 34 * stepDt;
        this.atmoOffsets[idx] += (18 + Math.sin(timeSec * 2.6 + phase) * 32) * stepDt;
        this.atmoOffsets[idx + 2] += Math.cos(timeSec * 2.1 + phase) * 22 * stepDt;
        if (this.atmoOffsets[idx + 1] < 4) this.atmoOffsets[idx + 1] = 250;
        if (this.atmoOffsets[idx] > 740) this.atmoOffsets[idx] = -740;
      } else if (mode === 'firefly') {
        this.atmoOffsets[idx] += Math.sin(timeSec * 1.7 + phase) * 18 * stepDt;
        this.atmoOffsets[idx + 2] += Math.cos(timeSec * 1.5 + phase * 1.3) * 18 * stepDt;
        this.atmoOffsets[idx + 1] += Math.sin(timeSec * 2.4 + phase) * 10 * stepDt;
        if (this.atmoOffsets[idx + 1] > 110) this.atmoOffsets[idx + 1] -= 35 * stepDt;
        if (this.atmoOffsets[idx + 1] < 8) this.atmoOffsets[idx + 1] = 18;
      } else if (mode === 'ember') {
        this.atmoOffsets[idx + 1] += 36 * stepDt;
        this.atmoOffsets[idx] += Math.cos(timeSec * 2.8 + phase) * 18 * stepDt;
        if (this.atmoOffsets[idx + 1] > 250) this.atmoOffsets[idx + 1] = 8;
      } else {
        // sun_mote or spore
        this.atmoOffsets[idx] += Math.sin(timeSec * 1.15 + phase) * 12 * stepDt;
        this.atmoOffsets[idx + 2] += Math.cos(timeSec * 1.05 + phase) * 12 * stepDt;
        this.atmoOffsets[idx + 1] += Math.sin(timeSec * 0.8 + phase) * 4 * stepDt;
      }

      pArr[idx] = camTargetX + this.atmoOffsets[idx];
      pArr[idx + 1] = this.atmoOffsets[idx + 1];
      pArr[idx + 2] = camTargetZ + this.atmoOffsets[idx + 2];
    }
    posAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.scene.remove(this.skyDome);
    this.skyGeo.dispose();
    this.skyMat.dispose();

    this.scene.remove(this.horizonGroup);
    for (const geo of this.horizonDisposables) {
      geo.dispose();
    }
    this.horizonDisposables = [];
    this.citadels = [];
    this.citadelMat.dispose();
    this.citadelBeaconMat.dispose();
    this.arcaneRingMat.dispose();

    this.scene.remove(this.sunbeamGroup);
    this.sunbeamGeo.dispose();
    for (const sb of this.sunbeams) {
      sb.mat.dispose();
    }
    this.sunbeams = [];

    this.scene.remove(this.atmoPoints);
    this.atmoGeo.dispose();
    this.atmoMat.dispose();
    this.texSakura.dispose();
    this.texLeaf.dispose();
    this.texMote.dispose();
    this.texSnow.dispose();

    if (this.envRT) {
      this.scene.environment = null;
      this.envRT.dispose();
      this.envRT = null;
    }
  }
}
