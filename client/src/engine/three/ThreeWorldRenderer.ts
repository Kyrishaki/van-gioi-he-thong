import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { SeasonId, ZoneId } from '../../../../shared/types';
import { normalizeWorldMinutes, SEASON_META } from '../../../../shared/timeSystem';
import {
  createSkyDomeTexture,
  disposeMaterialCaches,
  getArchTextureSet,
  getRuneCircleTexture,
  getSoftGlowTexture,
  getWaterBumpTexture,
  getZoneTheme3D,
  makeFlatMat,
  type ZoneTheme3D,
} from './AlbionMaterials';
import { createDragonWingGeo, createOrganicRockGeo, sharedShaderUniforms } from './AlbionShaders';
import type { VfxSystem } from '../VfxSystem';
import {
  buildZoneStaticScene,
  createAllyRig,
  createCaravanRig,
  createCharacterRig,
  createMonsterRig,
  monsterRigKey,
  updateCharacterRig,
  updateMonsterRig,
  type BuiltZoneStatic3D,
  type CharacterRig3D,
  type MonsterRig3D,
} from './AlbionModels';
import type { ZoneLayout } from '../ProceduralMap';
import type {
  RenderSnapshot,
  SimAllyUnit,
  SimDrop,
  SimMonster,
  SimProjectile,
  SimZoneFx,
  SkillAimPreview,
} from '../Renderer';

const GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

export class ThreeWorldRenderer {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private outputPass: OutputPass | null = null;
  private graphicsQuality: 'high' | 'medium' = 'high';
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hearthLight: THREE.PointLight;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private skyDome: THREE.Mesh;
  private skyMat: THREE.MeshBasicMaterial;
  private atmoPoints: THREE.Points;
  private atmoGeo: THREE.BufferGeometry;
  private atmoMat: THREE.PointsMaterial;
  private atmoOffsets: Float32Array;
  private particleKind: 'dust' | 'snow' | 'ember' | 'spore' = 'dust';
  private raycaster = new THREE.Raycaster();

  private viewWidth = 1280;
  private viewHeight = 720;
  private zoom = 1.0;

  private camTargetX = 1500;
  private camTargetZ = 1100;
  private cameraInitialized = false;

  // Static zone cache
  private staticZone: BuiltZoneStatic3D | null = null;
  private cachedLayout: ZoneLayout | null = null;
  private cachedZone: ZoneId | null = null;
  private cachedDungeonBg: string | undefined = undefined;
  private currentTheme: ZoneTheme3D = getZoneTheme3D('open_world');

  // Reusable color scratchpads for zero-alloc day/night blending
  private tmpColorA = new THREE.Color();
  private tmpColorB = new THREE.Color();
  private tmpColorC = new THREE.Color();
  private nightSkyColor = new THREE.Color('#131d38');
  private twilightColor = new THREE.Color('#e07a47');
  private sunriseColor = new THREE.Color('#eba078');
  private nightSunColor = new THREE.Color('#8fb8f0');
  private twilightSunColor = new THREE.Color('#ffaa5e');
  private seasonTintColor = new THREE.Color('#d8f5d2');
  private fireflyColor = new THREE.Color('#fde68a');
  private winterSnowColor = new THREE.Color('#e2f2ff');

  // Dynamic entity pools
  private playerRig: CharacterRig3D;
  private playerSilhouetteMat: THREE.MeshBasicMaterial;
  private playerSilhouetteMesh: THREE.Mesh;
  private rainOffsets: Float32Array;
  private rainGeo: THREE.BufferGeometry;
  private rainMat: THREE.LineBasicMaterial;
  private rainLines: THREE.LineSegments;
  private pvpShadowRig: CharacterRig3D | null = null;
  private pvpLiveRig: CharacterRig3D | null = null;
  private onlineRigs = new Map<string, CharacterRig3D>();
  private monsterRigs = new Map<string, MonsterRig3D>();
  private allyRigs = new Map<string, { group: THREE.Group; kind: string }>();
  private projectileMeshes = new Map<string, { group: THREE.Group; trail: THREE.Mesh | null; mat: THREE.MeshBasicMaterial }>();
  private dropGroups = new Map<string, THREE.Group>();
  private fxGroups = new Map<string, THREE.Group>();
  private shrineGroups = new Map<string, { group: THREE.Group; mat: THREE.MeshStandardMaterial }>();
  private resourceGroups = new Map<string, THREE.Group>();
  private cityGroups = new Map<string, THREE.Group>();
  private tombstoneGroups = new Map<string, THREE.Group>();
  private farmPlotMeshes: THREE.Group[] = [];
  private farmPlotsGroup = new THREE.Group();

  // Pre-allocated 3D VFX Pools (particles, shockwaves, decals, lightning, afterimages)
  private vfxParticleMax = 420;
  private vfxParticlePos: Float32Array;
  private vfxParticleCol: Float32Array;
  private vfxParticleGeo: THREE.BufferGeometry;
  private vfxParticleMat: THREE.PointsMaterial;
  private vfxParticlePoints: THREE.Points;
  private vfxRingPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private vfxDecalPool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private vfxAfterimagePool: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  private vfxLightningGroup = new THREE.Group();

  private worldBossGroup: THREE.Group | null = null;
  private worldRelicGroup: THREE.Group | null = null;
  private treasureMarkerGroup: THREE.Group | null = null;
  private caravanRig: { group: THREE.Group; wheels: THREE.Mesh[] } | null = null;
  private aimPreviewGroup = new THREE.Group();

  // Shared unit geometries for dynamic effects
  private sharedSphereGeo = new THREE.SphereGeometry(1, 10, 8);
  private sharedOctGeo = new THREE.OctahedronGeometry(1, 0);
  private sharedRingGeo = new THREE.RingGeometry(0.86, 1.0, 32);
  private sharedCircleGeo = new THREE.CircleGeometry(1, 28);
  private sharedBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private sharedConeGeo = new THREE.ConeGeometry(1, 2, 6);
  private sharedPlaneGeo = new THREE.PlaneGeometry(1, 1);
  private sharedCapsuleGeo = new THREE.CapsuleGeometry(7, 18, 4, 8);

  constructor(canvas: HTMLCanvasElement) {
    const isCoarseMobile =
      typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarseMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.graphicsQuality = isCoarseMobile ? 'medium' : 'high';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#8db8d9');

    // Procedural IBL Environment Reflections (PMREMGenerator) for realistic steel, gold & water sheen
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#5a7a99');
    const envDome = new THREE.Mesh(
      new THREE.SphereGeometry(20, 12, 8),
      new THREE.MeshBasicMaterial({ color: '#dbeafe', side: THREE.BackSide })
    );
    const envSun = new THREE.Mesh(
      new THREE.SphereGeometry(3, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#fff4d6' })
    );
    envSun.position.set(-10, 14, 8);
    const envGround = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: '#4d4132', side: THREE.DoubleSide })
    );
    envGround.rotation.x = -Math.PI / 2;
    envGround.position.y = -6;
    envScene.add(envDome, envSun, envGround);
    this.envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this.envRT.texture;
    envDome.geometry.dispose();
    (envDome.material as THREE.Material).dispose();
    envSun.geometry.dispose();
    (envSun.material as THREE.Material).dispose();
    envGround.geometry.dispose();
    (envGround.material as THREE.Material).dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 25, 6200);

    // Post-processing pipeline (Selective Bloom + ACES OutputPass)
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCoarseMobile ? 1.5 : 2));
    this.composer.setSize(1280, 720);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.34, 0.45, 0.86);
    this.composer.addPass(this.bloomPass);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // Atmospheric Gradient Sky Dome
    this.skyMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture('#386291', '#8db8d9'),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(3100, 18, 12), this.skyMat);
    this.scene.add(this.skyDome);

    // 3-Point + Hearth Lighting
    this.hemiLight = new THREE.HemisphereLight('#b7dcf7', '#594b3b', 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff0d4', 2.3);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = isCoarseMobile ? 1024 : 2048;
    this.sunLight.shadow.mapSize.height = isCoarseMobile ? 1024 : 2048;
    this.sunLight.shadow.camera.near = 60;
    this.sunLight.shadow.camera.far = 2600;
    const d = 920;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.sunLight.shadow.radius = 2.0;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 1.6;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight('#9ec7f0', 0.58);
    this.rimLight.position.set(420, 320, -380);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);

    this.hearthLight = new THREE.PointLight('#ffb969', 1.15, 420, 1.4);
    this.hearthLight.position.set(1500, 75, 1100);
    this.scene.add(this.hearthLight);

    // 3D Biome Atmospheric Particles
    const pCount = 220;
    this.atmoOffsets = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      this.atmoOffsets[i * 3] = (Math.random() - 0.5) * 1450;
      this.atmoOffsets[i * 3 + 1] = 10 + Math.random() * 240;
      this.atmoOffsets[i * 3 + 2] = (Math.random() - 0.5) * 1450;
    }
    this.atmoGeo = new THREE.BufferGeometry();
    this.atmoGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.atmoOffsets), 3));
    this.atmoMat = new THREE.PointsMaterial({
      color: '#fff5d6',
      size: 4.5,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.atmoPoints = new THREE.Points(this.atmoGeo, this.atmoMat);
    this.atmoPoints.frustumCulled = false;
    this.scene.add(this.atmoPoints);

    this.playerRig = createCharacterRig('#3b82f6', 'melee', true);
    this.scene.add(this.playerRig.root);

    // Golden X-Ray silhouette shown only when player is occluded behind tall walls/trees
    this.playerSilhouetteMat = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.34,
      depthFunc: THREE.GreaterDepth,
      depthWrite: false,
    });
    this.playerSilhouetteMesh = new THREE.Mesh(this.sharedCapsuleGeo, this.playerSilhouetteMat);
    this.playerSilhouetteMesh.renderOrder = 10;
    this.playerSilhouetteMesh.frustumCulled = false;
    this.scene.add(this.playerSilhouetteMesh);

    // Pre-allocated 3D Rain Streaks for Linh Vũ weather (zero GC per frame)
    const rainCount = 180;
    this.rainOffsets = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * 1150;
      this.rainOffsets[i * 3 + 1] = 10 + Math.random() * 260;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * 1150;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rainCount * 6), 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: '#a5d8ff',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    this.scene.add(this.farmPlotsGroup);
    this.scene.add(this.aimPreviewGroup);
    this.scene.add(this.vfxLightningGroup);

    // Pre-allocated 3D VFX Pools
    this.vfxParticlePos = new Float32Array(this.vfxParticleMax * 3);
    this.vfxParticleCol = new Float32Array(this.vfxParticleMax * 3);
    this.vfxParticleGeo = new THREE.BufferGeometry();
    this.vfxParticleGeo.setAttribute('position', new THREE.BufferAttribute(this.vfxParticlePos, 3));
    this.vfxParticleGeo.setAttribute('color', new THREE.BufferAttribute(this.vfxParticleCol, 3));
    this.vfxParticleGeo.setDrawRange(0, 0);
    this.vfxParticleMat = new THREE.PointsMaterial({
      size: 13,
      map: getSoftGlowTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.vfxParticlePoints = new THREE.Points(this.vfxParticleGeo, this.vfxParticleMat);
    this.vfxParticlePoints.frustumCulled = false;
    this.scene.add(this.vfxParticlePoints);

    for (let i = 0; i < 40; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedRingGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.vfxRingPool.push({ mesh, mat });
    }

    const softGlowTex = getSoftGlowTexture();
    const runeTex = getRuneCircleTexture();
    for (let i = 0; i < 28; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: i % 2 === 0 ? runeTex : softGlowTex,
        color: '#f97316',
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedPlaneGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.vfxDecalPool.push({ mesh, mat });
    }

    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#38bdf8',
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.sharedCapsuleGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.vfxAfterimagePool.push({ mesh, mat });
    }
  }

  public adjustZoom(deltaY: number): void {
    const step = deltaY > 0 ? 0.09 : -0.09;
    this.zoom = Math.max(0.55, Math.min(1.85, this.zoom + step));
  }

  public getZoom(): number {
    return this.zoom;
  }

  public setGraphicsQuality(q: 'high' | 'medium'): void {
    this.graphicsQuality = q;
  }

  public getGraphicsQuality(): 'high' | 'medium' {
    return this.graphicsQuality;
  }

  public screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const w = Math.max(1, this.viewWidth);
    const h = Math.max(1, this.viewHeight);
    const ndc = new THREE.Vector2((sx / w) * 2 - 1, -(sy / h) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    const ok = this.raycaster.ray.intersectPlane(GROUND_PLANE, hit);
    if (!ok) {
      return { x: this.camTargetX, y: this.camTargetZ };
    }
    return { x: hit.x, y: hit.z };
  }

  public worldToScreen(
    wx: number,
    heightY: number,
    wz: number
  ): { x: number; y: number; visible: boolean } {
    const vec = new THREE.Vector3(wx, heightY, wz);
    vec.project(this.camera);
    const visible = vec.z >= -1 && vec.z <= 1;
    return {
      x: (vec.x * 0.5 + 0.5) * this.viewWidth,
      y: (-vec.y * 0.5 + 0.5) * this.viewHeight,
      visible,
    };
  }

  public render(snap: RenderSnapshot, width: number, height: number, dt: number): void {
    const w = Math.max(300, Math.floor(width));
    const h = Math.max(200, Math.floor(height));
    if (w !== this.viewWidth || h !== this.viewHeight) {
      this.viewWidth = w;
      this.viewHeight = h;
      this.renderer.setSize(w, h, false);
      this.composer?.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }

    // 1. Rebuild static zone geometry only on zone/layout switch
    if (
      this.cachedLayout !== snap.layout ||
      this.cachedZone !== snap.zone ||
      this.cachedDungeonBg !== snap.dungeonBgColor
    ) {
      this.rebuildStaticZone(snap);
    }

    // 2. Camera & Sun Shadow Tracking (Albion 3/4 Isometric Perspective)
    const shake = snap.vfx.getShakeOffset();
    if (!this.cameraInitialized) {
      this.camTargetX = snap.playerX;
      this.camTargetZ = snap.playerY;
      this.cameraInitialized = true;
    } else {
      const lerp = Math.min(1, Math.max(0.12, dt * 12));
      this.camTargetX += (snap.playerX - this.camTargetX) * lerp;
      this.camTargetZ += (snap.playerY - this.camTargetZ) * lerp;
    }

    const camH = 570 * this.zoom;
    const camZOffset = 510 * this.zoom;
    this.camera.position.set(
      this.camTargetX + shake.x * 0.65,
      camH,
      this.camTargetZ + camZOffset + shake.y * 0.65
    );
    this.camera.lookAt(
      this.camTargetX + shake.x * 0.25,
      18,
      this.camTargetZ + shake.y * 0.25
    );
    this.camera.updateMatrixWorld();

    this.skyDome.position.set(this.camTargetX, 0, this.camTargetZ);

    this.sunLight.position.set(this.camTargetX - 420, 640, this.camTargetZ + 310);
    this.sunLight.target.position.set(this.camTargetX, 0, this.camTargetZ);
    this.sunLight.target.updateMatrixWorld();

    this.rimLight.position.set(this.camTargetX + 440, 340, this.camTargetZ - 380);
    this.rimLight.target.position.set(this.camTargetX, 0, this.camTargetZ);
    this.rimLight.target.updateMatrixWorld();

    this.hearthLight.position.set(snap.playerX, 75, snap.playerY);

    const now = Date.now();
    sharedShaderUniforms.uTime.value = now * 0.001;
    const worldMin = snap.smoothWorldTimeMinutes ?? snap.char.survival?.worldTimeMinutes ?? 360;
    const season: SeasonId = snap.char.survival?.season ?? 'spring';
    this.updateDayNightAtmosphere(worldMin, season, now);

    // 3. Animate Portals, Water Ripples, Banners, Flames, NPCs, Jets & Atmospheric Particles
    const waterBump = getWaterBumpTexture();
    waterBump.offset.x = (now * 0.000045) % 1;
    waterBump.offset.y = (now * 0.00003) % 1;

    if (this.staticZone) {
      for (const p of this.staticZone.animatedPortals) {
        p.torus.rotation.z = now * 0.002;
        p.outerRing.rotation.z = -now * 0.0032;
        p.outerRing.rotation.x = Math.sin(now * 0.0015) * 0.25;
        p.core.rotation.y = now * 0.0035;
        p.core.position.y = p.baseY + Math.sin(now * 0.005) * 3.5;
      }
      for (let i = 0; i < this.staticZone.animatedWaters.length; i++) {
        const water = this.staticZone.animatedWaters[i];
        water.position.y = 0.52 + Math.sin(now * 0.003 + i) * 0.14;
      }
      for (let i = 0; i < this.staticZone.animatedBanners.length; i++) {
        const b = this.staticZone.animatedBanners[i];
        b.rotation.y = Math.sin(now * 0.004 + i * 1.1) * 0.22;
      }
      for (let i = 0; i < this.staticZone.animatedFlames.length; i++) {
        const f = this.staticZone.animatedFlames[i];
        const flicker = 0.9 + Math.sin(now * 0.018 + i * 2.3) * 0.16;
        f.scale.set(flicker, 0.85 + Math.cos(now * 0.02 + i) * 0.22, flicker);
      }
      for (const actor of this.staticZone.street) {
        const ax = actor.root.position.x - this.camTargetX;
        const az = actor.root.position.z - this.camTargetZ;
        if (ax * ax + az * az <= 2400 * 2400) {
          actor.update(now, dt, snap.playerX, snap.playerY);
        }
      }
      for (const pet of this.staticZone.pets) {
        const px = pet.root.position.x - this.camTargetX;
        const pz = pet.root.position.z - this.camTargetZ;
        if (px * px + pz * pz <= 2400 * 2400) {
          pet.update(now);
        }
      }
      for (const npc of this.staticZone.animatedNpcs) {
        if (npc.walk) {
          const { x, z, radius, speed } = npc.walk;
          const a = npc.phase + now * 0.001 * speed / radius;
          npc.group.position.set(x + Math.cos(a) * radius, npc.baseY + Math.abs(Math.sin(now * 0.009 + npc.phase)) * 1.4,
            z + Math.sin(a) * radius);
          npc.group.rotation.y = -a + (speed < 0 ? Math.PI : 0);
        } else {
          npc.group.position.y = npc.baseY + Math.sin(now * 0.0035 + npc.phase) * 0.9;
        }
      }
      for (let i = 0; i < this.staticZone.animatedWaterJets.length; i++) {
        const jet = this.staticZone.animatedWaterJets[i];
        const sy = 0.85 + Math.sin(now * 0.009 + i * 1.5) * 0.22;
        jet.scale.set(1, sy, 1);
      }
    }

    const posAttr = this.atmoGeo.getAttribute('position') as THREE.BufferAttribute;
    const pArr = posAttr.array as Float32Array;
    const pCount = this.atmoOffsets.length / 3;
    const stepDt = Math.max(0.001, dt);
    const effectiveSnow = this.particleKind === 'snow' || (season === 'winter' && this.particleKind === 'dust');
    for (let i = 0; i < pCount; i++) {
      const idx = i * 3;
      if (effectiveSnow) {
        this.atmoOffsets[idx + 1] -= 42 * stepDt;
        this.atmoOffsets[idx] += Math.sin(now * 0.002 + i) * 16 * stepDt;
        if (this.atmoOffsets[idx + 1] < 4) this.atmoOffsets[idx + 1] = 240;
      } else if (this.particleKind === 'ember') {
        this.atmoOffsets[idx + 1] += 36 * stepDt;
        this.atmoOffsets[idx] += Math.cos(now * 0.003 + i) * 18 * stepDt;
        if (this.atmoOffsets[idx + 1] > 250) this.atmoOffsets[idx + 1] = 8;
      } else {
        this.atmoOffsets[idx] += Math.sin(now * 0.0012 + i) * 12 * stepDt;
        this.atmoOffsets[idx + 2] += Math.cos(now * 0.0011 + i) * 12 * stepDt;
      }
      pArr[idx] = this.camTargetX + this.atmoOffsets[idx];
      pArr[idx + 1] = this.atmoOffsets[idx + 1];
      pArr[idx + 2] = this.camTargetZ + this.atmoOffsets[idx + 2];
    }
    posAttr.needsUpdate = true;

    // 3D Rain streaks when weather is Linh Vũ outdoors/hub
    const showRain =
      snap.char.farm?.weather === 'Linh Vũ' && snap.zone !== 'dungeon' && snap.zone !== 'rift';
    this.rainLines.visible = showRain;
    if (showRain) {
      const rAttr = this.rainGeo.getAttribute('position') as THREE.BufferAttribute;
      const rArr = rAttr.array as Float32Array;
      const rCount = this.rainOffsets.length / 3;
      for (let i = 0; i < rCount; i++) {
        const i3 = i * 3;
        this.rainOffsets[i3] -= 52 * stepDt;
        this.rainOffsets[i3 + 1] -= 420 * stepDt;
        if (this.rainOffsets[i3 + 1] < 2) {
          this.rainOffsets[i3 + 1] = 255;
          this.rainOffsets[i3] = (Math.random() - 0.5) * 1150;
        }
        const wx = this.camTargetX + this.rainOffsets[i3];
        const wy = this.rainOffsets[i3 + 1];
        const wz = this.camTargetZ + this.rainOffsets[i3 + 2];
        const i6 = i * 6;
        rArr[i6] = wx;
        rArr[i6 + 1] = wy;
        rArr[i6 + 2] = wz;
        rArr[i6 + 3] = wx - 2.6;
        rArr[i6 + 4] = wy + 18;
        rArr[i6 + 5] = wz + 1.5;
      }
      rAttr.needsUpdate = true;
    }

    // 4. Sync Local Player (with race, gender, ranked weapon aura & occlusion silhouette)
    this.playerSilhouetteMesh.position.set(snap.playerX, 18, snap.playerY);
    this.playerSilhouetteMesh.visible = !snap.char.systemState?.isSleeping;
    updateCharacterRig(this.playerRig, {
      x: snap.playerX,
      y: snap.playerY,
      aimAngle: snap.aimAngle,
      walkPhase: snap.walkPhase,
      isMoving: snap.isMoving,
      attackSwing: snap.attackSwing,
      dashTime: snap.dashTime,
      shieldActive: snap.shieldUntil > now,
      cloakColor: snap.char.avatar.cloakColor || '#3b82f6',
      weaponStyle: snap.char.equipment.weapon?.weaponStyle ?? 'melee',
      weaponRank: snap.char.equipment.weapon?.rank,
      weaponEnhance: snap.char.equipment.weapon?.enhanceLevel,
      raceId: snap.char.raceId,
      gender: snap.char.bio?.gender,
      relicCarrierActive: snap.relicCarrierActive,
      isSleeping: Boolean(snap.char.systemState?.isSleeping),
      now,
    });

    // 5. Sync Dynamic World Elements & 3D VFX
    this.syncShrines(snap, now);
    this.syncResourceNodes(snap, now);
    this.syncFarmPlots(snap, now);
    this.syncWorldCities(snap);
    this.syncTombstones(snap);
    this.syncWorldEventAndTreasure(snap, now);
    this.syncWorldBoss(snap, now);
    this.syncCaravan(snap);
    this.syncOnlinePlayers(snap, now);
    this.syncPvpOpponents(snap, now);
    this.syncMonsters(snap.monsters, now);
    this.syncAllies(snap.allies, now);
    this.syncDrops(snap.drops, now);
    this.syncProjectiles(snap.projectiles, now);
    this.syncZoneFx(snap.fxList, now);
    this.syncVfx3D(snap.vfx, now);
    this.syncAimPreview(snap.aimPreview, now);

    if (this.graphicsQuality === 'high' && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private updateDayNightAtmosphere(worldMin: number, season: SeasonId, now: number): void {
    // Stardew Valley day spans 06:00 AM (360) -> 02:00 AM (1560)
    const t = normalizeWorldMinutes(worldMin);
    const sunriseFactor = Math.max(0, 1 - Math.abs(t - 400) / 110);
    const sunsetFactor = Math.max(0, 1 - Math.abs(t - 1135) / 105);
    const twilightFactor = Math.max(sunriseFactor * 0.7, sunsetFactor);

    let dayFactor = 1;
    if (t < 460) {
      dayFactor = 0.45 + ((t - 360) / 100) * 0.55;
    } else if (t > 1080) {
      const nightProgress = Math.min(1, (t - 1080) / 180);
      dayFactor = Math.max(0.06, 1 - nightProgress * 0.94);
    }
    const nightFactor = 1 - dayFactor;

    // Smooth East -> Noon -> West sun arc across 06:00..20:00, then gentle moon orbit
    const solarPhase = Math.max(0, Math.min(Math.PI, ((t - 360) / 840) * Math.PI));
    const sinSun = t < 1200 ? Math.sin(solarPhase) : 0.28 + Math.sin(((t - 1200) / 360) * Math.PI) * 0.22;
    this.scene.environmentIntensity = 0.14 + dayFactor * 0.42;
    const sunElev = 240 + Math.max(0, sinSun) * 460;
    const sunOrbitX = t < 1200 ? Math.cos(solarPhase) * 560 : -Math.cos(((t - 1200) / 360) * Math.PI) * 380;
    this.sunLight.position.set(this.camTargetX - sunOrbitX, sunElev, this.camTargetZ + 310);
    sharedShaderUniforms.uSunDir.value.set(-sunOrbitX, sunElev, 310).normalize();

    const theme = this.currentTheme;
    this.seasonTintColor.set(SEASON_META[season].tintHex);

    this.tmpColorA.set(theme.skyColor).lerp(this.seasonTintColor, dayFactor * 0.16);
    this.tmpColorB
      .copy(this.tmpColorA)
      .lerp(sunriseFactor > sunsetFactor ? this.sunriseColor : this.twilightColor, twilightFactor * 0.48);
    this.tmpColorB.lerp(this.nightSkyColor, nightFactor * 0.78);
    (this.scene.background as THREE.Color).copy(this.tmpColorB);

    this.tmpColorC.set(theme.fogColor).lerp(this.seasonTintColor, dayFactor * 0.14);
    this.tmpColorC.lerp(this.twilightColor, twilightFactor * 0.36);
    this.tmpColorC.lerp(this.nightSkyColor, nightFactor * 0.76);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.tmpColorC);
      this.scene.fog.density = theme.fogDensity * (0.72 + nightFactor * 0.2);
    }

    this.tmpColorA.set(theme.sunColor).lerp(this.twilightSunColor, twilightFactor * 0.6);
    this.tmpColorA.lerp(this.nightSunColor, nightFactor * 0.78);
    this.sunLight.color.copy(this.tmpColorA);
    this.sunLight.intensity = theme.sunIntensity * (0.24 + dayFactor * 0.86);

    this.hemiLight.intensity = theme.hemiIntensity * (0.4 + dayFactor * 0.58);
    this.rimLight.intensity = theme.rimIntensity * (0.68 + nightFactor * 0.5);
    this.hearthLight.intensity =
      theme.hearthIntensity * (0.85 + nightFactor * 1.45) + Math.sin(now * 0.01) * 0.08;
    this.hearthLight.distance = 400 + nightFactor * 260;

    if (season === 'winter' && this.particleKind === 'dust') {
      this.atmoMat.color.copy(this.winterSnowColor);
      this.atmoMat.opacity = 0.72;
    } else if (nightFactor > 0.65 && this.particleKind === 'dust') {
      this.atmoMat.color.copy(this.fireflyColor);
      this.atmoMat.opacity = 0.72 + Math.sin(now * 0.006) * 0.14;
    } else {
      this.atmoMat.color.set(theme.particleColor);
      this.atmoMat.opacity = 0.65;
    }

    if (this.staticZone) {
      for (const m of this.staticZone.nightGlowMats) {
        m.emissiveIntensity = 0.45 + nightFactor * 1.65 + twilightFactor * 0.75;
      }
    }
  }

  private clearDynamicZonePools(): void {
    const clearMap = <T>(map: Map<string, T>, getObj: (v: T) => THREE.Object3D) => {
      for (const item of map.values()) {
        const obj = getObj(item);
        this.scene.remove(obj);
      }
      map.clear();
    };
    clearMap(this.shrineGroups, (v) => v.group);
    clearMap(this.resourceGroups, (v) => v);
    clearMap(this.cityGroups, (v) => v);
    clearMap(this.tombstoneGroups, (v) => v);
    clearMap(this.onlineRigs, (v) => v.root);
    for (const rig of this.monsterRigs.values()) this.releaseDynamicGroup(rig.root);
    this.monsterRigs.clear();
    clearMap(this.allyRigs, (v) => v.group);
    clearMap(this.projectileMeshes, (v) => v.group);
    clearMap(this.dropGroups, (v) => v);
    for (const g of this.fxGroups.values()) this.releaseDynamicGroup(g);
    this.fxGroups.clear();
    for (const r of this.vfxRingPool) r.mesh.visible = false;
    for (const d of this.vfxDecalPool) d.mesh.visible = false;
    for (const a of this.vfxAfterimagePool) a.mesh.visible = false;
    this.vfxParticleGeo.setDrawRange(0, 0);
    while (this.vfxLightningGroup.children.length > 0) {
      this.vfxLightningGroup.remove(this.vfxLightningGroup.children[0]);
    }

    if (this.worldBossGroup) {
      this.scene.remove(this.worldBossGroup);
      this.worldBossGroup = null;
    }
    if (this.worldRelicGroup) {
      this.scene.remove(this.worldRelicGroup);
      this.worldRelicGroup = null;
    }
    if (this.treasureMarkerGroup) {
      this.scene.remove(this.treasureMarkerGroup);
      this.treasureMarkerGroup = null;
    }
    if (this.caravanRig) {
      this.scene.remove(this.caravanRig.group);
      this.caravanRig = null;
    }
    while (this.farmPlotsGroup.children.length > 0) {
      this.farmPlotsGroup.remove(this.farmPlotsGroup.children[0]);
    }
    this.farmPlotMeshes = [];
  }

  private rebuildStaticZone(snap: RenderSnapshot): void {
    if (this.staticZone) {
      this.scene.remove(this.staticZone.group);
      this.staticZone.dispose();
      this.staticZone = null;
    }
    this.clearDynamicZonePools();

    const theme = getZoneTheme3D(snap.zone, snap.dungeonBgColor);
    this.currentTheme = theme;
    this.scene.background = new THREE.Color(theme.skyColor);
    this.scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    this.skyMat.map = createSkyDomeTexture(theme.skyZenith, theme.skyColor);
    this.skyMat.needsUpdate = true;

    this.hemiLight.color.set(theme.hemiSky);
    this.hemiLight.groundColor.set(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;

    this.sunLight.color.set(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;

    this.rimLight.color.set(theme.rimColor);
    this.rimLight.intensity = theme.rimIntensity;

    this.hearthLight.color.set(theme.hearthColor);
    this.hearthLight.intensity = theme.hearthIntensity;

    this.particleKind = theme.particleKind;
    this.atmoMat.color.set(theme.particleColor);
    this.atmoMat.size = theme.particleKind === 'snow' ? 5.5 : theme.particleKind === 'ember' ? 4.8 : 4.0;

    this.staticZone = buildZoneStaticScene(snap.layout, snap.zone, snap.dungeonBgColor);
    this.scene.add(this.staticZone.group);

    this.cachedLayout = snap.layout;
    this.cachedZone = snap.zone;
    this.cachedDungeonBg = snap.dungeonBgColor;
    this.cameraInitialized = false;
  }

  private syncShrines(snap: RenderSnapshot, now: number): void {
    const activeIds = new Set<string>();
    for (const sh of snap.layout.shrines) {
      activeIds.add(sh.id);
      let entry = this.shrineGroups.get(sh.id);
      if (!entry) {
        const g = new THREE.Group();
        g.position.set(sh.x, 0, sh.y);
        const isChest = sh.kind === 'chest' || sh.kind === 'dungeon_chest';
        const color = isChest ? '#f59e0b' : sh.kind === 'heal' ? '#22d3ee' : '#a855f7';
        const mat = makeFlatMat(color, {
          emissive: color,
          emissiveIntensity: 0.45,
          roughness: isChest ? 0.5 : 0.72,
        });
        if (isChest) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(22, 14, 16), mat);
          box.position.y = 7;
          box.castShadow = true;
          const trim = new THREE.Mesh(new THREE.BoxGeometry(23, 3, 17), makeFlatMat('#fde047'));
          trim.position.y = 14;
          g.add(box, trim);
        } else {
          const ped = new THREE.Mesh(
            new THREE.CylinderGeometry(12, 15, 16, 6),
            makeFlatMat('#475569')
          );
          ped.position.y = 8;
          ped.castShadow = true;
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(8, 0), mat);
          crystal.position.y = 26;
          g.add(ped, crystal);
        }
        this.scene.add(g);
        entry = { group: g, mat };
        this.shrineGroups.set(sh.id, entry);
      }
      if (sh.used) {
        entry.mat.emissiveIntensity = 0;
        entry.mat.color.set('#475569');
      } else {
        entry.mat.emissiveIntensity = 0.45 + Math.sin(now * 0.005) * 0.2;
      }
    }
    for (const [id, item] of this.shrineGroups) {
      if (!activeIds.has(id)) {
        this.scene.remove(item.group);
        this.shrineGroups.delete(id);
      }
    }
  }

  private syncResourceNodes(snap: RenderSnapshot, now: number): void {
    const nodes = snap.layout.resourceNodes ?? [];
    const activeIds = new Set<string>();
    for (const rn of nodes) {
      if (Math.hypot(rn.x - snap.playerX, rn.y - snap.playerY) > 1600) continue;
      activeIds.add(rn.id);
      let g = this.resourceGroups.get(rn.id);
      if (!g) {
        g = new THREE.Group();
        g.position.set(rn.x, 0, rn.y);
        const col = rn.color || '#4ade80';
        if (rn.kind === 'ore') {
          const rock = new THREE.Mesh(
            new THREE.DodecahedronGeometry(14, 0),
            makeFlatMat('#475569')
          );
          rock.position.y = 8;
          rock.castShadow = true;
          const gem1 = new THREE.Mesh(
            new THREE.ConeGeometry(5, 16, 5),
            makeFlatMat(col, { emissive: col, emissiveIntensity: 0.45 })
          );
          gem1.position.set(-4, 15, 2);
          gem1.rotation.z = 0.3;
          const gem2 = gem1.clone();
          gem2.position.set(5, 14, -2);
          gem2.rotation.z = -0.35;
          g.add(rock, gem1, gem2);
        } else if (rn.kind === 'water') {
          const pool = new THREE.Mesh(
            new THREE.CylinderGeometry(16, 17, 2, 16),
            makeFlatMat('#38bdf8', { emissive: '#0284c7', emissiveIntensity: 0.55 })
          );
          pool.position.y = 1.2;
          g.add(pool);
        } else {
          // Herb cluster
          const bush = new THREE.Mesh(
            new THREE.DodecahedronGeometry(10, 0),
            makeFlatMat(col, { emissive: col, emissiveIntensity: 0.25 })
          );
          bush.position.y = 8;
          bush.castShadow = true;
          const flower = new THREE.Mesh(
            new THREE.OctahedronGeometry(4.5, 0),
            makeFlatMat('#fde047', { emissive: '#facc15', emissiveIntensity: 0.6 })
          );
          flower.position.y = 18;
          g.add(bush, flower);
        }
        this.scene.add(g);
        this.resourceGroups.set(rn.id, g);
      }
      g.visible = rn.respawnAt <= now;
    }
    for (const [id, obj] of this.resourceGroups) {
      if (!activeIds.has(id)) {
        this.scene.remove(obj);
        this.resourceGroups.delete(id);
      }
    }
  }

  private syncFarmPlots(snap: RenderSnapshot, now: number): void {
    if (snap.zone !== 'hub') {
      this.farmPlotsGroup.visible = false;
      return;
    }
    this.farmPlotsGroup.visible = true;
    const plots = snap.char.farm.plots.slice(0, 12);
    if (this.farmPlotMeshes.length !== plots.length) {
      while (this.farmPlotsGroup.children.length > 0) {
        this.farmPlotsGroup.remove(this.farmPlotsGroup.children[0]);
      }
      this.farmPlotMeshes = [];
      const startPlotX = 520;
      const startPlotZ = 1620;
      plots.forEach((_, i) => {
        const col = i % 6;
        const row = Math.floor(i / 6);
        const px = startPlotX + col * 52 + 22;
        const pz = startPlotZ + row * 48 + 20;
        const g = new THREE.Group();
        g.position.set(px, 0, pz);
        const soil = new THREE.Mesh(
          new THREE.BoxGeometry(42, 3, 38),
          makeFlatMat('#3e2718', { roughness: 0.95 })
        );
        soil.position.y = 1.5;
        soil.receiveShadow = true;
        const crop = new THREE.Mesh(
          new THREE.ConeGeometry(8, 16, 6),
          makeFlatMat('#4ade80', { emissive: '#22c55e', emissiveIntensity: 0.35 })
        );
        crop.position.y = 11;
        crop.visible = false;
        g.add(soil, crop);
        this.farmPlotsGroup.add(g);
        this.farmPlotMeshes.push(g);
      });
    }

    plots.forEach((plot, i) => {
      const g = this.farmPlotMeshes[i];
      if (!g) return;
      const soil = g.children[0] as THREE.Mesh;
      const crop = g.children[1] as THREE.Mesh;
      (soil.material as THREE.MeshStandardMaterial).color.set(
        !plot.unlocked ? '#334155' : plot.watered ? '#244736' : '#3e2718'
      );
      if (plot.seedId) {
        const progress = plot.ready
          ? 1
          : Math.min(1, (now - plot.plantedAt) / Math.max(1000, plot.growDurationMs));
        crop.visible = true;
        const s = 0.45 + progress * 0.85;
        crop.scale.set(s, s, s);
        const cMat = crop.material as THREE.MeshStandardMaterial;
        cMat.color.set(plot.ready ? '#facc15' : plot.mutated ? '#e879f9' : '#4ade80');
        cMat.emissive.set(plot.ready ? '#eab308' : '#16a34a');
        cMat.emissiveIntensity = plot.ready ? 0.85 : 0.25;
      } else {
        crop.visible = false;
      }
    });
  }

  private syncWorldCities(snap: RenderSnapshot): void {
    const cities = (snap.worldCities ?? []).filter((c) => !c.isAutonomous && c.zone === snap.zone);
    const active = new Set<string>();
    for (const c of cities) {
      active.add(c.id);
      if (!this.cityGroups.has(c.id)) {
        const g = new THREE.Group();
        g.position.set(c.x, 0, c.y);
        const wallR = 220 + (c.buildings?.walls ?? 1) * 24;
        const wallMat = makeFlatMat('#6e685f', {
          pbrSet: getArchTextureSet('stoneWall'),
          bumpScale: 2.0,
          roughness: 0.78,
        });
        const roofMat = makeFlatMat('#d4a853', {
          pbrSet: getArchTextureSet('roofTiles'),
          bumpScale: 1.5,
          roughness: 0.7,
        });
        const plasterMat = makeFlatMat('#dfd4be', {
          pbrSet: getArchTextureSet('timberWall'),
          bumpScale: 1.4,
          roughness: 0.84,
        });

        // Paved courtyard
        const plaza = new THREE.Mesh(
          new THREE.CircleGeometry(wallR, 36),
          makeFlatMat('#5b564d', { roughness: 0.9 })
        );
        plaza.rotation.x = -Math.PI / 2;
        plaza.position.y = 1.0;
        plaza.receiveShadow = true;
        g.add(plaza);

        // Curtain wall segments + 6 corner watchtowers
        const segs = 12;
        for (let i = 0; i < segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          if (Math.abs(Math.sin(ang * 2)) < 0.25) continue;
          const segLen = (2 * Math.PI * wallR) / segs;
          const wall = new THREE.Mesh(new THREE.BoxGeometry(segLen * 0.9, 36, 16), wallMat);
          wall.position.set(Math.cos(ang) * wallR, 18, Math.sin(ang) * wallR);
          wall.rotation.y = -ang + Math.PI / 2;
          wall.castShadow = true;
          wall.receiveShadow = true;
          g.add(wall);
        }
        for (let t = 0; t < 6; t++) {
          const tang = (t / 6) * Math.PI * 2 + 0.25;
          const tower = new THREE.Mesh(new THREE.CylinderGeometry(18, 22, 62, 10), wallMat);
          tower.position.set(Math.cos(tang) * wallR, 31, Math.sin(tang) * wallR);
          tower.castShadow = true;
          const cap = new THREE.Mesh(new THREE.ConeGeometry(24, 22, 10), roofMat);
          cap.position.set(tower.position.x, 73, tower.position.z);
          cap.castShadow = true;
          g.add(tower, cap);
        }

        // Inner courtyard houses
        for (let h = 0; h < 4; h++) {
          const ha = (h / 4) * Math.PI * 2 + Math.PI / 4;
          const hr = wallR * 0.56;
          const house = new THREE.Mesh(new THREE.BoxGeometry(42, 24, 34), plasterMat);
          house.position.set(Math.cos(ha) * hr, 12, Math.sin(ha) * hr);
          house.rotation.y = -ha;
          house.castShadow = true;
          const hRoof = new THREE.Mesh(new THREE.ConeGeometry(30, 18, 4), roofMat);
          hRoof.position.set(house.position.x, 33, house.position.z);
          hRoof.rotation.y = -ha + Math.PI / 4;
          hRoof.castShadow = true;
          g.add(house, hRoof);
        }

        // Grand Citadel Keep
        const keep = new THREE.Mesh(new THREE.BoxGeometry(64, 52, 64), wallMat);
        keep.position.set(0, 26, -34);
        keep.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(50, 34, 4), roofMat);
        roof.position.set(0, 69, -34);
        roof.rotation.y = Math.PI / 4;
        roof.castShadow = true;
        g.add(keep, roof);
        this.scene.add(g);
        this.cityGroups.set(c.id, g);
      }
    }
    for (const [id, g] of this.cityGroups) {
      if (!active.has(id)) {
        this.scene.remove(g);
        this.cityGroups.delete(id);
      }
    }
  }

  private syncTombstones(snap: RenderSnapshot): void {
    const tombs = (snap.worldTombstones ?? []).filter((t) => t.zone === snap.zone);
    const active = new Set<string>();
    for (const tb of tombs) {
      active.add(tb.id);
      if (!this.tombstoneGroups.has(tb.id)) {
        const g = new THREE.Group();
        g.position.set(tb.x, 0, tb.y);
        const stone = new THREE.Mesh(
          new THREE.BoxGeometry(16, 26, 8),
          makeFlatMat('#94a3b8', { roughness: 0.9 })
        );
        stone.position.y = 13;
        stone.castShadow = true;
        const cross = new THREE.Mesh(
          new THREE.BoxGeometry(10, 3, 9),
          makeFlatMat('#e2e8f0', { emissive: '#64748b', emissiveIntensity: 0.3 })
        );
        cross.position.y = 19;
        g.add(stone, cross);
        this.scene.add(g);
        this.tombstoneGroups.set(tb.id, g);
      }
    }
    for (const [id, g] of this.tombstoneGroups) {
      if (!active.has(id)) {
        this.scene.remove(g);
        this.tombstoneGroups.delete(id);
      }
    }
  }

  private syncWorldEventAndTreasure(snap: RenderSnapshot, now: number): void {
    // Daily World Relic Event
    const ev = snap.worldEvent;
    if (ev && !ev.claimedByCharId && ev.zone === snap.zone) {
      if (!this.worldRelicGroup) {
        const g = new THREE.Group();
        const col = ev.relicColor || '#fde047';
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(8, 16, 260, 12, 1, true),
          new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: 0.25,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        beam.position.y = 130;
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(14, 0),
          makeFlatMat(col, { emissive: col, emissiveIntensity: 1.3 })
        );
        gem.position.y = 28;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(36, 42, 24),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.5;
        g.add(beam, gem, ring);
        this.scene.add(g);
        this.worldRelicGroup = g;
      }
      this.worldRelicGroup.visible = true;
      this.worldRelicGroup.position.set(ev.x, 0, ev.y);
      const gem = this.worldRelicGroup.children[1];
      gem.rotation.y = now * 0.003;
      gem.position.y = 28 + Math.sin(now * 0.006) * 5;
    } else if (this.worldRelicGroup) {
      this.worldRelicGroup.visible = false;
    }

    // Active Treasure Marker
    const tm = snap.char.activeTreasureMarker;
    if (tm && tm.zone === snap.zone) {
      if (!this.treasureMarkerGroup) {
        const g = new THREE.Group();
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(22, 28, 24),
          new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.5;
        const beacon = new THREE.Mesh(
          new THREE.OctahedronGeometry(10, 0),
          makeFlatMat('#fde047', { emissive: '#facc15', emissiveIntensity: 1.1 })
        );
        beacon.position.y = 24;
        g.add(ring, beacon);
        this.scene.add(g);
        this.treasureMarkerGroup = g;
      }
      this.treasureMarkerGroup.visible = true;
      this.treasureMarkerGroup.position.set(tm.x, 0, tm.y);
      this.treasureMarkerGroup.children[1].rotation.y = now * 0.004;
    } else if (this.treasureMarkerGroup) {
      this.treasureMarkerGroup.visible = false;
    }
  }

  private syncWorldBoss(snap: RenderSnapshot, now: number): void {
    const wb = snap.worldBoss;
    if (wb && wb.active && wb.zone === snap.zone) {
      if (!this.worldBossGroup) {
        const g = new THREE.Group();
        const col = wb.color || '#f43f5e';
        const bodyMat = makeFlatMat(col, { roughness: 0.65 });
        const glowMat = makeFlatMat('#fde047', { emissive: '#f59e0b', emissiveIntensity: 1.2 });

        const torso = new THREE.Mesh(createOrganicRockGeo(34, 1, 77, 1.15), bodyMat);
        torso.scale.set(1.15, 1.25, 0.96);
        torso.position.y = 56;
        torso.castShadow = true;

        const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(12, 1), glowMat);
        chestCore.position.set(0, 62, 34);

        const head = new THREE.Mesh(createOrganicRockGeo(17, 1, 88, 0.95), makeFlatMat('#1e293b', { roughness: 0.55 }));
        head.position.set(0, 102, 8);
        head.castShadow = true;

        const eyeL = new THREE.Mesh(new THREE.SphereGeometry(3.4, 8, 6), glowMat);
        eyeL.position.set(-7, 104, 24);
        const eyeR = eyeL.clone();
        eyeR.position.x = 7;

        const hornL = new THREE.Mesh(new THREE.ConeGeometry(8, 38, 7), glowMat);
        hornL.position.set(-18, 126, 6);
        hornL.rotation.z = 0.42;
        const hornR = hornL.clone();
        hornR.position.x = 18;
        hornR.rotation.z = -0.42;

        // Articulated Sculpted Dragon Wings (indices 7 & 8 unchanged; 6th child is eyes etc.)
        const wingMat = makeFlatMat(col, { roughness: 0.45, side: THREE.DoubleSide, emissive: col, emissiveIntensity: 0.25 });
        const wingGeo = createDragonWingGeo(58, 36);
        const wingL = new THREE.Mesh(wingGeo, wingMat);
        wingL.position.set(-20, 74, -22);
        wingL.rotation.y = Math.PI + 0.35;
        wingL.castShadow = true;
        const wingR = new THREE.Mesh(wingGeo, wingMat);
        wingR.position.set(20, 74, -22);
        wingR.rotation.y = -0.35;
        wingR.castShadow = true;

        const auraRing = new THREE.Mesh(
          new THREE.RingGeometry(Math.max(46, wb.radius), Math.max(58, wb.radius + 10), 36),
          new THREE.MeshBasicMaterial({
            map: getRuneCircleTexture(),
            color: col,
            transparent: true,
            opacity: 0.78,
            side: THREE.DoubleSide,
          })
        );
        auraRing.rotation.x = -Math.PI / 2;
        auraRing.position.y = 1.6;

        // Tilted Orbiting Crown Halo
        const crownRing = new THREE.Mesh(
          new THREE.TorusGeometry(Math.max(36, wb.radius * 0.72), 2.5, 8, 28),
          glowMat
        );
        crownRing.position.y = 74;
        crownRing.rotation.x = 0.9;

        g.add(torso, chestCore, head, eyeL, eyeR, hornL, hornR, wingL, wingR, auraRing, crownRing);
        this.scene.add(g);
        this.worldBossGroup = g;
      }
      this.worldBossGroup.visible = true;
      this.worldBossGroup.position.set(wb.x, Math.sin(now * 0.004) * 3, wb.y);
      this.worldBossGroup.rotation.y = Math.PI / 2 - Math.atan2(snap.playerY - wb.y, snap.playerX - wb.x);
      const wingL = this.worldBossGroup.children[7];
      const wingR = this.worldBossGroup.children[8];
      const auraRing = this.worldBossGroup.children[9];
      const crownRing = this.worldBossGroup.children[10];
      const flap = Math.sin(now * 0.0055) * 0.36;
      if (wingL && wingR) {
        wingL.rotation.z = -flap;
        wingR.rotation.z = flap;
      }
      if (auraRing) auraRing.rotation.z = now * 0.0012;
      if (crownRing) crownRing.rotation.y = now * 0.003;
    } else if (this.worldBossGroup) {
      this.worldBossGroup.visible = false;
    }
  }

  private syncCaravan(snap: RenderSnapshot): void {
    const cv = snap.caravanPos;
    if (cv) {
      if (!this.caravanRig) {
        this.caravanRig = createCaravanRig();
        this.scene.add(this.caravanRig.group);
      }
      this.caravanRig.group.visible = true;
      this.caravanRig.group.position.set(cv.x, 0, cv.y);
      const ang = Math.atan2(cv.targetY - cv.y, cv.targetX - cv.x);
      this.caravanRig.group.rotation.y = Math.PI / 2 - ang;
      for (const w of this.caravanRig.wheels) {
        w.rotation.x += 0.08;
      }
    } else if (this.caravanRig) {
      this.caravanRig.group.visible = false;
    }
  }

  private syncOnlinePlayers(snap: RenderSnapshot, now: number): void {
    const peers = snap.onlinePlayers.filter(
      (p) => p.charId !== snap.char.id && p.zone === snap.zone
    );
    const active = new Set<string>();
    for (const peer of peers) {
      active.add(peer.charId);
      let rig = this.onlineRigs.get(peer.charId);
      if (!rig) {
        rig = createCharacterRig(peer.cloakColor || '#38bdf8', 'melee', false);
        this.scene.add(rig.root);
        this.onlineRigs.set(peer.charId, rig);
      }
      updateCharacterRig(rig, {
        x: peer.x,
        y: peer.y,
        aimAngle: Math.PI * 0.5,
        walkPhase: 0,
        isMoving: false,
        attackSwing: 0,
        dashTime: 0,
        shieldActive: false,
        cloakColor: peer.cloakColor || '#38bdf8',
        now,
      });
    }
    for (const [id, rig] of this.onlineRigs) {
      if (!active.has(id)) {
        this.scene.remove(rig.root);
        this.onlineRigs.delete(id);
      }
    }
  }

  private syncPvpOpponents(snap: RenderSnapshot, now: number): void {
    if (snap.shadowOpponent) {
      if (!this.pvpShadowRig) {
        this.pvpShadowRig = createCharacterRig(snap.shadowOpponent.cloakColor || '#f43f5e', 'melee', false);
        this.pvpShadowRig.groundRingMat.color.set('#f43f5e');
        this.scene.add(this.pvpShadowRig.root);
      }
      this.pvpShadowRig.root.visible = true;
      updateCharacterRig(this.pvpShadowRig, {
        x: snap.shadowOpponent.x,
        y: snap.shadowOpponent.y,
        aimAngle: snap.shadowOpponent.aimAngle,
        walkPhase: now * 0.008,
        isMoving: true,
        attackSwing: 0,
        dashTime: 0,
        shieldActive: snap.shadowOpponent.shieldUntil > now,
        cloakColor: snap.shadowOpponent.cloakColor || '#f43f5e',
        now,
      });
    } else if (this.pvpShadowRig) {
      this.pvpShadowRig.root.visible = false;
    }

    if (snap.liveOpponent) {
      if (!this.pvpLiveRig) {
        this.pvpLiveRig = createCharacterRig(snap.liveOpponent.cloakColor || '#f43f5e', 'melee', false);
        this.pvpLiveRig.groundRingMat.color.set('#f43f5e');
        this.scene.add(this.pvpLiveRig.root);
      }
      this.pvpLiveRig.root.visible = true;
      updateCharacterRig(this.pvpLiveRig, {
        x: snap.liveOpponent.x,
        y: snap.liveOpponent.y,
        aimAngle: snap.liveOpponent.aimAngle,
        walkPhase: 0,
        isMoving: false,
        attackSwing: 0,
        dashTime: 0,
        shieldActive: false,
        cloakColor: snap.liveOpponent.cloakColor || '#f43f5e',
        now,
      });
    } else if (this.pvpLiveRig) {
      this.pvpLiveRig.root.visible = false;
    }
  }

  private syncMonsters(monsters: SimMonster[], now: number): void {
    const active = new Set<string>();
    for (const m of monsters) {
      active.add(m.uid);
      const expectedKey = monsterRigKey(m);
      let rig = this.monsterRigs.get(m.uid);
      if (rig && rig.kindKey !== expectedKey) {
        this.releaseDynamicGroup(rig.root);
        rig = undefined;
      }
      if (!rig) {
        rig = createMonsterRig(m);
        this.scene.add(rig.root);
        this.monsterRigs.set(m.uid, rig);
      }
      updateMonsterRig(rig, m, now);
    }
    for (const [uid, rig] of this.monsterRigs) {
      if (!active.has(uid)) {
        this.releaseDynamicGroup(rig.root);
        this.monsterRigs.delete(uid);
      }
    }
  }

  private syncAllies(allies: SimAllyUnit[], now: number): void {
    const active = new Set<string>();
    for (const a of allies) {
      active.add(a.uid);
      let entry = this.allyRigs.get(a.uid);
      if (entry && entry.kind !== a.kind) {
        this.scene.remove(entry.group);
        entry = undefined;
      }
      if (!entry) {
        const group = createAllyRig(a);
        this.scene.add(group);
        entry = { group, kind: a.kind };
        this.allyRigs.set(a.uid, entry);
      }
      entry.group.position.set(a.x, a.kind === 'pet' ? Math.abs(Math.sin(now * 0.01)) * 2 : 0, a.y);
      if (a.kind === 'turret') {
        entry.group.rotation.y = now * 0.002;
      }
    }
    for (const [uid, entry] of this.allyRigs) {
      if (!active.has(uid)) {
        this.scene.remove(entry.group);
        this.allyRigs.delete(uid);
      }
    }
  }

  private syncDrops(drops: SimDrop[], now: number): void {
    const active = new Set<string>();
    for (const d of drops) {
      active.add(d.id);
      let g = this.dropGroups.get(d.id);
      if (!g) {
        g = new THREE.Group();
        const col = d.color || '#facc15';
        const gem = new THREE.Mesh(
          this.sharedOctGeo,
          makeFlatMat(col, { emissive: col, emissiveIntensity: 0.9 })
        );
        gem.scale.setScalar(d.kind === 'item' ? 8 : 6);
        gem.position.y = 14;
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(1.8, 3.5, 42, 6, 1, true),
          new THREE.MeshBasicMaterial({
            color: col,
            transparent: true,
            opacity: d.kind === 'item' ? 0.42 : 0.22,
            depthWrite: false,
          })
        );
        beam.position.y = 21;
        g.add(gem, beam);
        this.scene.add(g);
        this.dropGroups.set(d.id, g);
      }
      g.position.set(d.x, Math.sin(now * 0.006 + d.x) * 3, d.y);
      g.children[0].rotation.y = now * 0.004;
    }
    for (const [id, g] of this.dropGroups) {
      if (!active.has(id)) {
        this.scene.remove(g);
        this.dropGroups.delete(id);
      }
    }
  }

  private syncProjectiles(projectiles: SimProjectile[], now: number): void {
    const active = new Set<string>();
    const glowTex = getSoftGlowTexture();
    for (const pr of projectiles) {
      active.add(pr.id);
      let entry = this.projectileMeshes.get(pr.id);
      if (!entry) {
        const col = pr.isCaptureOrb ? '#34d399' : pr.color || '#38bdf8';
        const group = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({ color: col });
        let trail: THREE.Mesh | null = null;

        if (pr.boomerang) {
          const mesh = new THREE.Mesh(this.sharedBoxGeo, mat);
          mesh.scale.set(pr.radius * 2.2, 4, pr.radius * 0.8);
          group.add(mesh);
        } else {
          const core = new THREE.Mesh(this.sharedSphereGeo, mat);
          core.scale.setScalar(Math.max(4.5, pr.radius));
          const sprite = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: glowTex,
              color: col,
              transparent: true,
              opacity: 0.85,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          const sSize = Math.max(18, pr.radius * 4.2);
          sprite.scale.set(sSize, sSize, 1);

          trail = new THREE.Mesh(
            this.sharedConeGeo,
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.48,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          trail.rotation.x = Math.PI / 2;
          const trLen = Math.max(10, pr.radius * 2.6);
          trail.scale.set(Math.max(3, pr.radius * 0.72), trLen, Math.max(3, pr.radius * 0.72));
          trail.position.z = -trLen * 0.7;

          group.add(core, sprite, trail);
          if (pr.isCaptureOrb) {
            const band = new THREE.Mesh(
              this.sharedRingGeo,
              new THREE.MeshBasicMaterial({ color: '#fde047', side: THREE.DoubleSide })
            );
            band.scale.setScalar(Math.max(6, pr.radius * 1.35));
            group.add(band);
          }
        }
        this.scene.add(group);
        entry = { group, trail, mat };
        this.projectileMeshes.set(pr.id, entry);
      }
      entry.group.position.set(pr.x, 18, pr.y);
      if (pr.boomerang) {
        entry.group.rotation.y = now * 0.025;
      } else if (Math.hypot(pr.vx, pr.vy) > 1) {
        entry.group.rotation.y = Math.PI / 2 - Math.atan2(pr.vy, pr.vx);
      }
    }
    for (const [id, entry] of this.projectileMeshes) {
      if (!active.has(id)) {
        this.scene.remove(entry.group);
        entry.mat.dispose();
        this.projectileMeshes.delete(id);
      }
    }
  }

  private releaseDynamicGroup(group: THREE.Group) {
    group.removeFromParent();
    group.traverse(obj => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (obj.geometry !== this.sharedPlaneGeo && obj.geometry !== this.sharedSphereGeo &&
          obj.geometry !== this.sharedRingGeo && obj.geometry !== this.sharedOctGeo) obj.geometry.dispose();
      obj.material.dispose();
    });
  }

  private syncZoneFx(fxList: SimZoneFx[], now: number): void {
    const active = new Set<string>();
    const runeTex = getRuneCircleTexture();
    for (const fx of fxList) {
      active.add(fx.id);
      let g = this.fxGroups.get(fx.id);
      const ratio = Math.max(0, Math.min(1, fx.life / Math.max(0.05, fx.maxLife)));
      if (!g) {
        g = new THREE.Group();
        const col = fx.color || '#38bdf8';

        if (fx.kind === 'slash') {
          const arcGeo = new THREE.RingGeometry(Math.max(12, fx.radius * 0.45), fx.radius, 22, 1, -0.95, 1.9);
          const arc = new THREE.Mesh(
            arcGeo,
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.78,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          arc.rotation.x = -Math.PI / 2;
          arc.rotation.z = -fx.angle;
          arc.position.y = 14;
          const coreArc = new THREE.Mesh(
            new THREE.RingGeometry(Math.max(14, fx.radius * 0.8), fx.radius, 20, 1, -0.85, 1.7),
            new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72, side: THREE.DoubleSide })
          );
          coreArc.rotation.x = -Math.PI / 2;
          coreArc.rotation.z = -fx.angle;
          coreArc.position.y = 14.5;
          g.add(arc, coreArc);
        } else if (fx.kind === 'beam') {
          const outer = new THREE.Mesh(
            new THREE.BoxGeometry(fx.radius, 12, 30),
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.65,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          outer.position.set(Math.cos(fx.angle) * (fx.radius / 2), 18, Math.sin(fx.angle) * (fx.radius / 2));
          outer.rotation.y = -fx.angle;
          const inner = new THREE.Mesh(
            new THREE.BoxGeometry(fx.radius, 6, 12),
            new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 })
          );
          inner.position.copy(outer.position);
          inner.rotation.copy(outer.rotation);
          g.add(outer, inner);
        } else if (fx.kind === 'sword_orbit') {
          // Each simulation entry already describes a single orbiting impact point.
          const shard = new THREE.Mesh(this.sharedOctGeo, new THREE.MeshBasicMaterial({ color: '#fff9de' }));
          shard.scale.set(5, 23, 4);
          shard.position.y = 27;
          shard.rotation.x = 0.65;
          const aura = new THREE.Mesh(this.sharedOctGeo, new THREE.MeshBasicMaterial({
            color: col, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false,
          }));
          aura.scale.set(9, 29, 8);
          aura.rotation.copy(shard.rotation);
          aura.position.copy(shard.position);
          const trail = new THREE.Mesh(new THREE.RingGeometry(Math.max(1, fx.radius - 5), fx.radius + 5, 32, 1, 0, 0.76),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55,
              blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
          trail.rotation.x = -Math.PI / 2;
          trail.position.set(-fx.radius, 22, 0);
          g.add(shard, aura, trail);
        } else if (fx.kind === 'meteor_rain') {
          const groundRune = new THREE.Mesh(
            this.sharedPlaneGeo,
            new THREE.MeshBasicMaterial({
              map: runeTex,
              color: '#f97316',
              transparent: true,
              opacity: 0.75,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          groundRune.rotation.x = -Math.PI / 2;
          groundRune.scale.setScalar(fx.radius * 2);
          groundRune.position.y = 2.2;
          const meteor = new THREE.Mesh(
            new THREE.IcosahedronGeometry(17, 1),
            makeFlatMat('#f97316', { emissive: '#ef4444', emissiveIntensity: 1.5 })
          );
          meteor.position.y = 240;
          const tail = new THREE.Mesh(new THREE.ConeGeometry(17, 134, 12),
            new THREE.MeshBasicMaterial({ color: '#ffb649', transparent: true, opacity: 0.68,
              depthWrite: false, blending: THREE.AdditiveBlending }));
          tail.position.y = 76;
          meteor.add(tail);
          meteor.rotation.z = -0.36;
          g.add(groundRune, meteor);
        } else if (fx.kind === 'black_hole') {
          const core = new THREE.Mesh(this.sharedSphereGeo, new THREE.MeshBasicMaterial({ color: '#05040a' }));
          core.scale.setScalar(Math.max(16, fx.radius * 0.25));
          core.position.y = 22;
          const acc = new THREE.Mesh(
            new THREE.TorusGeometry(Math.max(24, fx.radius * 0.48), 4.5, 8, 28),
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.85,
              blending: THREE.AdditiveBlending,
            })
          );
          acc.rotation.x = Math.PI * 0.38;
          acc.position.y = 22;
          const runeDisc = new THREE.Mesh(
            this.sharedPlaneGeo,
            new THREE.MeshBasicMaterial({
              map: runeTex,
              color: col,
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          runeDisc.rotation.x = -Math.PI / 2;
          runeDisc.scale.setScalar(fx.radius * 2);
          runeDisc.position.y = 2.4;
          g.add(core, acc, runeDisc);
        } else {
          // AOE, formation, trap, time_freeze, blood_nova with ornate rotating rune circle
          const runeDisc = new THREE.Mesh(
            this.sharedPlaneGeo,
            new THREE.MeshBasicMaterial({
              map: runeTex,
              color: col,
              transparent: true,
              opacity: 0.75,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          runeDisc.rotation.x = -Math.PI / 2;
          runeDisc.scale.setScalar(fx.radius * 2);
          runeDisc.position.y = 2.4;

          const ring = new THREE.Mesh(
            this.sharedRingGeo,
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.82,
              side: THREE.DoubleSide,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.scale.setScalar(fx.radius);
          ring.position.y = 2.8;
          const crystals = new THREE.InstancedMesh(this.sharedOctGeo, new THREE.MeshBasicMaterial({
            color: col, transparent: true, opacity: 0.76, blending: THREE.AdditiveBlending, depthWrite: false,
          }), 24);
          const matrix = new THREE.Matrix4();
          for (let i = 0; i < 24; i++) {
            const a = i * Math.PI / 12;
            const height = fx.kind === 'time_freeze' ? 26 : i % 3 ? 5 : 12;
            matrix.makeScale(3, height, 3);
            matrix.setPosition(Math.cos(a) * fx.radius * 0.93, height, Math.sin(a) * fx.radius * 0.93);
            crystals.setMatrixAt(i, matrix);
          }
          g.add(runeDisc, ring, crystals);
        }
        this.scene.add(g);
        this.fxGroups.set(fx.id, g);
      }

      g.position.set(fx.x, 0, fx.y);
      if (fx.kind === 'sword_orbit') {
        g.rotation.y = -fx.angle;
      } else if (fx.kind === 'meteor_rain' && g.children[1]) {
        const meteor = g.children[1];
        meteor.visible = Boolean(fx.meteorTarget);
        if (fx.meteorTarget) {
          const height = Math.max(0, (fx.tickTimer ?? 0) / 0.34) * 255;
          meteor.position.set(fx.meteorTarget.x - fx.x + height * 0.376, 14 + height, fx.meteorTarget.y - fx.y);
        }
        g.children[0].rotation.z = now * 0.002;
      } else if (fx.kind === 'black_hole') {
        if (g.children[1]) g.children[1].rotation.z = now * 0.008;
        if (g.children[2]) g.children[2].rotation.z = -now * 0.003;
      } else if (fx.kind === 'slash' || fx.kind === 'beam') {
        const fade = Math.min(1, ratio * 2.5);
        for (const mesh of g.children) {
          if (mesh instanceof THREE.Mesh) mesh.material.opacity = fade * (mesh === g.children[0] ? 0.65 : 0.9);
        }
        if (fx.kind === 'slash') {
          g.rotation.y = (ratio - 0.5) * 0.72;
          g.scale.setScalar(1 - 0.38 * ratio * ratio);
        } else {
          g.scale.y = 0.3 + Math.sin(ratio * Math.PI);
        }
      } else if (g.children[0]) {
        g.children[0].rotation.z = now * 0.0015;
        const crystals = g.children[2] as THREE.InstancedMesh;
        crystals.rotation.y = -now * 0.0018;
        crystals.position.y = 4 + 12 * Math.sin(Math.PI * ratio);
        const pulse = fx.kind === 'blood_nova' || fx.kind === 'aoe';
        crystals.scale.setScalar(pulse ? 1 - ratio * ratio * 0.68 : 1);
        for (const child of g.children) {
          if (child instanceof THREE.Mesh) child.material.opacity = 0.78 * Math.min(1, ratio * 4);
        }
      }
    }
    for (const [id, g] of this.fxGroups) {
      if (!active.has(id)) {
        this.releaseDynamicGroup(g);
        this.fxGroups.delete(id);
      }
    }
  }

  private syncVfx3D(vfx: VfxSystem, now: number): void {
    // 1. 3D Additive Particles (zero per-frame alloc)
    const particles = vfx.getParticles();
    const pLen = Math.min(this.vfxParticleMax, particles.length);
    for (let i = 0; i < pLen; i++) {
      const p = particles[i];
      const idx = i * 3;
      const age = 1 - Math.max(0, Math.min(1, p.life / Math.max(0.04, p.maxLife)));
      this.vfxParticlePos[idx] = p.x;
      this.vfxParticlePos[idx + 1] = (p.shape === 'smoke' ? 14 : 18) + age * 28;
      this.vfxParticlePos[idx + 2] = p.y;
      this.tmpColorA.set(p.color || '#ffffff');
      const alpha = Math.max(0.08, Math.min(1, p.alpha * (1 - age * 0.85)));
      this.vfxParticleCol[idx] = this.tmpColorA.r * alpha;
      this.vfxParticleCol[idx + 1] = this.tmpColorA.g * alpha;
      this.vfxParticleCol[idx + 2] = this.tmpColorA.b * alpha;
    }
    (this.vfxParticleGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.vfxParticleGeo.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
    this.vfxParticleGeo.setDrawRange(0, pLen);

    // 2. 3D Expanding Shockwave Rings
    const shockwaves = vfx.getShockwaves();
    for (let i = 0; i < this.vfxRingPool.length; i++) {
      const slot = this.vfxRingPool[i];
      if (i < shockwaves.length) {
        const sw = shockwaves[i];
        const t = 1 - Math.max(0, Math.min(1, sw.life / Math.max(0.05, sw.maxLife)));
        const r = Math.max(2, sw.startRadius + (sw.endRadius - sw.startRadius) * t);
        slot.mesh.visible = true;
        slot.mesh.position.set(sw.x, 3.0, sw.y);
        slot.mesh.scale.setScalar(r);
        slot.mat.color.set(sw.color || '#38bdf8');
        slot.mat.opacity = Math.max(0, 0.85 * (1 - t));
      } else {
        slot.mesh.visible = false;
      }
    }

    // 3. 3D Ground Decals (Scorch / Frost / Poison / Runes)
    const decals = vfx.getDecals();
    const runeTex = getRuneCircleTexture();
    const glowTex = getSoftGlowTexture();
    for (let i = 0; i < this.vfxDecalPool.length; i++) {
      const slot = this.vfxDecalPool[i];
      if (i < decals.length) {
        const dc = decals[i];
        const fade = Math.max(0, Math.min(1, dc.life / Math.max(0.1, dc.maxLife)));
        slot.mesh.visible = true;
        slot.mesh.position.set(dc.x, 1.4, dc.y);
        slot.mesh.scale.setScalar(dc.radius * 2);
        slot.mesh.rotation.z = dc.rotation + (dc.kind === 'rune' ? now * 0.001 : 0);
        const targetTex = dc.kind === 'rune' ? runeTex : glowTex;
        if (slot.mat.map !== targetTex) {
          slot.mat.map = targetTex;
          slot.mat.needsUpdate = true;
        }
        slot.mat.color.set(dc.color || '#f97316');
        slot.mat.opacity = fade * 0.55;
      } else {
        slot.mesh.visible = false;
      }
    }

    // 4. 3D Dash Afterimages
    const afters = vfx.getAfterimages();
    for (let i = 0; i < this.vfxAfterimagePool.length; i++) {
      const slot = this.vfxAfterimagePool[i];
      if (i < afters.length) {
        const af = afters[i];
        const fade = Math.max(0, Math.min(1, af.life / Math.max(0.05, af.maxLife)));
        slot.mesh.visible = true;
        slot.mesh.position.set(af.x, 18, af.y);
        slot.mesh.rotation.y = Math.PI / 2 - af.aimAngle;
        slot.mat.color.set(af.auraColor || af.cloakColor || '#38bdf8');
        slot.mat.opacity = fade * 0.42;
      } else {
        slot.mesh.visible = false;
      }
    }

    // 5. 3D Lightning Bolts
    while (this.vfxLightningGroup.children.length > 0) {
      const ch = this.vfxLightningGroup.children[0];
      this.vfxLightningGroup.remove(ch);
      if (ch instanceof THREE.Line) {
        ch.geometry.dispose();
        (ch.material as THREE.Material).dispose();
      }
    }
    const bolts = vfx.getLightnings();
    for (const lb of bolts) {
      if (lb.points.length < 2) continue;
      const pts = lb.points.map((pt, idx) => {
        const arcY = idx === 0 || idx === lb.points.length - 1 ? 18 : 24 + (idx % 2) * 8;
        return new THREE.Vector3(pt.x, arcY, pt.y);
      });
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: lb.color || '#7dd3fc',
        transparent: true,
        opacity: Math.max(0.1, lb.life / Math.max(0.04, lb.maxLife)),
      });
      this.vfxLightningGroup.add(new THREE.Line(geo, mat));
    }
  }

  private syncAimPreview(p: SkillAimPreview | null, now: number): void {
    while (this.aimPreviewGroup.children.length > 0) {
      const ch = this.aimPreviewGroup.children[0];
      this.aimPreviewGroup.remove(ch);
      if (ch instanceof THREE.Mesh) {
        ch.geometry.dispose();
        if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose());
        else ch.material.dispose();
      }
    }
    if (!p) return;

    const col = p.canCast ? p.color || '#38bdf8' : '#f43f5e';
    const pulseOpacity = 0.25 + Math.sin(now * 0.01) * 0.07;

    const addDiscAndRing = (wx: number, wz: number, r: number) => {
      const fill = new THREE.Mesh(
        new THREE.CircleGeometry(r, 28),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: pulseOpacity, side: THREE.DoubleSide, depthWrite: false })
      );
      fill.rotation.x = -Math.PI / 2;
      fill.position.set(wx, 2.2, wz);

      const border = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(2, r - 3.5), r, 28),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
      );
      border.rotation.x = -Math.PI / 2;
      border.position.set(wx, 2.5, wz);
      this.aimPreviewGroup.add(fill, border);
    };

    if (p.shape === 'aoe_cursor') {
      const rangeRing = new THREE.Mesh(
        new THREE.RingGeometry(Math.max(4, p.range - 2), p.range, 40),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
      );
      rangeRing.rotation.x = -Math.PI / 2;
      rangeRing.position.set(p.originX, 2.0, p.originY);
      this.aimPreviewGroup.add(rangeRing);
      addDiscAndRing(p.targetX, p.targetY, p.radius);
    } else if (p.shape === 'aoe_self') {
      addDiscAndRing(p.originX, p.originY, p.radius);
    } else if (p.shape === 'triple_aoe' && p.tripleCenters) {
      for (const c of p.tripleCenters) {
        addDiscAndRing(c.x, c.y, p.radius);
      }
    } else if (p.shape === 'cone') {
      const half = p.halfAngle ?? 1.2;
      // CircleGeometry thetaStart=0 is +X in XY, after rotX(-PI/2) +X stays +X and +Y goes to -Z
      // So rotation.z = -p.angle aligns local +X sector to aimAngle in XZ!
      const sector = new THREE.Mesh(
        new THREE.CircleGeometry(p.range, 24, -half, half * 2),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: pulseOpacity, side: THREE.DoubleSide, depthWrite: false })
      );
      sector.rotation.x = -Math.PI / 2;
      sector.rotation.z = -p.angle;
      sector.position.set(p.originX, 2.4, p.originY);
      this.aimPreviewGroup.add(sector);
    } else if (p.shape === 'beam') {
      const w = Math.max(28, p.range * Math.tan(p.halfAngle ?? 0.24) * 0.7);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(p.range, w),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.rotation.z = -p.angle;
      plane.position.set(
        p.originX + Math.cos(p.angle) * (p.range / 2),
        2.4,
        p.originY + Math.sin(p.angle) * (p.range / 2)
      );
      this.aimPreviewGroup.add(plane);
    } else if (p.shape === 'lines') {
      const angles = p.lineAngles ?? [p.angle];
      for (const ang of angles) {
        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(p.range, 10),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
        );
        plane.rotation.x = -Math.PI / 2;
        plane.rotation.z = -ang;
        plane.position.set(
          p.originX + Math.cos(ang) * (p.range / 2),
          2.4,
          p.originY + Math.sin(ang) * (p.range / 2)
        );
        this.aimPreviewGroup.add(plane);
      }
    } else if (p.shape === 'dash_aoe') {
      const dist = Math.hypot(p.targetX - p.originX, p.targetY - p.originY);
      if (dist > 8) {
        const ang = Math.atan2(p.targetY - p.originY, p.targetX - p.originX);
        const strip = new THREE.Mesh(
          new THREE.PlaneGeometry(dist, 22),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
        );
        strip.rotation.x = -Math.PI / 2;
        strip.rotation.z = -ang;
        strip.position.set((p.originX + p.targetX) / 2, 2.2, (p.originY + p.targetY) / 2);
        this.aimPreviewGroup.add(strip);
      }
      addDiscAndRing(p.targetX, p.targetY, p.radius);
    }
  }

  public dispose(): void {
    if (this.staticZone) {
      this.scene.remove(this.staticZone.group);
      this.staticZone.dispose();
      this.staticZone = null;
    }
    this.clearDynamicZonePools();
    this.sharedSphereGeo.dispose();
    this.sharedOctGeo.dispose();
    this.sharedRingGeo.dispose();
    this.sharedCircleGeo.dispose();
    this.sharedBoxGeo.dispose();
    this.sharedConeGeo.dispose();
    this.sharedPlaneGeo.dispose();
    this.sharedCapsuleGeo.dispose();
    this.vfxParticleGeo.dispose();
    this.vfxParticleMat.dispose();
    for (const r of this.vfxRingPool) {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    }
    for (const d of this.vfxDecalPool) {
      this.scene.remove(d.mesh);
      d.mat.dispose();
    }
    for (const a of this.vfxAfterimagePool) {
      this.scene.remove(a.mesh);
      a.mat.dispose();
    }
    this.vfxRingPool = [];
    this.vfxDecalPool = [];
    this.vfxAfterimagePool = [];
    this.skyDome.geometry.dispose();
    this.skyMat.dispose();
    this.atmoGeo.dispose();
    this.atmoMat.dispose();
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.playerSilhouetteMat.dispose();
    if (this.envRT) {
      this.envRT.dispose();
      this.envRT = null;
    }
    this.bloomPass?.dispose();
    this.bloomPass = null;
    this.outputPass?.dispose();
    this.outputPass = null;
    this.composer?.dispose();
    this.composer = null;
    disposeMaterialCaches();
    this.renderer.dispose();
  }
}
