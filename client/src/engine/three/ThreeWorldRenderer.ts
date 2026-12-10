import * as THREE from 'three';
import type { ZoneId } from '../../../../shared/types';
import {
  createSkyDomeTexture,
  disposeMaterialCaches,
  getArchTextureSet,
  getWaterBumpTexture,
  getZoneTheme3D,
  makeFlatMat,
} from './AlbionMaterials';
import {
  buildZoneStaticScene,
  createAllyRig,
  createCaravanRig,
  createCharacterRig,
  createMonsterRig,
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

  // Dynamic entity pools
  private playerRig: CharacterRig3D;
  private pvpShadowRig: CharacterRig3D | null = null;
  private pvpLiveRig: CharacterRig3D | null = null;
  private onlineRigs = new Map<string, CharacterRig3D>();
  private monsterRigs = new Map<string, MonsterRig3D>();
  private allyRigs = new Map<string, { group: THREE.Group; kind: string }>();
  private projectileMeshes = new Map<string, { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }>();
  private dropGroups = new Map<string, THREE.Group>();
  private fxGroups = new Map<string, THREE.Group>();
  private shrineGroups = new Map<string, { group: THREE.Group; mat: THREE.MeshStandardMaterial }>();
  private resourceGroups = new Map<string, THREE.Group>();
  private cityGroups = new Map<string, THREE.Group>();
  private tombstoneGroups = new Map<string, THREE.Group>();
  private farmPlotMeshes: THREE.Group[] = [];
  private farmPlotsGroup = new THREE.Group();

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
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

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

    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 25, 6200);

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
    this.sunLight.shadow.bias = -0.0006;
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
    this.scene.add(this.farmPlotsGroup);
    this.scene.add(this.aimPreviewGroup);
  }

  public adjustZoom(deltaY: number): void {
    const step = deltaY > 0 ? 0.09 : -0.09;
    this.zoom = Math.max(0.55, Math.min(1.85, this.zoom + step));
  }

  public getZoom(): number {
    return this.zoom;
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

    const camH = 520 * this.zoom;
    const camZOffset = 465 * this.zoom;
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

    // 3. Animate Portals, Water Ripples, Banners, Flames & Atmospheric Particles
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
    }

    const posAttr = this.atmoGeo.getAttribute('position') as THREE.BufferAttribute;
    const pArr = posAttr.array as Float32Array;
    const pCount = this.atmoOffsets.length / 3;
    const stepDt = Math.max(0.001, dt);
    for (let i = 0; i < pCount; i++) {
      const idx = i * 3;
      if (this.particleKind === 'snow') {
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

    // 4. Sync Local Player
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
      relicCarrierActive: snap.relicCarrierActive,
      isSleeping: Boolean(snap.char.systemState?.isSleeping),
      now,
    });

    // 5. Sync Dynamic World Elements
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
    this.syncAimPreview(snap.aimPreview, now);

    this.renderer.render(this.scene, this.camera);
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
    clearMap(this.monsterRigs, (v) => v.root);
    clearMap(this.allyRigs, (v) => v.group);
    clearMap(this.projectileMeshes, (v) => v.mesh);
    clearMap(this.dropGroups, (v) => v);
    clearMap(this.fxGroups, (v) => v);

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

        const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(36, 0), bodyMat);
        torso.scale.set(1.1, 1.35, 1.0);
        torso.position.y = 56;
        torso.castShadow = true;

        const head = new THREE.Mesh(new THREE.BoxGeometry(30, 28, 32), makeFlatMat('#1e293b'));
        head.position.set(0, 102, 8);
        head.castShadow = true;

        const hornL = new THREE.Mesh(new THREE.ConeGeometry(8, 38, 5), glowMat);
        hornL.position.set(-18, 126, 6);
        hornL.rotation.z = 0.42;
        const hornR = hornL.clone();
        hornR.position.x = 18;
        hornR.rotation.z = -0.42;

        const auraRing = new THREE.Mesh(
          new THREE.RingGeometry(Math.max(46, wb.radius), Math.max(54, wb.radius + 8), 32),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
        );
        auraRing.rotation.x = -Math.PI / 2;
        auraRing.position.y = 1.6;

        g.add(torso, head, hornL, hornR, auraRing);
        this.scene.add(g);
        this.worldBossGroup = g;
      }
      this.worldBossGroup.visible = true;
      this.worldBossGroup.position.set(wb.x, Math.sin(now * 0.004) * 3, wb.y);
      this.worldBossGroup.rotation.y = Math.PI / 2 - Math.atan2(snap.playerY - wb.y, snap.playerX - wb.x);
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
      const expectedKey = `${m.isDummy ? 'dummy' : m.isBoss ? 'boss' : m.behavior}:${m.color}`;
      let rig = this.monsterRigs.get(m.uid);
      if (rig && rig.kindKey !== expectedKey) {
        this.scene.remove(rig.root);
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
        this.scene.remove(rig.root);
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
    for (const pr of projectiles) {
      active.add(pr.id);
      let entry = this.projectileMeshes.get(pr.id);
      if (!entry) {
        const col = pr.isCaptureOrb ? '#34d399' : pr.color || '#38bdf8';
        const mat = new THREE.MeshBasicMaterial({ color: col });
        const mesh = new THREE.Mesh(pr.boomerang ? this.sharedBoxGeo : this.sharedSphereGeo, mat);
        if (pr.boomerang) {
          mesh.scale.set(pr.radius * 2.2, 4, pr.radius * 0.8);
        } else {
          mesh.scale.setScalar(Math.max(4.5, pr.radius));
        }
        this.scene.add(mesh);
        entry = { mesh, mat };
        this.projectileMeshes.set(pr.id, entry);
      }
      entry.mesh.position.set(pr.x, 18, pr.y);
      if (pr.boomerang) {
        entry.mesh.rotation.y = now * 0.025;
      }
    }
    for (const [id, entry] of this.projectileMeshes) {
      if (!active.has(id)) {
        this.scene.remove(entry.mesh);
        entry.mat.dispose();
        this.projectileMeshes.delete(id);
      }
    }
  }

  private syncZoneFx(fxList: SimZoneFx[], now: number): void {
    const active = new Set<string>();
    for (const fx of fxList) {
      active.add(fx.id);
      let g = this.fxGroups.get(fx.id);
      const ratio = Math.max(0, Math.min(1, fx.life / Math.max(0.05, fx.maxLife)));
      if (!g) {
        g = new THREE.Group();
        const col = fx.color || '#38bdf8';

        if (fx.kind === 'slash') {
          const arcGeo = new THREE.RingGeometry(Math.max(12, fx.radius * 0.45), fx.radius, 18, 1, -0.9, 1.8);
          const arc = new THREE.Mesh(
            arcGeo,
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
          );
          arc.rotation.x = -Math.PI / 2;
          arc.rotation.z = -fx.angle;
          arc.position.y = 14;
          g.add(arc);
        } else if (fx.kind === 'beam') {
          const beam = new THREE.Mesh(
            new THREE.BoxGeometry(fx.radius, 10, 26),
            new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75 })
          );
          beam.position.set(Math.cos(fx.angle) * (fx.radius / 2), 18, Math.sin(fx.angle) * (fx.radius / 2));
          beam.rotation.y = -fx.angle;
          g.add(beam);
        } else if (fx.kind === 'sword_orbit') {
          for (let i = 0; i < 4; i++) {
            const blade = new THREE.Mesh(
              new THREE.BoxGeometry(5, 22, 2.5),
              new THREE.MeshBasicMaterial({ color: col })
            );
            const ang = (i / 4) * Math.PI * 2;
            blade.position.set(Math.cos(ang) * fx.radius, 22, Math.sin(ang) * fx.radius);
            blade.rotation.y = -ang;
            g.add(blade);
          }
        } else if (fx.kind === 'meteor_rain') {
          const groundRing = new THREE.Mesh(
            this.sharedRingGeo,
            new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.7, side: THREE.DoubleSide })
          );
          groundRing.rotation.x = -Math.PI / 2;
          groundRing.scale.setScalar(fx.radius);
          groundRing.position.y = 2;
          const meteor = new THREE.Mesh(
            this.sharedSphereGeo,
            makeFlatMat('#f97316', { emissive: '#ef4444', emissiveIntensity: 1.4 })
          );
          meteor.scale.setScalar(20);
          meteor.position.y = 240;
          g.add(groundRing, meteor);
        } else {
          // AOE, formation, trap, black_hole, time_freeze, blood_nova
          const disc = new THREE.Mesh(
            this.sharedCircleGeo,
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: fx.kind === 'black_hole' ? 0.55 : 0.24,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          );
          disc.rotation.x = -Math.PI / 2;
          disc.scale.setScalar(fx.radius);
          disc.position.y = 2.2;

          const ring = new THREE.Mesh(
            this.sharedRingGeo,
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.8,
              side: THREE.DoubleSide,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.scale.setScalar(fx.radius);
          ring.position.y = 2.6;
          g.add(disc, ring);
        }
        this.scene.add(g);
        this.fxGroups.set(fx.id, g);
      }

      g.position.set(fx.x, 0, fx.y);
      if (fx.kind === 'sword_orbit') {
        g.rotation.y = now * 0.008;
      } else if (fx.kind === 'meteor_rain' && g.children[1]) {
        g.children[1].position.y = 14 + ratio * 230;
      } else if (fx.kind === 'slash' || fx.kind === 'beam') {
        g.scale.setScalar(0.85 + (1 - ratio) * 0.35);
      }
    }
    for (const [id, g] of this.fxGroups) {
      if (!active.has(id)) {
        this.scene.remove(g);
        this.fxGroups.delete(id);
      }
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
    this.skyDome.geometry.dispose();
    this.skyMat.dispose();
    this.atmoGeo.dispose();
    this.atmoMat.dispose();
    if (this.envRT) {
      this.envRT.dispose();
      this.envRT = null;
    }
    disposeMaterialCaches();
    this.renderer.dispose();
  }
}
