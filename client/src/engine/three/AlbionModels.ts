import { horseCart, marketTrade, merchantBooth } from './MarketStreet';
import { courtyardInn, createTownPet, yardFence } from './StreetLife';
import { masonry } from './CityMaterials';
import { buildSkyline, roofGeometry } from './CitySkyline';
import { MONSTER_FORMS } from '../../../../shared/monsters';
import * as THREE from 'three';
import type { CharacterGender, RaceId, RankTier, WeaponStyle, ZoneId } from '../../../../shared/types';
import { RANK_META } from '../../../../shared/ranks';
import { HUB_STATIONS, STARTER_SAFE_RADIUS, ZONES } from '../../../../shared/zones';
import type {
  ObstacleRect,
  WorldRoad,
  WorldSettlement,
  ZoneLayout,
} from '../ProceduralMap';
import type { SimAllyUnit, SimMonster } from '../Renderer';
import {
  createPaintedGroundTextureSet,
  getArchTextureSet,
  getRuneCircleTexture,
  getSoftGlowTexture,
  getSoftSelectionRingTexture,
  getZoneTheme3D,
  makeFlatMat,
  type ObstacleTheme,
} from './AlbionMaterials';
import {
  applyFoliageShader,
  applyMacroTerrainShader,
  createArmorTorsoGeo,
  createCurvedCapeGeo,
  createDragonWingGeo,
  createGabledRoofGeo,
  createOrganicLakeGeo,
  createOrganicRockGeo,
  createPagodaRoofGeo,
  createSculptedBladeGeo,
  createStylizedWaterMaterial,
} from './AlbionShaders';

function seededRand(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedAoTex: THREE.CanvasTexture | null = null;
function getContactAoTexture(): THREE.CanvasTexture {
  if (cachedAoTex) return cachedAoTex;
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(8, 7, 6, 0.58)');
  g.addColorStop(0.55, 'rgba(8, 7, 6, 0.25)');
  g.addColorStop(1, 'rgba(8, 7, 6, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedAoTex = tex;
  return tex;
}

function makeContactAoDisc(radius: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: getContactAoTexture(),
    transparent: true,
    depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.6;
  return m;
}

// =========================================================================
// 1. SCULPTED PBR 3D HUMANOID RIG (PLAYER & ONLINE PLAYERS)
// =========================================================================

export interface CharacterRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  torsoMat: THREE.MeshStandardMaterial;
  cloakMat: THREE.MeshStandardMaterial;
  cloak: THREE.Mesh;
  head: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftPad: THREE.Mesh;
  rightPad: THREE.Mesh;
  weaponGroup: THREE.Group;
  weaponAura: THREE.Mesh;
  weaponAuraMat: THREE.MeshBasicMaterial;
  offhandGroup: THREE.Group;
  raceGroup: THREE.Group;
  raceId?: string;
  gender?: CharacterGender;
  weaponStyle: WeaponStyle;
  shieldSphere: THREE.Mesh;
  groundRing: THREE.Mesh;
  groundRingMat: THREE.MeshBasicMaterial;
  relicHalo: THREE.Mesh;
}

function buildWeaponMesh(style: WeaponStyle): { group: THREE.Group; aura: THREE.Mesh; auraMat: THREE.MeshBasicMaterial } {
  const g = new THREE.Group();
  const handleMat = makeFlatMat('#5c3d24', { roughness: 0.85, pbrSet: getArchTextureSet('bark'), bumpScale: 0.8 });
  const steelMat = makeFlatMat('#e2e8f0', { roughness: 0.22, metalness: 0.86, envMapIntensity: 1.5 });
  const goldMat = makeFlatMat('#e5b44c', { roughness: 0.25, metalness: 0.82, envMapIntensity: 1.4 });
  const auraMat = new THREE.MeshBasicMaterial({
    color: '#d4a853',
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  let aura: THREE.Mesh;

  if (style === 'ranged') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.7, 36, 10), handleMat);
    staff.position.set(0, 8, 4);
    staff.rotation.x = Math.PI * 0.14;
    staff.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.0, 4, 8), goldMat);
    collar.position.set(0, 22, 9);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(4.4, 1),
      makeFlatMat('#38bdf8', {
        emissive: '#0ea5e9',
        emissiveIntensity: 1.2,
        roughness: 0.15,
        metalness: 0.2,
      })
    );
    gem.position.set(0, 27, 10.5);
    aura = new THREE.Mesh(new THREE.SphereGeometry(7.2, 10, 8), auraMat);
    aura.position.copy(gem.position);
    g.add(staff, collar, gem, aura);
  } else if (style === 'spread') {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(11.5, 1.35, 8, 16, Math.PI * 1.15),
      handleMat
    );
    arc.position.set(0, 2, 7);
    arc.rotation.y = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.58;
    arc.castShadow = true;
    const string = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 21, 6),
      makeFlatMat('#f1f5f9', { roughness: 0.5 })
    );
    string.position.set(0, 2, 2);
    aura = new THREE.Mesh(new THREE.TorusGeometry(12.2, 2.0, 6, 16, Math.PI * 1.15), auraMat);
    aura.position.copy(arc.position);
    aura.rotation.copy(arc.rotation);
    g.add(arc, string, aura);
  } else if (style === 'beam') {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 24, 10), goldMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 2, 12);
    barrel.castShadow = true;
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 12, 10),
      makeFlatMat('#c084fc', { emissive: '#a855f7', emissiveIntensity: 1.3, roughness: 0.18 })
    );
    core.position.set(0, 2, 23);
    aura = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 26, 8), auraMat);
    aura.rotation.x = Math.PI / 2;
    aura.position.set(0, 2, 13);
    g.add(barrel, core, aura);
  } else {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 8, 8), handleMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0, 1, 4);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.2, 2.6), goldMat);
    guard.position.set(0, 1, 8.5);
    const blade = new THREE.Mesh(createSculptedBladeGeo(25, 4.2), steelMat);
    blade.position.set(0, 0.5, 9.5);
    blade.castShadow = true;
    aura = new THREE.Mesh(createSculptedBladeGeo(27, 6.2), auraMat);
    aura.position.set(0, 0.3, 9.0);
    g.add(grip, guard, blade, aura);
  }

  aura.visible = false;
  return { group: g, aura, auraMat };
}

function buildRaceAccessory3D(raceId: string): THREE.Group {
  const g = new THREE.Group();
  const id = raceId.toLowerCase();
  if (id.includes('demon') || id.includes('ma_') || id.includes('asura') || id.includes('devil') || id.includes('oni')) {
    const hornMat = makeFlatMat('#7f1d1d', { emissive: '#dc2626', emissiveIntensity: 0.45, roughness: 0.35 });
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(1.4, 7.5, 7), hornMat);
      horn.position.set(side * 4.2, 37.5, 0.5);
      horn.rotation.z = side * -0.48;
      horn.rotation.x = 0.25;
      g.add(horn);
    }
  } else if (id.includes('heaven') || id.includes('thien') || id.includes('primordial') || id.includes('hong_mong') || id.includes('angel') || id.includes('celestial')) {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.75, 8, 20),
      makeFlatMat('#fde047', { emissive: '#facc15', emissiveIntensity: 1.1, roughness: 0.2 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 41, -0.5);
    g.add(halo);
  } else if (id.includes('dragon') || id.includes('long_toc')) {
    const dHornMat = makeFlatMat('#f59e0b', { emissive: '#d97706', emissiveIntensity: 0.5, metalness: 0.5 });
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(1.2, 9.2, 6), dHornMat);
      horn.position.set(side * 3.6, 38.2, -1.2);
      horn.rotation.z = side * -0.35;
      horn.rotation.x = -0.38;
      g.add(horn);
    }
  } else if (id.includes('mecha') || id.includes('co_gioi') || id.includes('cyber')) {
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 2.2, 2.2),
      makeFlatMat('#38bdf8', { emissive: '#0ea5e9', emissiveIntensity: 1.4, roughness: 0.15 })
    );
    visor.position.set(0, 32, 4.9);
    g.add(visor);
  } else if (id.includes('ghost') || id.includes('quy') || id.includes('undead') || id.includes('bang')) {
    const wispColor = id.includes('bang') ? '#7dd3fc' : '#c084fc';
    const wispMat = makeFlatMat(wispColor, { emissive: wispColor, emissiveIntensity: 1.25 });
    for (let i = 0; i < 2; i++) {
      const wisp = new THREE.Mesh(new THREE.OctahedronGeometry(1.9, 0), wispMat);
      wisp.position.set(i === 0 ? -11 : 11, 29, -3);
      g.add(wisp);
    }
  }
  return g;
}

export function createCharacterRig(
  cloakColor: string,
  weaponStyle: WeaponStyle = 'melee',
  isLocalPlayer = false
): CharacterRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(makeContactAoDisc(18));

  const skinMat = makeFlatMat('#eab996', { roughness: 0.62, metalness: 0.04 });
  const armorMat = makeFlatMat(isLocalPlayer ? '#46586e' : '#524b44', {
    roughness: 0.38,
    metalness: 0.56,
    envMapIntensity: 1.3,
  });
  const leatherMat = makeFlatMat('#4a3221', { roughness: 0.82, metalness: 0.08 });
  const bootMat = makeFlatMat('#2b1e16', { roughness: 0.72, metalness: 0.16 });
  const goldTrimMat = makeFlatMat('#d4a853', { roughness: 0.28, metalness: 0.82, envMapIntensity: 1.35 });
  const cloakMat = makeFlatMat(cloakColor || '#3b82f6', { roughness: 0.78, metalness: 0.06 });

  const groundRingMat = new THREE.MeshBasicMaterial({
    map: getSoftSelectionRingTexture(),
    color: isLocalPlayer ? '#d4a853' : cloakColor || '#94a3b8',
    transparent: true,
    opacity: isLocalPlayer ? 0.48 : 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const groundRing = new THREE.Mesh(new THREE.PlaneGeometry(38, 38), groundRingMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.85;
  root.add(groundRing);

  // Legs + cuffed leather boots + knee guards
  const legGeo = new THREE.CylinderGeometry(2.5, 2.7, 12.2, 10);
  const leftLeg = new THREE.Mesh(legGeo, leatherMat);
  leftLeg.position.set(-4, 6.2, 0);
  leftLeg.castShadow = true;
  const bootL = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.3, 5.0, 10), bootMat);
  bootL.position.y = -3.6;
  const kneeL = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 6), armorMat);
  kneeL.position.set(0, 0.2, 2.1);
  leftLeg.add(bootL, kneeL);

  const rightLeg = new THREE.Mesh(legGeo, leatherMat);
  rightLeg.position.set(4, 6.2, 0);
  rightLeg.castShadow = true;
  const bootR = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.3, 5.0, 10), bootMat);
  bootR.position.y = -3.6;
  const kneeR = kneeL.clone();
  rightLeg.add(bootR, kneeR);
  bodyGroup.add(leftLeg, rightLeg);

  // Sculpted anatomical cuirass + collar + belt + front sash
  const torso = new THREE.Mesh(createArmorTorsoGeo(1.0), armorMat);
  torso.position.set(0, 19.2, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(4.8, 1.0, 6, 14), goldTrimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 26.4, 0);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 3.2, 12), leatherMat);
  belt.scale.set(1.12, 1, 0.82);
  belt.position.set(0, 13.5, 0);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.0, 1.5), goldTrimMat);
  buckle.position.set(0, 13.5, 5.1);
  const sash = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7.5, 0.8), cloakMat);
  sash.position.set(0, 9.6, 4.9);
  sash.rotation.x = -0.14;
  bodyGroup.add(torso, collar, belt, buckle, sash);

  // Curved sculpted billowing cloak
  const cloakMatDouble = cloakMat.clone();
  cloakMatDouble.side = THREE.DoubleSide;
  const cloak = new THREE.Mesh(createCurvedCapeGeo(10.5, 16.5, 19.5), cloakMatDouble);
  cloak.position.set(0, 17, -5.0);
  cloak.rotation.x = 0.16;
  cloak.castShadow = true;
  bodyGroup.add(cloak);

  // Sculpted shoulder pauldrons with gold rim trim
  const padGeo = new THREE.SphereGeometry(4.2, 10, 8);
  const leftPad = new THREE.Mesh(padGeo, armorMat);
  leftPad.scale.set(1.0, 0.72, 1.1);
  leftPad.position.set(-8.6, 25, 0);
  leftPad.castShadow = true;
  const padTrimL = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.45, 6, 12), goldTrimMat);
  padTrimL.rotation.x = Math.PI / 2;
  padTrimL.position.y = -0.8;
  leftPad.add(padTrimL);

  const rightPad = leftPad.clone();
  rightPad.position.x = 8.6;
  bodyGroup.add(leftPad, rightPad);

  // Sculpted head + eyes + crest hood/helm
  const head = new THREE.Mesh(new THREE.SphereGeometry(5.2, 14, 12), skinMat);
  head.position.set(0, 31.5, 0);
  head.castShadow = true;
  const eyeMat = makeFlatMat('#1e293b', { roughness: 0.2 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 6), eyeMat);
  eyeL.position.set(-1.7, 31.6, 4.7);
  const eyeR = eyeL.clone();
  eyeR.position.x = 1.7;
  const helm = new THREE.Mesh(
    new THREE.SphereGeometry(5.68, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    cloakMat
  );
  helm.position.set(0, 32.0, -0.4);
  helm.rotation.x = -0.18;
  helm.castShadow = true;
  const crest = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 6.2), goldTrimMat);
  crest.position.set(0, 37.3, -0.8);
  bodyGroup.add(head, eyeL, eyeR, helm, crest);

  // Race accessories container
  const raceGroup = new THREE.Group();
  bodyGroup.add(raceGroup);

  // Arms + gauntlets + off-hand buckler
  const leftArm = new THREE.Group();
  leftArm.position.set(-9.4, 24, 0);
  const leftArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.9, 11.5, 8), armorMat);
  leftArmMesh.position.set(0, -5, 0);
  leftArmMesh.castShadow = true;
  const leftGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.2, 4.2, 8), goldTrimMat);
  leftGauntlet.position.set(0, -8.5, 0);
  const offhandGroup = new THREE.Group();
  offhandGroup.position.set(-2.2, -7.5, 1.5);
  const buckler = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.0, 1.6, 10), armorMat);
  buckler.rotation.z = Math.PI / 2;
  const bucklerBoss = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), goldTrimMat);
  bucklerBoss.position.x = -0.8;
  offhandGroup.add(buckler, bucklerBoss);
  leftArm.add(leftArmMesh, leftGauntlet, offhandGroup);

  const rightArm = new THREE.Group();
  rightArm.position.set(9.4, 24, 0);
  const rightArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.9, 11.5, 8), armorMat);
  rightArmMesh.position.set(0, -5, 0);
  rightArmMesh.castShadow = true;
  const rightGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.2, 4.2, 8), goldTrimMat);
  rightGauntlet.position.set(0, -8.5, 0);

  const builtWeapon = buildWeaponMesh(weaponStyle);
  const weaponGroup = builtWeapon.group;
  weaponGroup.position.set(0, -9.5, 1.5);
  rightArm.add(rightArmMesh, rightGauntlet, weaponGroup);
  bodyGroup.add(leftArm, rightArm);

  const shieldSphere = new THREE.Mesh(
    new THREE.IcosahedronGeometry(24, 2),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    })
  );
  shieldSphere.position.y = 20;
  shieldSphere.visible = false;
  root.add(shieldSphere);

  const relicHalo = new THREE.Mesh(
    new THREE.TorusGeometry(20, 1.4, 8, 24),
    new THREE.MeshBasicMaterial({ color: '#fde047' })
  );
  relicHalo.rotation.x = Math.PI / 2;
  relicHalo.position.y = 42;
  relicHalo.visible = false;
  root.add(relicHalo);

  return {
    root,
    bodyGroup,
    torsoMat: armorMat,
    cloakMat,
    cloak,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftPad,
    rightPad,
    weaponGroup,
    weaponAura: builtWeapon.aura,
    weaponAuraMat: builtWeapon.auraMat,
    offhandGroup,
    raceGroup,
    weaponStyle,
    shieldSphere,
    groundRing,
    groundRingMat,
    relicHalo,
  };
}

export function updateCharacterRig(
  rig: CharacterRig3D,
  opts: {
    x: number;
    y: number;
    aimAngle: number;
    walkPhase: number;
    isMoving: boolean;
    attackSwing: number;
    dashTime: number;
    shieldActive: boolean;
    cloakColor: string;
    weaponStyle?: WeaponStyle;
    weaponRank?: RankTier;
    weaponEnhance?: number;
    raceId?: RaceId;
    gender?: CharacterGender;
    relicCarrierActive?: boolean;
    isSleeping?: boolean;
    now: number;
  }
): void {
  rig.root.position.set(opts.x, 0, opts.y);
  rig.root.rotation.y = Math.PI / 2 - opts.aimAngle;

  if (rig.cloakMat.color.getStyle() !== opts.cloakColor) {
    rig.cloakMat.color.set(opts.cloakColor || '#3b82f6');
  }

  if (opts.weaponStyle && opts.weaponStyle !== rig.weaponStyle) {
    rig.rightArm.remove(rig.weaponGroup);
    const built = buildWeaponMesh(opts.weaponStyle);
    rig.weaponGroup = built.group;
    rig.weaponAura = built.aura;
    rig.weaponAuraMat = built.auraMat;
    rig.weaponGroup.position.set(0, -9.5, 1.5);
    rig.rightArm.add(rig.weaponGroup);
    rig.weaponStyle = opts.weaponStyle;
  }

  if (opts.raceId && opts.raceId !== rig.raceId) {
    while (rig.raceGroup.children.length > 0) {
      rig.raceGroup.remove(rig.raceGroup.children[0]);
    }
    rig.raceGroup.add(buildRaceAccessory3D(opts.raceId));
    rig.raceId = opts.raceId;
  }

  if (opts.gender && opts.gender !== rig.gender) {
    const isFemale = opts.gender === 'female';
    rig.leftPad.scale.set(isFemale ? 0.8 : 1.0, isFemale ? 0.62 : 0.72, isFemale ? 0.9 : 1.1);
    rig.rightPad.scale.copy(rig.leftPad.scale);
    rig.cloak.scale.set(isFemale ? 1.24 : 1.15, 1, 0.25);
    rig.gender = opts.gender;
  }

  const wRank = opts.weaponRank;
  const wEnh = opts.weaponEnhance ?? 0;
  const showWeaponAura =
    wEnh >= 2 || (wRank ? wRank === 'B' || wRank === 'A' || wRank === 'S' || wRank === 'SSS' : false);
  rig.weaponAura.visible = showWeaponAura;
  if (showWeaponAura && wRank) {
    rig.weaponAuraMat.color.set(RANK_META[wRank]?.color ?? '#d4a853');
    rig.weaponAuraMat.opacity = 0.28 + Math.sin(opts.now * 0.008) * 0.1;
  }

  rig.offhandGroup.visible = (opts.weaponStyle ?? rig.weaponStyle) === 'melee';

  const stride = opts.isMoving ? Math.sin(opts.walkPhase) * 0.65 : 0;
  rig.leftLeg.rotation.x = stride;
  rig.rightLeg.rotation.x = -stride;
  rig.leftArm.rotation.x = -stride * 0.7;
  rig.cloak.rotation.x = (opts.isMoving ? 0.34 : 0.16) + Math.sin(opts.now * 0.008) * 0.06;

  if (opts.attackSwing > 0) {
    const swing = Math.sin((1 - opts.attackSwing) * Math.PI);
    rig.rightArm.rotation.x = -1.35 * swing - 0.3;
    rig.rightArm.rotation.y = (0.5 - opts.attackSwing) * 1.1;
    rig.bodyGroup.rotation.y = (0.5 - opts.attackSwing) * 0.28;
  } else {
    rig.rightArm.rotation.x = stride * 0.6 - 0.25;
    rig.rightArm.rotation.y = 0;
    rig.bodyGroup.rotation.y = 0;
  }

  if (opts.isSleeping) {
    rig.bodyGroup.position.y = -4.5 + Math.sin(opts.now * 0.0025) * 0.6;
    rig.bodyGroup.rotation.x = -0.78;
    rig.leftLeg.rotation.x = 0.3;
    rig.rightLeg.rotation.x = 0.25;
  } else {
    rig.bodyGroup.position.y = opts.isMoving
      ? Math.abs(Math.sin(opts.walkPhase)) * 2.2
      : Math.sin(opts.now * 0.004) * 0.7;
    rig.bodyGroup.rotation.x = opts.dashTime > 0 ? 0.34 : 0;
  }

  rig.shieldSphere.visible = opts.shieldActive;
  if (opts.shieldActive) {
    rig.shieldSphere.rotation.y = opts.now * 0.0022;
  }

  rig.relicHalo.visible = Boolean(opts.relicCarrierActive);
  if (opts.relicCarrierActive) {
    rig.relicHalo.rotation.z = opts.now * 0.003;
    rig.relicHalo.position.y = 42 + Math.sin(opts.now * 0.008) * 2.5;
  }
}

// =========================================================================
// 2. SCULPTED PBR 3D MONSTERS & BOSSES
// =========================================================================

export interface MonsterRig3D {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  coreMats: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  ringMat: THREE.MeshBasicMaterial;
  telegraphMesh?: THREE.Mesh;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  eliteCrest?: THREE.Mesh;
  isSlime?: boolean;
  limbFL?: THREE.Mesh;
  limbFR?: THREE.Mesh;
  limbBL?: THREE.Mesh;
  limbBR?: THREE.Mesh;
  baseRadius: number;
  kindKey: string;
}

export function monsterRigKey(m: SimMonster) {
  return [m.speciesId, m.behavior, m.color, m.radius, m.isElite, m.isBoss, m.isDummy].join(':');
}

export function createMonsterRig(m: SimMonster): MonsterRig3D {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(makeContactAoDisc(Math.max(16, m.radius * 1.2)));

  const coreMats: THREE.MeshStandardMaterial[] = [];
  const baseColors: THREE.Color[] = [];

  const regMat = (color: string | number, opts?: Parameters<typeof makeFlatMat>[1]) => {
    const mat = makeFlatMat(color, opts);
    coreMats.push(mat);
    baseColors.push(mat.color.clone());
    return mat;
  };

  const mainColor = m.color || '#ef4444';
  const bodyMat = regMat(mainColor, { roughness: 0.56, metalness: 0.16 });
  const armorMat = regMat('#332e2b', { roughness: 0.45, metalness: 0.45 });
  const glowMat = regMat('#fde047', {
    emissive: m.isBoss ? '#f59e0b' : mainColor,
    emissiveIntensity: m.isBoss ? 1.0 : 0.55,
  });

  const ringMat = new THREE.MeshBasicMaterial({
    map: getSoftSelectionRingTexture(),
    color: m.isBoss ? '#d4a853' : m.isElite ? '#a855f7' : '#dc2626',
    transparent: true,
    opacity: m.isBoss ? 0.62 : m.isElite ? 0.45 : 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.75;
  root.add(ring);

  let telegraphMesh: THREE.Mesh | undefined;
  let wingL: THREE.Mesh | undefined;
  let wingR: THREE.Mesh | undefined;
  let eliteCrest: THREE.Mesh | undefined;
  let isSlime = false;
  let limbFL: THREE.Mesh | undefined;
  let limbFR: THREE.Mesh | undefined;
  let limbBL: THREE.Mesh | undefined;
  let limbBR: THREE.Mesh | undefined;

  const sp = (m.speciesId || '').toLowerCase();
  const form = MONSTER_FORMS.get(sp);
  const isTreant = sp.includes('hoa_tinh') || sp.includes('co_thu') || sp.includes('thao_moc');
  const isBeast = sp.includes('lang') || sp.includes('su_tu') || sp.includes('hung') || sp.includes('ho') || sp.includes('bao');
  const isGolem = sp.includes('khoi_loi') || sp.includes('giap_trung') || sp.includes('nhan_ma');

  if (m.isDummy) {
    const woodMat = regMat('#7c4a26', { pbrSet: getArchTextureSet('bark'), bumpScale: 1.2 });
    const strawMat = regMat('#d9b157', { roughness: 0.92 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(3, 4.2, 38, 10), woodMat);
    post.position.y = 19;
    post.castShadow = true;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 25, 8), woodMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.y = 27;
    arm.castShadow = true;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.0, 18, 12), strawMat);
    body.position.y = 22;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(5.6, 12, 10), strawMat);
    head.position.y = 36;
    head.castShadow = true;
    bodyGroup.add(post, arm, body, head);
  } else if (form && !m.isBoss) {
    const rounded = new THREE.IcosahedronGeometry(1, 1);
    const jewel = new THREE.OctahedronGeometry(1);
    function part(mat: THREE.Material, x: number, y: number, z: number,
                  w: number, h: number, d: number, sharp = false) {
      const mesh = new THREE.Mesh(sharp ? jewel : rounded, mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      mesh.castShadow = mat === bodyMat;
      bodyGroup.add(mesh);
      return mesh;
    }
    const eyes = (y: number, z: number) => {
      for (const side of [-1, 1]) part(glowMat, side * 0.18, y, z, 0.09, 0.1, 0.08);
    };
    if (form === 'moth' || form === 'bat') {
      const bat = form === 'bat';
      part(armorMat, 0, 1.35, 0, 0.3, 0.32, 0.9);
      part(bodyMat, 0, 1.5, 0.63, 0.34, 0.34, 0.36);
      eyes(1.56, 0.91);
      // Offset vertices from the pivot so wings hinge at the thorax.
      const wing = (side: number) => {
        const geo = bat ? new THREE.OctahedronGeometry(1) : new THREE.IcosahedronGeometry(1, 1);
        geo.translate(side, 0, 0);
        const mesh = new THREE.Mesh(geo, bodyMat);
        mesh.scale.set(bat ? 0.94 : 0.78, 0.13, bat ? 0.67 : 0.89);
        mesh.position.set(0, 1.42, 0);
        mesh.rotation.y = side * (bat ? 0.38 : -0.22);
        bodyGroup.add(mesh);
        const spot = new THREE.Mesh(jewel, glowMat);
        spot.scale.set(0.25, 0.65, 0.28);
        spot.position.set(side * 1.18, 0.74, 0);
        mesh.add(spot);
        part(armorMat, side * 0.21, 1.82, 0.6, 0.1, 0.28, 0.13, true).rotation.z = -side * 0.4;
        return mesh;
      };
      wingL = wing(-1);
      wingR = wing(1);
    } else if (form === 'wisp' || form === 'jelly') {
      const spirit = form === 'wisp';
      part(bodyMat, 0, 1.45, 0, 0.91, 0.82, 0.91, spirit);
      part(glowMat, 0, 1.55, 0.72, 0.24, 0.32, 0.24, true);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        const r = spirit ? 1.08 : 0.48;
        part(i % 2 ? glowMat : bodyMat, r * Math.cos(a), spirit ? 1.4 : 0.68,
          r * Math.sin(a), 0.12, spirit ? 0.34 : 0.55, 0.12, true).name = 'floating';
      }
    } else if (form === 'serpent') {
      for (let i = 0; i < 8; i++) {
        const r = 0.41 - i * 0.035;
        part(i % 2 ? armorMat : bodyMat, 0, 0.27 + 1.05 * Math.exp(-i * 0.6),
          0.45 - i * 0.3, r, r, r + 0.12).name = 'coil';
      }
      eyes(1.42, 0.9);
    } else {
      const turtle = form === 'tortoise';
      part(bodyMat, 0, 0.66, 0, 0.91, turtle ? 0.77 : 0.45, 0.87);
      part(armorMat, 0, 0.63, 0.87, 0.35, 0.33, 0.38);
      eyes(0.74, 1.16);
      const foot = (side: number, z: number) => part(armorMat, side * 0.69, 0.3, z, 0.23, 0.34, 0.24);
      limbFL = foot(-1, 0.46); limbFR = foot(1, 0.46);
      limbBL = foot(-1, -0.46); limbBR = foot(1, -0.46);
      if (turtle) {
        for (const z of [-0.4, 0, 0.4]) part(glowMat, 0, 1.27, z, 0.24, 0.38, 0.25, true);
      } else {
        for (const side of [-1, 1]) {
          part(bodyMat, side, 0.62, 0.68, 0.34, 0.4, 0.55);
          part(glowMat, side, 0.77, 1.12, 0.22, 0.22, 0.38, true);
        }
        if (form === 'scorpion') {
          part(armorMat, 0, 1.04, -0.83, 0.24, 0.75, 0.23).rotation.x = -0.24;
          part(glowMat, 0, 1.74, -0.7, 0.22, 0.22, 0.55, true);
        }
      }
    }
  } else if (sp.includes('slime')) {
    isSlime = true;
    const gelMat = regMat(mainColor, {
      roughness: 0.14,
      metalness: 0.08,
      transparent: true,
      opacity: 0.84,
      envMapIntensity: 1.4,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), gelMat);
    dome.scale.set(1.12, 1.15, 1.12);
    dome.position.y = 0.08;
    dome.castShadow = true;
    const nucleus = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 1), glowMat);
    nucleus.position.y = 0.65;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), glowMat);
    eyeL.position.set(-0.26, 0.72, 0.78);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.26;
    bodyGroup.add(dome, nucleus, eyeL, eyeR);
  } else if (m.isBoss || m.behavior === 'boss') {
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 12), bodyMat);
    torso.scale.set(1.12, 1.32, 0.92);
    torso.position.y = 1.65;
    torso.castShadow = true;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), armorMat);
    head.position.set(0, 2.95, 0.28);
    head.castShadow = true;

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), glowMat);
    eyeL.position.set(-0.22, 3.0, 0.8);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.22;

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.25, 8), glowMat);
    hornL.position.set(-0.55, 3.65, 0.15);
    hornL.rotation.z = 0.48;
    const hornR = hornL.clone();
    hornR.position.x = 0.55;
    hornR.rotation.z = -0.48;

    const chestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 1), glowMat);
    chestGem.position.set(0, 1.8, 0.96);

    const pL = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), armorMat);
    pL.scale.set(1.2, 0.7, 1.1);
    pL.position.set(-1.18, 2.45, 0);
    pL.castShadow = true;
    const pR = pL.clone();
    pR.position.x = 1.18;

    const wingMat = regMat(mainColor, { roughness: 0.48, side: THREE.DoubleSide, emissive: mainColor, emissiveIntensity: 0.22 });
    const wingGeo = createDragonWingGeo(1.55, 0.95);
    wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.set(-0.48, 2.2, -0.55);
    wingL.rotation.y = Math.PI + 0.32;
    wingL.castShadow = true;
    wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.position.set(0.48, 2.2, -0.55);
    wingR.rotation.y = -0.32;
    wingR.castShadow = true;

    bodyGroup.add(torso, head, eyeL, eyeR, hornL, hornR, chestGem, pL, pR, wingL, wingR);
  } else if (isTreant) {
    const bark = regMat('#5c3c24', { pbrSet: getArchTextureSet('bark'), bumpScale: 1.4 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.8, 1.75, 9), bark);
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    applyFoliageShader(bodyMat);
    const crown = new THREE.Mesh(createOrganicRockGeo(0.96, 1, 31, 0.9), bodyMat);
    crown.position.y = 2.05;
    crown.castShadow = true;
    const blossom = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glowMat);
    blossom.position.set(0, 2.95, 0.25);
    bodyGroup.add(trunk, crown, blossom);
  } else if (m.behavior === 'ranged' || sp.includes('ma') || sp.includes('hu_khong')) {
    const robePts = [
      new THREE.Vector2(0.84, -1.05),
      new THREE.Vector2(0.7, -0.45),
      new THREE.Vector2(0.42, 0.25),
      new THREE.Vector2(0.56, 0.82),
      new THREE.Vector2(0.28, 1.05),
    ];
    const robe = new THREE.Mesh(new THREE.LatheGeometry(robePts, 14), bodyMat);
    robe.position.y = 1.65;
    robe.castShadow = true;
    const cowl = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.14, 8, 14), bodyMat);
    cowl.rotation.x = Math.PI / 2;
    cowl.position.y = 2.66;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 12), armorMat);
    head.position.y = 2.95;
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 8, 22), glowMat);
    orbit.rotation.x = Math.PI * 0.4;
    orbit.position.y = 2.0;
    const shardL = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat);
    shardL.position.set(-1.05, 1.9, 0);
    const shardR = shardL.clone();
    shardR.position.x = 1.05;
    bodyGroup.add(robe, cowl, head, orbit, shardL, shardR);
  } else if (m.behavior === 'exploder') {
    const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 1), bodyMat);
    sphere.position.y = 1.25;
    sphere.castShadow = true;
    const fuse = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 1), glowMat);
    fuse.position.y = 2.25;
    bodyGroup.add(sphere, fuse);
  } else if (m.behavior === 'charger' || isBeast) {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.86, 12, 10), bodyMat);
    body.scale.set(0.95, 0.85, 1.55);
    body.position.y = 1.15;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), armorMat);
    head.position.set(0, 1.4, 1.18);
    head.castShadow = true;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), glowMat);
    eyeL.position.set(-0.2, 1.52, 1.6);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.2;
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 5), bodyMat);
    earL.position.set(-0.28, 1.88, 1.05);
    const earR = earL.clone();
    earR.position.x = 0.28;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.85, 6), bodyMat);
    tail.rotation.x = -Math.PI * 0.35;
    tail.position.set(0, 1.35, -1.4);

    const legGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.72, 6);
    limbFL = new THREE.Mesh(legGeo, armorMat);
    limbFL.position.set(-0.46, 0.42, 0.72);
    limbFR = new THREE.Mesh(legGeo, armorMat);
    limbFR.position.set(0.46, 0.42, 0.72);
    limbBL = new THREE.Mesh(legGeo, armorMat);
    limbBL.position.set(-0.46, 0.42, -0.72);
    limbBR = new THREE.Mesh(legGeo, armorMat);
    limbBR.position.set(0.46, 0.42, -0.72);

    bodyGroup.add(body, head, eyeL, eyeR, earL, earR, tail, limbFL, limbFR, limbBL, limbBR);

  } else if (isGolem) {
    const legs = new THREE.Mesh(createOrganicRockGeo(0.68, 1, 13, 0.72), armorMat);
    legs.position.y = 0.52;
    legs.scale.set(1.2, 0.85, 0.9);
    legs.castShadow = true;
    const torso = new THREE.Mesh(createOrganicRockGeo(0.88, 1, 29, 0.95), bodyMat);
    torso.position.y = 1.52;
    torso.scale.set(1.15, 1.05, 0.86);
    torso.castShadow = true;
    const head = new THREE.Mesh(createOrganicRockGeo(0.4, 1, 47, 0.85), armorMat);
    head.position.y = 2.48;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 1), glowMat);
    core.position.set(0, 1.55, 0.62);
    const padL = new THREE.Mesh(createOrganicRockGeo(0.42, 1, 61, 0.82), armorMat);
    padL.position.set(-1.02, 2.0, 0);
    padL.castShadow = true;
    const padR = padL.clone();
    padR.position.x = 1.02;
    bodyGroup.add(legs, torso, head, core, padL, padR);
  } else {
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.85, 10), armorMat);
    legs.position.y = 0.45;
    legs.castShadow = true;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.52, 1.15, 10), bodyMat);
    torso.position.y = 1.3;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), bodyMat);
    head.position.y = 2.25;
    head.castShadow = true;
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), glowMat);
    eyeL.position.set(-0.18, 2.32, 0.46);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.18;
    bodyGroup.add(legs, torso, head, eyeL, eyeR);
  }

  if (m.behavior === 'charger') {
    telegraphMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 11),
      new THREE.MeshBasicMaterial({
        color: '#f43f5e',
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
      })
    );
    telegraphMesh.rotation.x = -Math.PI / 2;
    telegraphMesh.position.set(0, 0.1, 6.2);
    telegraphMesh.visible = false;
    root.add(telegraphMesh);
  }

  if (m.isElite && !m.isBoss && !m.isDummy) {
    eliteCrest = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      makeFlatMat('#c084fc', { emissive: '#a855f7', emissiveIntensity: 1.35 })
    );
    eliteCrest.position.y = 3.55;
    bodyGroup.add(eliteCrest);
  }

  const unitScale = m.isDummy ? 1 : Math.max(12, m.radius);
  bodyGroup.scale.setScalar(unitScale);
  ring.scale.setScalar(Math.max(14, m.radius));
  if (telegraphMesh) {
    telegraphMesh.scale.setScalar(Math.max(14, m.radius));
    telegraphMesh.position.y = 1.5;
  }

  return {
    root,
    bodyGroup,
    coreMats,
    baseColors,
    ringMat,
    telegraphMesh,
    wingL,
    wingR,
    eliteCrest,
    isSlime,
    limbFL,
    limbFR,
    limbBL,
    limbBR,
    baseRadius: m.radius,
    kindKey: monsterRigKey(m),
  };
}

export function updateMonsterRig(rig: MonsterRig3D, m: SimMonster, now: number): void {
  rig.root.position.set(m.x, 0, m.y);
  const speed = Math.hypot(m.vx, m.vy);
  if (m.chargeTelegraph > 0) {
    rig.root.rotation.y = Math.PI / 2 - m.chargeAngle;
  } else if (speed > 4) {
    rig.root.rotation.y = Math.PI / 2 - Math.atan2(m.vy, m.vx);
  }

  if (!m.isDummy) {
    if (rig.isSlime) {
      const squash = Math.sin(now * 0.008 + m.x * 0.05) * 0.16;
      const u = Math.max(12, m.radius);
      rig.bodyGroup.scale.set(u * (1 - squash * 0.6), u * (1 + squash), u * (1 - squash * 0.6));
      rig.bodyGroup.position.y = Math.max(0, squash * 5);
    } else {
      const bob =
        m.behavior === 'ranged'
          ? 4 + Math.sin(now * 0.005 + m.x * 0.05) * 3.5
          : speed > 8
            ? Math.abs(Math.sin(now * 0.012 + m.x * 0.04)) * 3.2
            : Math.sin(now * 0.004 + m.x * 0.03) * 0.8;
      rig.bodyGroup.position.y = bob;
    }

    const form = MONSTER_FORMS.get(m.speciesId);
    if (form === 'serpent' || form === 'wisp' || form === 'jelly') {
      rig.bodyGroup.children.forEach((child, i) => {
        if (child.name === 'coil') child.position.x = Math.sin(now * 0.007 - i * 0.8) * i * 0.055;
        if (child.name === 'floating') {
          child.position.y = (form === 'wisp' ? 1.4 : 0.68) + Math.sin(now * 0.005 + i) * 0.18;
          child.rotation.z = Math.sin(now * 0.006 + i) * 0.35;
        }
      });
    }
    if (rig.wingL && rig.wingR) {
      const flap = Math.sin(now * 0.007 + m.x * 0.02) * 0.42;
      rig.wingL.rotation.z = -flap;
      rig.wingR.rotation.z = flap;
    }
    if (rig.eliteCrest) {
      rig.eliteCrest.rotation.y = now * 0.005;
    }
    if (rig.limbFL && rig.limbFR && rig.limbBL && rig.limbBR) {
      const gait = speed > 8 ? Math.sin(now * 0.014 + m.x * 0.03) * 0.55 : 0;
      rig.limbFL.rotation.x = gait;
      rig.limbBR.rotation.x = gait;
      rig.limbFR.rotation.x = -gait;
      rig.limbBL.rotation.x = -gait;
    }
  }

  const flashing = m.hitFlash > 0;
  for (let i = 0; i < rig.coreMats.length; i++) {
    const mat = rig.coreMats[i];
    if (flashing) {
      mat.emissive.set('#ffffff');
      mat.emissiveIntensity = 0.9;
    } else {
      mat.emissive.set(m.isBoss && i === rig.coreMats.length - 1 ? '#f59e0b' : '#000000');
      mat.emissiveIntensity = m.isBoss && i === rig.coreMats.length - 1 ? 0.75 : 0;
    }
  }

  if (m.stunUntil > now) rig.ringMat.color.set('#fde047');
  else if (m.poisonUntil > now) rig.ringMat.color.set('#4ade80');
  else if (m.burnUntil > now) rig.ringMat.color.set('#fb923c');
  else if (m.slowUntil > now) rig.ringMat.color.set('#38bdf8');
  else if (m.bleedUntil > now) rig.ringMat.color.set('#f43f5e');
  else rig.ringMat.color.set(m.isBoss ? '#f59e0b' : m.isElite ? '#c084fc' : '#ef4444');

  if (rig.telegraphMesh) {
    rig.telegraphMesh.visible = m.chargeTelegraph > 0;
  }
}

// =========================================================================
// 3. ALLIES / PETS / CARAVAN
// =========================================================================

export function createAllyRig(a: SimAllyUnit): THREE.Group {
  const g = new THREE.Group();
  g.add(makeContactAoDisc(14));
  const mainMat = makeFlatMat(a.color || '#34d399', { roughness: 0.55 });
  const accentMat = makeFlatMat('#fef3c7', { emissive: a.color || '#34d399', emissiveIntensity: 0.5 });

  if (a.kind === 'turret') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(11, 14, 15, 10),
      makeFlatMat('#475569', { pbrSet: getArchTextureSet('stoneWall'), bumpScale: 1.5 })
    );
    base.position.y = 7.5;
    base.castShadow = true;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(8, 1), accentMat);
    crystal.position.y = 24;
    crystal.castShadow = true;
    g.add(base, crystal);
  } else if (a.kind === 'pet') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(8.5, 12, 10), mainMat);
    body.scale.set(0.85, 0.75, 1.35);
    body.position.y = 9;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(5.5, 12, 10), mainMat);
    head.position.set(0, 15, 10.5);
    head.castShadow = true;
    const earL = new THREE.Mesh(new THREE.ConeGeometry(2.3, 6, 6), accentMat);
    earL.position.set(-3.0, 21.5, 9.5);
    const earR = earL.clone();
    earR.position.x = 3.0;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(3.2, 12, 7), accentMat);
    tail.rotation.x = -Math.PI * 0.35;
    tail.position.set(0, 13, -12);
    g.add(body, head, earL, earR, tail);
  } else {
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(10, 26, 12),
      makeFlatMat(a.color || '#a855f7', { transparent: true, opacity: 0.85, emissive: a.color || '#a855f7', emissiveIntensity: 0.4 })
    );
    body.position.y = 14;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(5.5, 10, 8), accentMat);
    head.position.y = 30;
    g.add(body, head);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(11, a.radius - 2), Math.max(14, a.radius + 1), 22),
    new THREE.MeshBasicMaterial({ color: a.color || '#34d399', transparent: true, opacity: 0.5, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 1;
  g.add(ring);
  return g;
}

export function createCaravanRig(): { group: THREE.Group; wheels: THREE.Mesh[] } {
  const group = new THREE.Group();
  group.add(makeContactAoDisc(32));
  const woodMat = makeFlatMat('#7c4a26', { pbrSet: getArchTextureSet('bark'), bumpScale: 1.2 });
  const canvasMat = makeFlatMat('#e5d5b5', { roughness: 0.88 });
  const ironMat = makeFlatMat('#334155', { roughness: 0.4, metalness: 0.7 });

  const bed = new THREE.Mesh(new THREE.BoxGeometry(36, 8, 54), woodMat);
  bed.position.y = 12;
  bed.castShadow = true;
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 48, 12, 1, false, 0, Math.PI), canvasMat);
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.position.y = 16;
  canopy.castShadow = true;

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(8.5, 8.5, 4, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelOffsets: Array<[number, number]> = [
    [-20, -16],
    [20, -16],
    [-20, 16],
    [20, 16],
  ];
  for (const [wx, wz] of wheelOffsets) {
    const w = new THREE.Mesh(wheelGeo, ironMat);
    w.position.set(wx, 8.5, wz);
    w.castShadow = true;
    wheels.push(w);
    group.add(w);
  }
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(3.8, 8, 8),
    makeFlatMat('#fde047', { emissive: '#facc15', emissiveIntensity: 1.4 })
  );
  lantern.position.set(0, 26, 27);

  group.add(bed, canopy, lantern);
  return { group, wheels };
}

// =========================================================================
// 4. REALISTIC MEDIEVAL ARCHITECTURAL HELPERS & STATIC ZONE BUILDER
// =========================================================================

export interface BuiltZoneStatic3D {
  pets: ReturnType<typeof createTownPet>[];
  street: Array<{ root: THREE.Group; update: (now: number, dt?: number, playerX?: number, playerZ?: number) => void }>;
  group: THREE.Group;
  animatedPortals: Array<{ torus: THREE.Mesh; outerRing: THREE.Mesh; core: THREE.Mesh; baseY: number }>;
  animatedWaters: THREE.Mesh[];
  animatedBanners: THREE.Mesh[];
  animatedFlames: THREE.Mesh[];
  animatedNpcs: Array<{ group: THREE.Group; baseY: number; phase: number; walk?: { x: number; z: number; radius: number; speed: number } }>;
  animatedWaterJets: THREE.Mesh[];
  nightGlowMats: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

function buildGatehouse(
  x: number,
  z: number,
  rotY: number,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  animatedFlames: THREE.Mesh[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const ironMat = makeFlatMat('#334155', { roughness: 0.45, metalness: 0.72 });
  const flameMat = makeFlatMat('#fb923c', { emissive: '#f97316', emissiveIntensity: 1.8 });

  // Twin flanking bastion towers with sculpted stepped roofs & stone rings
  for (const side of [-1, 1]) {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(28, 32, 10, 14), wallMat);
    plinth.position.set(side * 58, 5, 0);
    plinth.receiveShadow = true;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(24, 27, 76, 14), wallMat);
    tower.position.set(side * 58, 46, 0);
    tower.castShadow = true;
    tower.receiveShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(27, 25, 6, 14), ironMat);
    collar.position.set(side * 58, 84, 0);
    const roof = new THREE.Mesh(createPagodaRoofGeo(32, 32), roofMat);
    roof.position.set(side * 58, 87, 0);
    roof.castShadow = true;
    g.add(plinth, tower, collar, roof);

    // Torch sconce
    const flame = new THREE.Mesh(new THREE.ConeGeometry(4.5, 11, 7), flameMat);
    flame.position.set(side * 42, 34, 24);
    animatedFlames.push(flame);
    g.add(flame);
  }

  // Arch lintel bridge over wide gateway
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(102, 26, 36), wallMat);
  bridge.position.set(0, 62, 0);
  bridge.castShadow = true;
  bridge.receiveShadow = true;
  g.add(bridge);

  // Battlement merlons across bridge
  for (let m = -3; m <= 3; m++) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(9, 10, 9), wallMat);
    merlon.position.set(m * 14, 80, 13);
    merlon.castShadow = true;
    const merlonBack = merlon.clone();
    merlonBack.position.z = -13;
    g.add(merlon, merlonBack);
  }

  // Raised iron portcullis teeth
  for (let b = -3; b <= 3; b++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 18, 6), ironMat);
    bar.position.set(b * 9, 44, 0);
    g.add(bar);
  }

  return g;
}

function buildMedievalHouse(
  x: number,
  z: number,
  rotY: number,
  scale: number,
  stoneMat: THREE.Material,
  plasterMat: THREE.Material,
  timberMat: THREE.Material,
  roofMat: THREE.Material,
  windowGlowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  g.scale.setScalar(scale);

  const base = new THREE.Mesh(new THREE.BoxGeometry(58, 18, 46), stoneMat);
  base.position.y = 9;
  base.castShadow = true;
  base.receiveShadow = true;

  const upper = new THREE.Mesh(new THREE.BoxGeometry(62, 24, 50), plasterMat);
  upper.position.y = 30;
  upper.castShadow = true;
  upper.receiveShadow = true;

  // Exposed medieval half-timber belt & corner posts
  const belt = new THREE.Mesh(new THREE.BoxGeometry(64, 3.2, 52), timberMat);
  belt.position.y = 18.5;
  belt.castShadow = true;

  // Pitched gabled medieval roof with overhanging eaves
  const roof = new THREE.Mesh(roofGeometry().scale(68,28,56), roofMat);
  roof.position.y = 56;
  roof.castShadow = true;
  roof.receiveShadow = true;

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(46, 3.5, 4), timberMat);
  ridge.position.y = 69.5;
  ridge.castShadow = true;

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(9, 24, 9), stoneMat);
  chimney.position.set(17, 56, -10);
  chimney.castShadow = true;

  const door = new THREE.Mesh(new THREE.BoxGeometry(11, 15, 2.5), timberMat);
  door.position.set(0, 7.5, 23.5);

  const winL = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 2), windowGlowMat);
  winL.position.set(-16, 30, 25.4);
  const winR = winL.clone();
  winR.position.x = 16;

  g.add(base, upper, belt, roof, ridge, chimney, door, winL, winR);
  return g;
}

function buildWallSegmentWithMerlons(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  height: number,
  thickness: number,
  wallMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 8) return g;
  const angle = Math.atan2(dz, dx);
  const mx = (ax + bx) / 2;
  const mz = (az + bz) / 2;

  const wall = new THREE.Mesh(new THREE.BoxGeometry(len, height, thickness), wallMat);
  wall.position.set(mx, height / 2, mz);
  wall.rotation.y = -angle;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  const merlonCount = Math.max(2, Math.floor(len / 34));
  const merlons = new THREE.InstancedMesh(new THREE.BoxGeometry(14, 9, thickness * 0.42), wallMat, merlonCount);
  merlons.castShadow = true;
  g.add(merlons);
  const transform = new THREE.Matrix4().makeRotationY(-angle);
  for (let i = 0; i < merlonCount; i++) {
    const t = (i + 0.5) / merlonCount;
    const px = ax + dx * t;
    const pz = az + dz * t;
    merlons.setMatrixAt(i, transform.setPosition(px, height + 4.5, pz));
  }
  return g;
}

function buildOrganicTree(
  x: number,
  z: number,
  scale: number,
  theme: ObstacleTheme,
  rng: () => number,
  barkMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.add(makeContactAoDisc(22 * scale));

  const leafPalette =
    theme === 'forest'
      ? ['#2f6e3a', '#3d8246', '#25592e', '#4c8f4f']
      : theme === 'heaven'
        ? ['#e0c068', '#d4a853']
        : ['#466134', '#55753d'];
  const leafColor = leafPalette[Math.floor(rng() * leafPalette.length)];
  const leafMat = makeFlatMat(leafColor, { roughness: 0.78 });
  applyFoliageShader(leafMat);

  // Root-flared gnarled trunk
  const trunkPts = [
    new THREE.Vector2(8.2 * scale, 0),
    new THREE.Vector2(5.4 * scale, 5 * scale),
    new THREE.Vector2(4.1 * scale, 16 * scale),
    new THREE.Vector2(3.3 * scale, 26 * scale),
  ];
  const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkPts, 9), barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Two angled upper limbs
  for (let b = 0; b < 2; b++) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(1.6 * scale, 2.9 * scale, 15 * scale, 7), barkMat);
    branch.position.set((b === 0 ? -5 : 5) * scale, 24 * scale, (b === 0 ? 3 : -3) * scale);
    branch.rotation.z = b === 0 ? 0.52 : -0.52;
    branch.castShadow = true;
    g.add(branch);
  }

  if (rng() > 0.42) {
    // Rich multi-tier alpine evergreen pine with shader-displaced foliage
    for (let t = 0; t < 4; t++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry((20 - t * 3.8) * scale, (24 - t * 2.2) * scale, 11),
        leafMat
      );
      cone.position.y = (28 + t * 13) * scale;
      cone.rotation.y = rng() * Math.PI;
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    }
  } else {
    // Sculpted multi-lobe organic oak canopy
    const lobes: Array<[number, number, number, number]> = [
      [0, 38, 0, 17],
      [-9, 32, 6, 12],
      [9, 33, -5, 13],
      [2, 42, -6, 11],
      [-4, 30, -8, 10],
    ];
    for (let li = 0; li < lobes.length; li++) {
      const [lx, ly, lz, r] = lobes[li];
      const crown = new THREE.Mesh(
        createOrganicRockGeo(r * scale, 1, Math.round((x + z) * 0.1) + li * 17, 0.85),
        leafMat
      );
      crown.position.set(lx * scale, ly * scale, lz * scale);
      crown.castShadow = true;
      crown.receiveShadow = true;
      g.add(crown);
    }
  }
  return g;
}

function buildObstacleProps(
  ob: ObstacleRect,
  theme: ObstacleTheme,
  rng: () => number,
  barkMat: THREE.Material,
  stoneMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const cx = ob.x + ob.w / 2;
  const cz = ob.y + ob.h / 2;
  const span = Math.max(ob.w, ob.h);
  const count = Math.max(1, Math.min(4, Math.round(span / 48)));

  if (theme === 'forest') {
    for (let i = 0; i < count; i++) {
      const ox = ob.x + 14 + rng() * Math.max(8, ob.w - 28);
      const oz = ob.y + 14 + rng() * Math.max(8, ob.h - 28);
      if (rng() > 0.25) {
        g.add(buildOrganicTree(ox, oz, 0.9 + rng() * 0.45, theme, rng, barkMat));
      } else {
        const rock = new THREE.Mesh(
          createOrganicRockGeo(16 + rng() * 8, 1, Math.round(ox * 3 + oz), 0.72),
          stoneMat
        );
        rock.position.set(ox, 8, oz);
        rock.rotation.set(rng() * 0.3, rng() * Math.PI, 0);
        rock.castShadow = true;
        rock.receiveShadow = true;
        g.add(rock);
      }
    }
    return g;
  }

  if (theme === 'glacier') {
    const iceMat = makeFlatMat('#7dd3fc', { roughness: 0.16, metalness: 0.18, envMapIntensity: 1.5, transparent: true, opacity: 0.88 });
    const snowRockMat = makeFlatMat('#cbd5e1', { roughness: 0.85, pbrSet: getArchTextureSet('stoneWall'), bumpScale: 1.2 });
    for (let i = 0; i < count; i++) {
      const ox = ob.x + 14 + rng() * Math.max(8, ob.w - 28);
      const oz = ob.y + 14 + rng() * Math.max(8, ob.h - 28);
      const isIce = i % 2 === 0;
      const shard = new THREE.Mesh(
        isIce
          ? createOrganicRockGeo(18 + rng() * 8, 1, Math.round(ox + oz), 1.8)
          : createOrganicRockGeo(17 + rng() * 7, 1, Math.round(ox * 2 + oz), 0.85),
        isIce ? iceMat : snowRockMat
      );
      shard.position.set(ox, isIce ? 20 : 11, oz);
      shard.rotation.set((rng() - 0.5) * 0.2, rng() * Math.PI, (rng() - 0.5) * 0.2);
      shard.castShadow = true;
      shard.receiveShadow = true;
      g.add(shard);
    }
    return g;
  }

  if (theme === 'volcano' || theme === 'nether') {
    const obsidianMat = makeFlatMat(ob.color || '#291d24', { roughness: 0.55, metalness: 0.22, pbrSet: getArchTextureSet('stoneWall'), bumpScale: 2.0 });
    const emberMat = makeFlatMat(theme === 'volcano' ? '#f97316' : '#a855f7', {
      emissive: theme === 'volcano' ? '#ea580c' : '#9333ea',
      emissiveIntensity: 0.95,
    });
    const rad = Math.max(18, Math.min(ob.w, ob.h) * 0.45);
    const spire = new THREE.Mesh(createOrganicRockGeo(rad, 1, Math.round(cx + cz), 1.65), obsidianMat);
    spire.position.set(cx, rad * 0.72, cz);
    spire.rotation.y = rng() * Math.PI;
    spire.castShadow = true;
    spire.receiveShadow = true;
    const vein = new THREE.Mesh(new THREE.OctahedronGeometry(8.5, 1), emberMat);
    vein.position.set(cx, 12, cz + Math.min(ob.w, ob.h) * 0.26);
    g.add(spire, vein);
    return g;
  }

  if (theme === 'desert') {
    const mesaMat = makeFlatMat('#a86e3b', { roughness: 0.9, pbrSet: getArchTextureSet('stoneWall'), bumpScale: 1.6 });
    const rad = Math.max(18, Math.min(ob.w, ob.h) * 0.52);
    const h = 32 + rng() * 24;
    const mesaPts = [
      new THREE.Vector2(rad * 1.05, 0),
      new THREE.Vector2(rad * 0.92, h * 0.35),
      new THREE.Vector2(rad * 0.72, h * 0.72),
      new THREE.Vector2(rad * 0.56, h),
      new THREE.Vector2(0.01, h),
    ];
    const base = new THREE.Mesh(new THREE.LatheGeometry(mesaPts, 9), mesaMat);
    base.position.set(cx, 0, cz);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);
    return g;
  }

  const blockMat = makeFlatMat(
    theme === 'heaven' ? '#d6cfb8' : theme === 'ocean' ? '#2c5e70' : ob.color || '#565d69',
    { roughness: 0.78, pbrSet: getArchTextureSet('stoneWall'), bumpScale: 1.8 }
  );
  const trimMat = makeFlatMat(theme === 'heaven' ? '#e5b44c' : '#737c8a', { roughness: 0.55, metalness: 0.2 });
  const height = 28 + Math.min(48, (ob.w + ob.h) * 0.16);
  const rad = Math.max(16, Math.min(ob.w, ob.h) * 0.44);
  if (theme === 'heaven') {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.05, rad * 1.15, 10, 8), trimMat);
    plinth.position.set(cx, 5, cz);
    plinth.castShadow = true;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.52, rad * 0.62, height, 10), blockMat);
    col.position.set(cx, 10 + height / 2, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.85, rad * 0.65, 7, 8), trimMat);
    cap.position.set(cx, 10 + height + 3, cz);
    g.add(plinth, col, cap);
  } else {
    const ruinRock = new THREE.Mesh(createOrganicRockGeo(rad, 1, Math.round(cx * 2 + cz), height / Math.max(1, rad)), blockMat);
    ruinRock.position.set(cx, height * 0.42, cz);
    ruinRock.castShadow = true;
    ruinRock.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.65, rad * 0.78, 5, 7), trimMat);
    cap.position.set(cx, height * 0.82, cz);
    cap.castShadow = true;
    g.add(ruinRock, cap);
  }
  return g;
}

function buildNpcFigure3D(
  role: string,
  accentColor: string,
  x: number,
  z: number,
  rotY: number,
  animatedNpcs: BuiltZoneStatic3D['animatedNpcs']
): THREE.Group {
  const npc = new THREE.Group();
  npc.position.set(x, 3.2, z);
  npc.rotation.y = rotY;
  npc.add(makeContactAoDisc(11));

  const robeColor =
    role === 'mentor'
      ? '#4cc38a'
      : role === 'craft'
        ? '#78350f'
        : role === 'market'
          ? '#b45309'
          : role === 'fishing'
            ? '#0284c7'
            : accentColor || '#475569';
  const skinMat = makeFlatMat('#eab996', { roughness: 0.65 });
  const robeMat = makeFlatMat(robeColor, { roughness: 0.78 });
  const trimMat = makeFlatMat('#d4a853', { roughness: 0.35, metalness: 0.7 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 6.2, 18, 10), robeMat);
  body.position.y = 9;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(4.0, 12, 10), skinMat);
  head.position.y = 21.5;
  head.castShadow = true;
  npc.add(body, head);

  if (role === 'inn') {
    const linen = makeFlatMat('#efe0ba');
    const apron = new THREE.Mesh(new THREE.BoxGeometry(8,13,2),linen);
    apron.position.set(0,10,4.6);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(5.2,4,5,12),linen);
    hat.position.y = 26;
    npc.add(apron,hat);
    for(const side of [-1,1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(1.7,6,3,6),robeMat);
      arm.position.set(side*5.5,12,2);
      arm.rotation.x=-0.42;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(1.5,8,6),skinMat);
      hand.position.set(side*5.5,7.8,4);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(.48,6,4),makeFlatMat('#291811'));
      eye.position.set(side*1.48,21.9,3.7);
      npc.add(arm,hand,eye);
    }
  } else if (role === 'mentor') {
    // Daoist topknot + long white beard + jade staff
    const hair = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), makeFlatMat('#e2e8f0'));
    hair.position.set(0, 26, -0.4);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(2.0, 6.5, 6), makeFlatMat('#f1f5f9'));
    beard.rotation.x = Math.PI;
    beard.position.set(0, 17.5, 3.5);
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 28, 6), makeFlatMat('#5c3c24'));
    staff.position.set(6.5, 14, 2);
    const staffOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(2.4, 0),
      makeFlatMat('#4cc38a', { emissive: '#34d399', emissiveIntensity: 1.2 })
    );
    staffOrb.position.set(6.5, 29, 2);
    npc.add(hair, beard, staff, staffOrb);
  } else if (role === 'fishing') {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(7.2, 4.2, 12), makeFlatMat('#d9b157', { roughness: 0.9 }));
    hat.position.y = 25;
    npc.add(hat);
  } else if (role === 'craft') {
    const hammerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 13, 6), makeFlatMat('#5c3c24'));
    hammerShaft.position.set(6.2, 14, 3);
    hammerShaft.rotation.x = 0.6;
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.2, 6.2), makeFlatMat('#475569', { metalness: 0.85 }));
    hammerHead.position.set(6.2, 18.5, 7);
    npc.add(hammerShaft, hammerHead);
  } else {
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 3.4, 10), trimMat);
    hat.position.y = 25.2;
    npc.add(hat);
  }

  animatedNpcs.push({ group: npc, baseY: 3.2, phase: x * 0.03 + z * 0.02 });
  return npc;
}

function buildStationMesh3D(
  st: { id: string; x: number; y: number; radius: number; color: string; stall?: number },
  animatedPortals: BuiltZoneStatic3D['animatedPortals'],
  animatedBanners: THREE.Mesh[],
  animatedFlames: THREE.Mesh[],
  animatedNpcs: BuiltZoneStatic3D['animatedNpcs'],
  stoneMat: THREE.Material,
  plasterMat: THREE.Material,
  timberMat: THREE.Material,
  roofMatDefault: THREE.Material,
  nightGlowMats?: THREE.MeshStandardMaterial[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(st.x, 0, st.y);
  if (st.stall !== undefined) {
    g.position.y = 1.8;
    g.add(merchantBooth(st.stall, nightGlowMats));
    return g;
  }
  if (st.id === 'inn') {
    g.add(courtyardInn(),buildNpcFigure3D('inn','#923623',-11,46,0.38,animatedNpcs));
    return g;
  }
  if (st.id === 'home') {
    const windowLight = makeFlatMat('#ffcc82', { emissive: '#ffa548', emissiveIntensity: 0.74 });
    nightGlowMats?.push(windowLight);
    const variant = Math.abs(Math.round(st.x * 0.37 + st.y * 0.13)) % 5;
    const scale = 1.15 + variant * 0.12;
    const roof = masonry('slate',[0x6c4132,0x693b34,0x395766,0x534656,0x915e42][variant]);
    g.add(buildMedievalHouse(0, -18, 0, scale, stoneMat, plasterMat, timberMat, roof, windowLight));
    g.add(buildNpcFigure3D('resident', st.color, 12, 48, -0.25, animatedNpcs));
    return g;
  }

  const roofMat = makeFlatMat(st.color || '#b45309', {
    pbrSet: getArchTextureSet('roofTiles'),
    bumpScale: 1.5,
    roughness: 0.72,
  });

  // Elevated dressed stone podium with stepped edge
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(st.radius, st.radius + 7, 3.2, 24), stoneMat);
  pad.position.y = 1.6;
  pad.receiveShadow = true;
  g.add(pad);

  const idStr = String(st.id);

  if (idStr.startsWith('portal') || idStr === 'rift') {
    const pMat = makeFlatMat('#474f5e', { pbrSet: getArchTextureSet('stoneWall'), bumpScale: 2.0, roughness: 0.75 });
    const runeColor = st.color || '#38bdf8';
    const runeMat = makeFlatMat(runeColor, { emissive: runeColor, emissiveIntensity: 1.35, roughness: 0.25 });

    const leftPlinth = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 11.5, 8, 8), pMat);
    leftPlinth.position.set(-28, 4, 0);
    const rightPlinth = leftPlinth.clone();
    rightPlinth.position.x = 28;
    const leftPillar = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.8, 36, 8), pMat);
    leftPillar.position.set(-28, 22, 0);
    leftPillar.castShadow = true;
    const rightPillar = leftPillar.clone();
    rightPillar.position.x = 28;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(28, 5.8, 10, 20, Math.PI), pMat);
    arch.position.set(0, 38, 0);
    arch.castShadow = true;

    const torus = new THREE.Mesh(new THREE.TorusGeometry(21, 2.5, 10, 28), runeMat);
    torus.position.set(0, 34, 0);
    // Inherit the ring's rotation so the vortex needs no separate clock.
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.ShaderMaterial({
        uniforms: { tint: { value: new THREE.Color(runeColor) } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec2 point;
          void main() {
            point = position.xy / 21.0;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }
        `,
        fragmentShader: `
          varying vec2 point;
          uniform vec3 tint;
          void main() {
            float r = length(point);
            float a = atan(point.y, point.x + 0.00001);
            float swirl = pow(0.5 + 0.5 * cos(3.0*a + 14.0*r), 5.0);
            float rim = exp(-9.0 * abs(r - 1.0));
            float marks = step(0.84, cos(24.0*a)) * (1.0 - smoothstep(0.02, 0.04, abs(r - 0.81)));
            float inside = 1.0 - smoothstep(0.92, 1.0, r);
            vec3 light = tint * (0.12 + 0.6*swirl + 1.6*rim) + vec3(1.0, 0.8, 0.45)*marks;
            gl_FragColor = vec4(light, min(1.0, inside*0.85 + rim));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      })
    );
    veil.position.z = -2;
    torus.add(veil);
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(14.5, 1.6, 8, 22), runeMat);
    outerRing.position.set(0, 34, 0);
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(3), runeMat);
    jewel.scale.y = 1.6;
    jewel.position.y = 14.5;
    const opposite = jewel.clone();
    opposite.position.y = -14.5;
    outerRing.add(jewel, opposite);
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(9.5, 1),
      makeFlatMat('#ffffff', { emissive: runeColor, emissiveIntensity: 1.65, transparent: true, opacity: 0.92 })
    );
    core.position.set(0, 34, 0);
    g.add(leftPlinth, rightPlinth, leftPillar, rightPillar, arch, torus, outerRing, core);
    animatedPortals.push({ torus, outerRing, core, baseY: 34 });
  } else if (idStr === 'market') {
    const canopy = new THREE.Mesh(createGabledRoofGeo(66, 22, 54), roofMat);
    canopy.position.set(0, 32, 0);
    canopy.castShadow = true;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 16), timberMat);
    counter.position.set(0, 7, 6);
    counter.castShadow = true;
    for (let p = 0; p < 6; p++) {
      const ang = (p / 6) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.0, 34, 6), timberMat);
      post.position.set(Math.cos(ang) * 28, 17, Math.sin(ang) * 28);
      post.castShadow = true;
      g.add(post);
    }
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(12, 11, 12), timberMat);
    crate1.position.set(-24, 6.5, 22);
    crate1.castShadow = true;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 13, 10), timberMat);
    barrel.position.set(24, 7.5, 20);
    barrel.castShadow = true;
    g.add(canopy, counter, crate1, barrel);
    g.add(buildNpcFigure3D('market', st.color, 0, 14, 0, animatedNpcs));
  } else if (idStr === 'mentor') {
    const jadeMat = makeFlatMat('#10b981', { roughness: 0.45, metalness: 0.35 });
    const sigil = new THREE.Mesh(
      new THREE.PlaneGeometry(st.radius * 1.75, st.radius * 1.75),
      new THREE.MeshBasicMaterial({
        map: getRuneCircleTexture(),
        color: '#4cc38a',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    sigil.rotation.x = -Math.PI / 2;
    sigil.position.y = 3.5;
    g.add(sigil);
    for (let p = 0; p < 6; p++) {
      const ang = (p / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 38, 8), jadeMat);
      col.position.set(Math.cos(ang) * 34, 19, Math.sin(ang) * 34);
      col.castShadow = true;
      g.add(col);
    }
    const pagodaLower = new THREE.Mesh(createPagodaRoofGeo(52, 20), roofMat);
    pagodaLower.position.set(0, 35, 0);
    pagodaLower.castShadow = true;
    const pagodaUpper = new THREE.Mesh(createPagodaRoofGeo(32, 17), jadeMat);
    pagodaUpper.position.set(0, 49, 0);
    pagodaUpper.castShadow = true;
    const flameMat = makeFlatMat('#34d399', { emissive: '#10b981', emissiveIntensity: 1.4 });
    const brazierFlame = new THREE.Mesh(new THREE.OctahedronGeometry(4.2, 0), flameMat);
    brazierFlame.position.set(-22, 14, 22);
    animatedFlames.push(brazierFlame);
    g.add(pagodaLower, pagodaUpper, brazierFlame);
    g.add(buildNpcFigure3D('mentor', st.color, 6, 12, 0, animatedNpcs));
  } else if (idStr === 'craft') {
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 13.5, 56, 8), stoneMat);
    chimney.position.set(-14, 28, -12);
    chimney.castShadow = true;
    const furnaceGlow = new THREE.Mesh(
      new THREE.BoxGeometry(12, 11, 6),
      makeFlatMat('#fb923c', { emissive: '#f97316', emissiveIntensity: 1.6 })
    );
    furnaceGlow.position.set(-14, 10, -1);
    animatedFlames.push(furnaceGlow);
    const roof = new THREE.Mesh(createGabledRoofGeo(58, 22, 48), roofMatDefault);
    roof.position.set(8, 29, 2);
    roof.castShadow = true;
    const anvil = new THREE.Mesh(
      new THREE.BoxGeometry(15, 8, 8),
      makeFlatMat('#334155', { metalness: 0.85, roughness: 0.28, envMapIntensity: 1.4 })
    );
    anvil.position.set(18, 6, 16);
    anvil.castShadow = true;
    g.add(chimney, furnaceGlow, roof, anvil);
    g.add(buildNpcFigure3D('craft', st.color, -6, 20, 0.3, animatedNpcs));
  } else if (idStr === 'fishing') {
    const waterDisc = new THREE.Mesh(
      createOrganicLakeGeo(st.radius - 5, 19),
      createStylizedWaterMaterial('#0e7490', '#38bdf8')
    );
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.y = 3.4;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(20, 4.5, 58), timberMat);
    pier.position.set(0, 6, 18);
    pier.castShadow = true;
    const lanternPost = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 28, 6), timberMat);
    lanternPost.position.set(8, 18, 38);
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 10, 8),
      makeFlatMat('#fde047', { emissive: '#facc15', emissiveIntensity: 1.5 })
    );
    lantern.position.set(8, 30, 38);
    animatedFlames.push(lantern);
    g.add(waterDisc, pier, lanternPost, lantern);
    g.add(buildNpcFigure3D('fishing', st.color, -6, 36, Math.PI, animatedNpcs));
  } else if (idStr === 'farm') {
    const barn = new THREE.Mesh(new THREE.BoxGeometry(36, 26, 30), plasterMat);
    barn.position.set(-18, 14, -18);
    barn.castShadow = true;
    const roof = new THREE.Mesh(createGabledRoofGeo(42, 20, 36), roofMat);
    roof.position.set(-18, 27, -18);
    roof.castShadow = true;
    g.add(barn, roof);
    const paddy = new THREE.Mesh(new THREE.BoxGeometry(156, 4, 88), makeFlatMat('#628461'));
    paddy.position.set(0, 2, 92);
    paddy.receiveShadow = true;
    const rice = new THREE.InstancedMesh(new THREE.ConeGeometry(4.5, 18, 5), makeFlatMat('#d6b94f'), 84);
    const stalk = new THREE.Matrix4();
    for (let i = 0; i < 84; i++) {
      stalk.makeRotationZ(0.14 + Math.sin(i * 1.4) * 0.15);
      rice.setMatrixAt(i, stalk.setPosition((i % 12 - 5.5) * 12, 12, 56 + Math.floor(i / 12) * 12));
    }
    const fence = yardFence(170,104,36);
    fence.position.z = 92;
    fence.rotation.y = Math.PI;
    g.add(paddy, rice, fence);
    g.add(buildNpcFigure3D('farm', st.color, 18, 18, -0.4, animatedNpcs));
  } else if (idStr === 'pvp') {
    // Stone Colosseum Ring + 6 Flame Braziers
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(5, 3.8, 15, 8), stoneMat);
      brazier.position.set(Math.cos(ang) * (st.radius - 10), 9, Math.sin(ang) * (st.radius - 10));
      brazier.castShadow = true;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(4.5, 11, 7),
        makeFlatMat('#f97316', { emissive: '#ef4444', emissiveIntensity: 1.6 })
      );
      flame.position.set(brazier.position.x, 20, brazier.position.z);
      animatedFlames.push(flame);
      g.add(brazier, flame);
    }
    g.add(buildNpcFigure3D('pvp', st.color, 0, st.radius - 18, Math.PI, animatedNpcs));
  } else {
    // Grand Guild / Faction Hall Cathedral
    const body = new THREE.Mesh(new THREE.BoxGeometry(46, 28, 38), plasterMat);
    body.position.set(0, 15, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    const roof = new THREE.Mesh(createGabledRoofGeo(52, 24, 44), roofMat);
    roof.position.set(0, 29, 0);
    roof.castShadow = true;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 32, 6), timberMat);
    pole.position.set(0, 52, 0);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 18),
      makeFlatMat(st.color || '#d4a853', { side: THREE.DoubleSide })
    );
    banner.position.set(7, 56, 0);
    animatedBanners.push(banner);
    g.add(body, roof, pole, banner);
    g.add(buildNpcFigure3D(idStr, st.color, 18, 24, 0, animatedNpcs));
  }

  return g;
}

function buildHubRoyalCity3D(
  layout: ZoneLayout,
  animatedPortals: BuiltZoneStatic3D['animatedPortals'],
  animatedBanners: THREE.Mesh[],
  animatedFlames: THREE.Mesh[],
  animatedNpcs: BuiltZoneStatic3D['animatedNpcs'],
  animatedWaterJets: THREE.Mesh[],
  nightGlowMats: THREE.MeshStandardMaterial[],
  stoneMat: THREE.Material,
  plasterMat: THREE.Material,
  timberMat: THREE.Material,
  roofMat: THREE.Material,
  windowGlowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const W = layout.width;
  const H = layout.height;
  const cx = W / 2;
  const cz = H / 2;

  // 1. Grand Royal Fortress Perimeter Curtain Walls (with 4 wide gate openings)
  const pad = 80;
  const x0 = pad;
  const x1 = W - pad;
  const z0 = pad;
  const z1 = H - pad;
  const gateGap = 170;
  const wallH = 54;
  const wallT = 28;

  const segments: Array<[number, number, number, number]> = [
    [x0, z0, cx - gateGap, z0],
    [cx + gateGap, z0, x1, z0],
    [x0, z1, cx - gateGap, z1],
    [cx + gateGap, z1, x1, z1],
    [x0, z0, x0, cz - gateGap],
    [x0, cz + gateGap, x0, z1],
    [x1, z0, x1, cz - gateGap],
    [x1, cz + gateGap, x1, z1],
  ];
  for (const [ax, az, bx, bz] of segments) {
    g.add(buildWallSegmentWithMerlons(ax, az, bx, bz, wallH, wallT, stoneMat));
  }

  // 4 Monumental Corner Bastion Keeps
  const corners: Array<[number, number]> = [
    [x0, z0],
    [x1, z0],
    [x0, z1],
    [x1, z1],
  ];
  for (const [kx, kz] of corners) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(42, 48, 96, 14), stoneMat);
    tower.position.set(kx, 48, kz);
    tower.castShadow = true;
    tower.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(50, 40, 14), roofMat);
    roof.position.set(kx, 116, kz);
    roof.castShadow = true;
    g.add(tower, roof);
  }

  // 4 Grand Cardinal Gatehouses
  g.add(buildGatehouse(cx, z0, 0, stoneMat, roofMat, animatedFlames));
  g.add(buildGatehouse(cx, z1, Math.PI, stoneMat, roofMat, animatedFlames));
  g.add(buildGatehouse(x0, cz, -Math.PI / 2, stoneMat, roofMat, animatedFlames));
  g.add(buildGatehouse(x1, cz, Math.PI / 2, stoneMat, roofMat, animatedFlames));

  // 2. Radial Cobblestone Boulevards + Central Royal Fountain Plaza
  const roadMat = masonry('paving', 0xcdbba4);
  const streets = new THREE.Mesh(new THREE.PlaneGeometry(W-160,H-160),masonry('paving',0x918777));
  streets.rotation.x = -Math.PI/2;
  streets.position.set(cx,0.28,cz);
  streets.receiveShadow = true;
  g.add(streets);
  const spanEW = W - pad * 2 + 120;
  const spanNS = H - pad * 2 + 120;
  const mainRoadEW = new THREE.Mesh(new THREE.BoxGeometry(spanEW, 1.4, 96), roadMat);
  mainRoadEW.position.set(cx, 0.7, cz);
  mainRoadEW.receiveShadow = true;
  const mainRoadNS = new THREE.Mesh(new THREE.BoxGeometry(96, 1.4, spanNS), roadMat);
  mainRoadNS.position.set(cx, 0.7, cz);
  mainRoadNS.receiveShadow = true;
  g.add(mainRoadEW, mainRoadNS);

  // Dressed stone curbs, recessed drainage gutters & subtle cart-wheel wear ruts
  const curbMat = makeFlatMat('#7f7568', { roughness: 0.9 });
  const gutterMat = makeFlatMat('#3c3731', { roughness: 0.94 });
  const rutMat = makeFlatMat('#8e7f6d', { roughness: 0.96, transparent: true, opacity: 0.42 });
  for (const side of [-1, 1]) {
    const gutterEW = new THREE.Mesh(new THREE.BoxGeometry(spanEW, 0.55, 5), gutterMat);
    gutterEW.position.set(cx, 0.35, cz + side * 50.5);
    gutterEW.receiveShadow = true;
    const curbEW = new THREE.Mesh(new THREE.BoxGeometry(spanEW, 2.2, 6), curbMat);
    curbEW.position.set(cx, 1.1, cz + side * 55.5);
    curbEW.receiveShadow = true;

    const gutterNS = new THREE.Mesh(new THREE.BoxGeometry(5, 0.55, spanNS), gutterMat);
    gutterNS.position.set(cx + side * 50.5, 0.35, cz);
    gutterNS.receiveShadow = true;
    const curbNS = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, spanNS), curbMat);
    curbNS.position.set(cx + side * 55.5, 1.1, cz);
    curbNS.receiveShadow = true;

    const rutEW = new THREE.Mesh(new THREE.PlaneGeometry(spanEW - 180, 5.5), rutMat);
    rutEW.rotation.x = -Math.PI / 2;
    rutEW.position.set(cx, 1.44, cz + side * 21);

    const rutNS = new THREE.Mesh(new THREE.PlaneGeometry(5.5, spanNS - 180), rutMat);
    rutNS.rotation.x = -Math.PI / 2;
    rutNS.position.set(cx + side * 21, 1.44, cz);

    g.add(gutterEW, curbEW, gutterNS, curbNS, rutEW, rutNS);
  }

  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(320, 330, 1.6, 36), roadMat);
  plaza.position.set(cx, 0.8, cz);
  plaza.receiveShadow = true;
  g.add(plaza);

  // Grand Royal Fountain slightly north of spawn (so the spawn stays clear!)
  const ftnX = cx;
  const ftnZ = cz - 140;
  const ftnTerrace = new THREE.Mesh(new THREE.CylinderGeometry(86, 94, 5, 8), stoneMat);
  ftnTerrace.position.set(ftnX, 2.5, ftnZ);
  ftnTerrace.receiveShadow = true;
  const compassSigil = new THREE.Mesh(
    new THREE.PlaneGeometry(162, 162),
    new THREE.MeshBasicMaterial({
      map: getRuneCircleTexture(),
      color: '#c9a354',
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  compassSigil.rotation.x = -Math.PI / 2;
  compassSigil.position.set(ftnX, 5.2, ftnZ);
  const ftnBasin = new THREE.Mesh(new THREE.CylinderGeometry(58, 66, 12, 24), stoneMat);
  ftnBasin.position.set(ftnX, 8, ftnZ);
  ftnBasin.castShadow = true;
  ftnBasin.receiveShadow = true;
  const ftnWater = new THREE.Mesh(
    new THREE.CircleGeometry(54,48),
    createStylizedWaterMaterial('#0e7490', '#38bdf8')
  );
  ftnWater.rotation.x = -Math.PI / 2;
  ftnWater.position.set(ftnX, 14.4, ftnZ);
  const ftnSpire = new THREE.Mesh(new THREE.CylinderGeometry(8, 16, 44, 12), stoneMat);
  ftnSpire.position.set(ftnX, 26, ftnZ);
  ftnSpire.castShadow = true;
  const ftnOrb = new THREE.Mesh(
    new THREE.SphereGeometry(9, 14, 12),
    makeFlatMat('#7dd3fc', { emissive: '#38bdf8', emissiveIntensity: 1.2, roughness: 0.15 })
  );
  ftnOrb.position.set(ftnX, 52, ftnZ);
  g.add(ftnTerrace, compassSigil, ftnBasin, ftnWater, ftnSpire, ftnOrb);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(56,3,8,48),stoneMat);
  rim.rotation.x = -Math.PI/2;
  rim.position.set(ftnX,16,ftnZ);
  g.add(rim);
  // Curved jets land inside the basin.
  const jetMat = makeFlatMat('#bae6fd', {
    emissive: '#38bdf8',
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 0.78,
  });
  for (let j = 0; j < 4; j++) {
    const ja = (j / 4) * Math.PI * 2 + Math.PI / 4;
    const point = (r:number,y:number) => new THREE.Vector3(Math.cos(ja)*r,y,Math.sin(ja)*r);
    const arc = new THREE.QuadraticBezierCurve3(point(8,0),point(31,63),point(46,0));
    const jet = new THREE.Mesh(new THREE.TubeGeometry(arc,18,1.35,6,false), jetMat);
    jet.position.set(ftnX,14,ftnZ);
    animatedWaterJets.push(jet);
    g.add(jet);
  }

  // Ornate Iron Streetlamps lining Boulevards & Central Plaza
  const lampPostMat = makeFlatMat('#272b33', { metalness: 0.78, roughness: 0.35 });
  const lampOrbMat = makeFlatMat('#fde047', { emissive: '#f59e0b', emissiveIntensity: 1.15, roughness: 0.2 });
  nightGlowMats.push(lampOrbMat);
  const softGlowTex = getSoftGlowTexture();
  const lampSpots: Array<[number, number]> = [
    [cx - 210, cz - 72],
    [cx + 210, cz - 72],
    [cx - 210, cz + 72],
    [cx + 210, cz + 72],
    [cx - 560, cz - 64],
    [cx + 560, cz - 64],
    [cx - 560, cz + 64],
    [cx + 560, cz + 64],
    [cx - 64, cz - 360],
    [cx + 64, cz - 360],
    [cx - 64, cz + 360],
    [cx + 64, cz + 360],
  ];
  for (const [lx, lz] of lampSpots) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.4, 34, 8), lampPostMat);
    pole.position.set(lx, 17, lz);
    pole.castShadow = true;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(4.2, 10, 8), lampOrbMat);
    orb.position.set(lx, 36, lz);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: '#fbbf24',
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.set(lx, 36, lz);
    halo.scale.set(28, 28, 1);
    g.add(pole, orb, halo);
  }

  // Ornamental Stone Planters framing the Central Plaza
  const shrubMat = makeFlatMat('#34703c', { roughness: 0.8 });
  const flowerMat = makeFlatMat('#f472b6', { emissive: '#ec4899', emissiveIntensity: 0.3 });
  for (let p = 0; p < 6; p++) {
    const pa = (p / 6) * Math.PI * 2 + 0.52;
    const px = cx + Math.cos(pa) * 285;
    const pz = cz + Math.sin(pa) * 285;
    const box = new THREE.Mesh(new THREE.CylinderGeometry(16, 18, 8, 8), stoneMat);
    box.position.set(px, 4, pz);
    box.castShadow = true;
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(13, 1), shrubMat);
    bush.position.set(px, 14, pz);
    bush.castShadow = true;
    const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(3.8, 0), flowerMat);
    bloom.position.set(px, 26, pz);
    g.add(box, bush, bloom);
  }

  g.add(buildSkyline(cx, cz, 2200, HUB_STATIONS, windowGlowMat, nightGlowMats, true));
  for (const st of HUB_STATIONS) {
    if (st.id === 'dummy') continue;
    g.add(
      buildStationMesh3D(
        st,
        animatedPortals,
        animatedBanners,
        animatedFlames,
        animatedNpcs,
        stoneMat,
        plasterMat,
        timberMat,
        roofMat,
        nightGlowMats
      )
    );
  }

  return g;
}

function buildSettlement3D(
  stl: WorldSettlement,
  animatedPortals: BuiltZoneStatic3D['animatedPortals'],
  animatedBanners: THREE.Mesh[],
  animatedFlames: THREE.Mesh[],
  animatedNpcs: BuiltZoneStatic3D['animatedNpcs'],
  plasterMat: THREE.Material,
  timberMat: THREE.Material,
  nightGlowMats: THREE.MeshStandardMaterial[],
  windowGlowMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = masonry('ashlar',0xa49886);
  const roofMat = makeFlatMat(stl.roofColor || '#b45309', {
    pbrSet: getArchTextureSet('roofTiles'),
    bumpScale: 1.5,
    roughness: 0.72,
  });
  const plazaMat = masonry('paving', 0x948b80);
  // Grand Town Plaza Pavement
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(stl.radius, 40), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(stl.x, 0.9, stl.y);
  plaza.receiveShadow = true;
  g.add(plaza);

  if (stl.tier === 'capital' || stl.tier === 'town') {
    for (const rotation of [0, Math.PI / 2]) {
      const avenue = new THREE.Mesh(new THREE.BoxGeometry(stl.radius * 2, 1, 96), masonry('paving',0xd0bda3));
      avenue.position.set(stl.x, 1.25 + rotation * 0.02, stl.y);
      avenue.rotation.y = rotation;
      avenue.receiveShadow = true;
      g.add(avenue);
    }
    const segs = stl.tier === 'capital' ? 48 : 32;
    const wallH = stl.tier === 'capital' ? 72 : 54;
    const wallT = stl.tier === 'capital' ? 24 : 18;

    for (let i = 0; i < segs; i++) {
      const ang0 = (i / segs) * Math.PI * 2;
      const ang1 = ((i + 1) / segs) * Math.PI * 2;
      const midAng = (ang0 + ang1) * 0.5;
      // Leave 4 wide cardinal gate openings for roads!
      const cardMod = Math.abs(Math.sin(midAng * 2));
      if (cardMod < 0.22) continue;

      g.add(
        buildWallSegmentWithMerlons(
          stl.x + Math.cos(ang0) * stl.radius,
          stl.y + Math.sin(ang0) * stl.radius,
          stl.x + Math.cos(ang1) * stl.radius,
          stl.y + Math.sin(ang1) * stl.radius,
          wallH,
          wallT,
          wallMat
        )
      );
    }

    // 4 Cardinal Gatehouses + 8 Perimeter Watchtowers
    for (let c = 0; c < 4; c++) {
      const cardAng = (c / 4) * Math.PI * 2;
      g.add(
        buildGatehouse(
          stl.x + Math.cos(cardAng) * stl.radius,
          stl.y + Math.sin(cardAng) * stl.radius,
          -cardAng + Math.PI / 2,
          wallMat,
          roofMat,
          animatedFlames
        )
      );

      const towerAng = cardAng + Math.PI / 4;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(24, 28, wallH + 34, 12), wallMat);
      tower.position.set(
        stl.x + Math.cos(towerAng) * stl.radius,
        (wallH + 34) / 2,
        stl.y + Math.sin(towerAng) * stl.radius
      );
      tower.castShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(30, 26, 12), roofMat);
      cap.position.set(tower.position.x, wallH + 44, tower.position.z);
      cap.castShadow = true;
      g.add(tower, cap);
    }

    // A tiled boulevard links each district without blocking the central crossroads.
    const boulevard = new THREE.Mesh(
      new THREE.RingGeometry(stl.radius * 0.54, stl.radius * 0.62, 96),
      masonry('paving',0xc5b198)
    );
    boulevard.rotation.x = -Math.PI / 2;
    boulevard.position.set(stl.x, 1.9, stl.y);
    boulevard.receiveShadow = true;
    g.add(boulevard);

    // Pair lanterns around the circular boulevard in two draw calls per city.
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(2, 3, 40, 6), timberMat, 32);
    const lamps = new THREE.InstancedMesh(new THREE.OctahedronGeometry(8), windowGlowMat, 32);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < 32; i++) {
      const a = (Math.floor(i / 2) + 0.5) * Math.PI / 8;
      const distance = stl.radius * (i % 2 ? 0.63 : 0.53);
      const x = stl.x + Math.cos(a) * distance;
      const z = stl.y + Math.sin(a) * distance;
      posts.setMatrixAt(i, matrix.makeTranslation(x, 21, z));
      lamps.setMatrixAt(i, matrix.makeTranslation(x, 46, z));
    }
    g.add(posts, lamps);

    // Pedestrians use separate lanes on the ring road, away from service NPCs.
    const crowd = stl.tier === 'capital' ? 24 : 14;
    for (let i = 0; i < crowd; i++) {
      const lane = i % 2 ? 1 : -1;
      const radius = stl.radius * 0.58 + lane * 14;
      const angle = i * Math.PI * 2 / crowd;
      const npc = buildNpcFigure3D('resident', ['#cd7963','#4c9284','#526696','#eab76a'][i%4],
        stl.x + Math.cos(angle)*radius, stl.y + Math.sin(angle)*radius, 0, animatedNpcs);
      const actor = animatedNpcs[animatedNpcs.length - 1];
      actor.phase = angle;
      actor.walk = { x: stl.x, z: stl.y, radius, speed: lane * (39 + (i%5)*4) };
      g.add(npc);
    }

    // Small orchards between houses. Keep the four approaches to the gates open.
    const trees = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), makeFlatMat('#ffffff'), 96);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(4, 6, 42, 6), timberMat, 96);
    const garden = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 3, 16), makeFlatMat('#627846'), 96);
    const homes = stl.stations.filter(s => s.id === 'home');
    let placed = 0;
    for (let i = 0; i < homes.length; i++) {
      const home = homes[i];
      const a = Math.atan2(home.y - stl.y, home.x - stl.x);
      for (const side of [-1, 1]) {
        const angle = a + side * 100 / stl.radius;
        for (const band of [0.72, 0.86]) {
          const dx = Math.cos(angle) * stl.radius * band;
          const dz = Math.sin(angle) * stl.radius * band;
          if (Math.min(Math.abs(dx), Math.abs(dz)) < 94) continue;
          const x = stl.x + dx, z = stl.y + dz;
          const size = 24 + (placed * 13 % 14);
          garden.setMatrixAt(placed, matrix.makeScale(46, 1, 51).setPosition(x, 2, z));
          trunks.setMatrixAt(placed, matrix.makeTranslation(x, 22, z));
          trees.setMatrixAt(placed, matrix.makeScale(size, size * 1.3, size).setPosition(x, size + 24, z));
          trees.setColorAt(placed, new THREE.Color(['#387858','#59904c','#d38a68','#266049','#96a553'][i % 5]));
          placed++;
        }
      }
    }
    trees.count = trunks.count = garden.count = placed;
    trees.castShadow = true;
    g.add(trees, trunks, garden);

  }

  if (stl.tier === 'outpost') {
    const keepZ = stl.y - 150;
    const keepW = 98;
    const keepH = 72;
    const keep = new THREE.Mesh(new THREE.BoxGeometry(keepW, keepH, keepW * 0.85), wallMat);
    keep.position.set(stl.x, keepH / 2, keepZ);
    keep.castShadow = true;
    keep.receiveShadow = true;
    const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(keepW * 0.76, 36, 4), roofMat);
    keepRoof.position.set(stl.x, keepH + 18, keepZ);
    keepRoof.rotation.y = Math.PI / 4;
    keepRoof.castShadow = true;

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 34, 6), timberMat);
    pole.position.set(stl.x, keepH + 42, keepZ);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 22),
      makeFlatMat(stl.accentColor || '#d4a853', { side: THREE.DoubleSide })
    );
    banner.position.set(stl.x + 9, keepH + 48, keepZ);
    animatedBanners.push(banner);
    g.add(keep, keepRoof, pole, banner);
  } else {
    g.add(buildSkyline(stl.x, stl.y, stl.radius, stl.stations, windowGlowMat, nightGlowMats));
  }
  // District stations
  for (const st of stl.stations) {
    g.add(
      buildStationMesh3D(
        st,
        animatedPortals,
        animatedBanners,
        animatedFlames,
        animatedNpcs,
        wallMat,
        plasterMat,
        timberMat,
        roofMat,
        nightGlowMats
      )
    );
  }
  return g;
}

function buildRoadRibbon(road: WorldRoad): THREE.Group {
  const g = new THREE.Group();
  if (road.points.length < 2) return g;
  const cobbleRoad = createPaintedGroundTextureSet('cobble', road.color || '#786954', road.borderColor || '#524738');
  const roadMat = makeFlatMat(road.color || '#7d6e58', {
    pbrSet: cobbleRoad,
    bumpScale: 1.2,
    roughness: 0.9,
  });
  const borderMat = makeFlatMat(road.borderColor || '#524738', { roughness: 0.94 });

  for (let i = 0; i < road.points.length - 1; i++) {
    const a = road.points[i];
    const b = road.points[i + 1];
    const dx = b.x - a.x;
    const dz = b.y - a.y;
    const len = Math.hypot(dx, dz);
    if (len < 1) continue;
    const angle = Math.atan2(dz, dx);
    const midX = (a.x + b.x) / 2;
    const midZ = (a.y + b.y) / 2;

    const curb = new THREE.Mesh(new THREE.BoxGeometry(len + 10, 0.8, road.width + 12), borderMat);
    curb.position.set(midX, 0.42, midZ);
    curb.rotation.y = -angle;
    curb.receiveShadow = true;

    const surface = new THREE.Mesh(new THREE.BoxGeometry(len + 6, 1.05, road.width), roadMat);
    surface.position.set(midX, 0.56, midZ);
    surface.rotation.y = -angle;
    surface.receiveShadow = true;
    g.add(curb, surface);
  }
  return g;
}

function buildGroundClutterInstanced(
  layout: ZoneLayout,
  zone: ZoneId,
  rng: () => number
): THREE.Group {
  const g = new THREE.Group();
  const isOpen = Boolean(ZONES[zone]?.isOpenWorld);
  const tuftCount = isOpen ? 2160 : 640;
  const flowerCount = isOpen ? 880 : 320;
  const pebbleCount = isOpen ? 960 : 300;

  const isInsideSettlement = (px: number, pz: number) => {
    if (zone === 'hub') return true;
    return Boolean(layout.settlements?.some((s) => Math.hypot(px - s.x, pz - s.y) < s.radius + 34));
  };

  // Layer 1: Grass / Crystal / Ember tufts
  const tuftGeo = new THREE.ConeGeometry(2.8, 12, 5);
  tuftGeo.translate(0, 6, 0);
  const colorMap: Partial<Record<ZoneId, string>> = {
    volcano: '#f97316',
    demon_realm: '#ef4444',
    glacier: '#bae6fd',
    desert_waste: '#c2995b',
    ghost_nether: '#a855f7',
    deep_ocean: '#38bdf8',
  };
  const tuftMat = makeFlatMat(colorMap[zone] ?? '#4c803b', {
    roughness: 0.82,
    emissive: zone === 'volcano' || zone === 'ghost_nether' ? colorMap[zone] : '#000000',
    emissiveIntensity: zone === 'volcano' || zone === 'ghost_nether' ? 0.35 : 0,
  });

  const tuftMesh = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  tuftMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let placed = 0;

  for (let i = 0; i < tuftCount * 2 && placed < tuftCount; i++) {
    const px = 120 + rng() * (layout.width - 240);
    const pz = 120 + rng() * (layout.height - 240);
    if (isInsideSettlement(px, pz)) continue;
    dummy.position.set(px, 0, pz);
    dummy.rotation.set((rng() - 0.5) * 0.25, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
    const s = 0.75 + rng() * 0.9;
    dummy.scale.set(s, s * (0.8 + rng() * 0.6), s);
    dummy.updateMatrix();
    tuftMesh.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  tuftMesh.count = placed;
  tuftMesh.instanceMatrix.needsUpdate = true;
  g.add(tuftMesh);

  // Layer 2: Biome wildflowers / glowing shrooms / crystals
  const accentColorMap: Partial<Record<ZoneId, string>> = {
    volcano: '#fb7185',
    demon_realm: '#f43f5e',
    glacier: '#7dd3fc',
    ghost_nether: '#c084fc',
    poison_swamp: '#a3e635',
    heaven_realm: '#fde047',
  };
  const flowerGeo = new THREE.OctahedronGeometry(3.2, 0);
  flowerGeo.translate(0, 4.2, 0);
  const flowerMat = makeFlatMat(accentColorMap[zone] ?? '#fde047', {
    emissive: accentColorMap[zone] ?? '#facc15',
    emissiveIntensity: 0.35,
    roughness: 0.5,
  });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  let placedF = 0;
  for (let i = 0; i < flowerCount * 2 && placedF < flowerCount; i++) {
    const px = 120 + rng() * (layout.width - 240);
    const pz = 120 + rng() * (layout.height - 240);
    if (isInsideSettlement(px, pz)) continue;
    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const s = 0.65 + rng() * 0.85;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(placedF, dummy.matrix);
    placedF++;
  }
  flowerMesh.count = placedF;
  flowerMesh.instanceMatrix.needsUpdate = true;
  g.add(flowerMesh);

  // Layer 3: Smooth field pebbles
  const pebbleGeo = new THREE.DodecahedronGeometry(3.6, 0);
  const pebbleMat = makeFlatMat('#6b7280', { roughness: 0.88 });
  const pebbleMesh = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbleMesh.receiveShadow = true;
  let placedP = 0;
  for (let i = 0; i < pebbleCount * 2 && placedP < pebbleCount; i++) {
    const px = 120 + rng() * (layout.width - 240);
    const pz = 120 + rng() * (layout.height - 240);
    if (isInsideSettlement(px, pz)) continue;
    dummy.position.set(px, 1.0, pz);
    dummy.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
    const s = 0.7 + rng() * 1.1;
    dummy.scale.set(s * 1.2, s * 0.62, s);
    dummy.updateMatrix();
    pebbleMesh.setMatrixAt(placedP, dummy.matrix);
    placedP++;
  }
  pebbleMesh.count = placedP;
  pebbleMesh.instanceMatrix.needsUpdate = true;
  g.add(pebbleMesh);

  return g;
}

export function buildZoneStaticScene(
  layout: ZoneLayout,
  zone: ZoneId,
  dungeonBgColor?: string
): BuiltZoneStatic3D {
  const group = new THREE.Group();
  const animatedPortals: BuiltZoneStatic3D['animatedPortals'] = [];
  const animatedWaters: THREE.Mesh[] = [];
  const animatedBanners: THREE.Mesh[] = [];
  const animatedFlames: THREE.Mesh[] = [];
  const street: BuiltZoneStatic3D['street'] = [];
  const nightGlowMats: THREE.MeshStandardMaterial[] = [];
  const neighborhoods = zone === 'hub'
    ? [{x:layout.spawnX,y:layout.spawnY,radius:2200,stations:HUB_STATIONS}]
    : layout.settlements ?? [];
  for (const district of neighborhoods) {
    for (const st of district.stations) {
      if (st.stall !== undefined) street.push(marketTrade(st.x, st.y, st.stall));
    }
    if (district.radius >= 900) {
      const span = district.radius * 0.74;
      street.push(horseCart(district.x, district.y, span, 0, nightGlowMats));
      if (district.radius > 1200) {
        street.push(horseCart(district.x, district.y, span, span * 2 + Math.PI * 22, nightGlowMats));
      }
    }
  }
  for (const actor of street) group.add(actor.root);
  const pets = (layout.pets ?? []).map(createTownPet);
  for (const pet of pets) group.add(pet.root);
  const animatedNpcs: BuiltZoneStatic3D['animatedNpcs'] = [];
  const animatedWaterJets: THREE.Mesh[] = [];
  const theme = getZoneTheme3D(zone, dungeonBgColor);
  const rng = seededRand(layout.width * 17 + layout.height * 31 + zone.length * 101);

  const stoneMat = masonry('ashlar',0xa49a8e);
  const plasterMat = makeFlatMat('#dfd4be', {
    pbrSet: getArchTextureSet('timberWall'),
    bumpScale: 1.6,
    roughness: 0.84,
  });
  const timberMat = makeFlatMat('#5c3c24', {
    pbrSet: getArchTextureSet('bark'),
    bumpScale: 1.2,
    roughness: 0.86,
  });
  const roofMat = makeFlatMat('#9f4d34', {
    pbrSet: getArchTextureSet('roofTiles'),
    bumpScale: 1.6,
    roughness: 0.72,
  });
  const barkMat = makeFlatMat('#593b23', {
    pbrSet: getArchTextureSet('bark'),
    bumpScale: 1.6,
    roughness: 0.9,
  });
  const windowGlowMat = makeFlatMat('#fde047', {
    emissive: '#f59e0b',
    emissiveIntensity: 1.15,
    roughness: 0.3,
  });
  nightGlowMats.push(windowGlowMat);

  // 1. PBR Ground Terrain Plane
  const padSize = 2400;
  const gw = layout.width + padSize * 2;
  const gh = layout.height + padSize * 2;
  const pbrGround = createPaintedGroundTextureSet(theme.groundKind, theme.groundBase, theme.groundAccent);
  const repX = Math.max(10, gw / 240);
  const repY = Math.max(10, gh / 240);
  pbrGround.map.repeat.set(repX, repY);
  pbrGround.bumpMap.repeat.set(repX, repY);
  pbrGround.roughnessMap.repeat.set(repX, repY);

  const groundMat = new THREE.MeshStandardMaterial({
    map: pbrGround.map,
    bumpMap: pbrGround.bumpMap,
    bumpScale: 2.2,
    roughnessMap: pbrGround.roughnessMap,
    roughness: 0.88,
    metalness: 0.04,
  });
  applyMacroTerrainShader(groundMat, theme.groundAccent);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(layout.width / 2, 0, layout.height / 2);
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Map Perimeter Border Marker
  const zoneDef = ZONES[zone];
  const borderMat = makeFlatMat(zoneDef?.accentColor ?? '#94a3b8', {
    emissive: zoneDef?.accentColor ?? '#38bdf8',
    emissiveIntensity: 0.25,
    roughness: 0.65,
  });
  const wallT = 10;
  const north = new THREE.Mesh(new THREE.BoxGeometry(layout.width + wallT * 2, 8, wallT), borderMat);
  north.position.set(layout.width / 2, 4, -wallT / 2);
  const south = north.clone();
  south.position.z = layout.height + wallT / 2;
  const west = new THREE.Mesh(new THREE.BoxGeometry(wallT, 8, layout.height), borderMat);
  west.position.set(-wallT / 2, 4, layout.height / 2);
  const east = west.clone();
  east.position.x = layout.width + wallT / 2;
  group.add(north, south, west, east);

  // 3. Biome Terrain Patches (Organic Lakes with Animated Fresnel Shader, Lava Pools, Swamps)
  if (layout.biomePatches) {
    for (const bp of layout.biomePatches) {
      const isWater = bp.terrain === 'water';
      const isLava = bp.terrain === 'lava';
      if (isWater) {
        const seed = Math.round(bp.x + bp.y);
        const shore = new THREE.Mesh(
          createOrganicLakeGeo(bp.radius * 1.07, seed),
          makeFlatMat('#b69b6c', { roughness: 0.92 })
        );
        shore.rotation.x = -Math.PI / 2;
        shore.position.set(bp.x, 0.25, bp.y);
        shore.receiveShadow = true;

        const water = new THREE.Mesh(
          createOrganicLakeGeo(bp.radius * 0.96, seed),
          createStylizedWaterMaterial('#0c4a6e', '#22a6c9')
        );
        water.rotation.x = -Math.PI / 2;
        water.position.set(bp.x, 0.52, bp.y);
        water.receiveShadow = true;
        animatedWaters.push(water);
        group.add(shore, water);
      } else if (isLava) {
        const lava = new THREE.Mesh(
          createOrganicLakeGeo(bp.radius, Math.round(bp.x + bp.y)),
          makeFlatMat('#f97316', { emissive: '#ea580c', emissiveIntensity: 0.95, roughness: 0.35 })
        );
        lava.rotation.x = -Math.PI / 2;
        lava.position.set(bp.x, 0.45, bp.y);
        group.add(lava);
      } else {
        const disc = new THREE.Mesh(
          createOrganicLakeGeo(bp.radius, Math.round(bp.x + bp.y)),
          makeFlatMat(bp.color || '#3b4a32', { roughness: 0.92, transparent: true, opacity: 0.68 })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(bp.x, 0.28, bp.y);
        disc.receiveShadow = true;
        group.add(disc);
      }
    }
  }

  // 4. Open-World Subtle Safe Zone Stone Boundary Ring (neon danger rings removed)
  if (zoneDef?.isOpenWorld && layout.starterZone) {
    const sx = layout.starterZone.x;
    const sz = layout.starterZone.y;

    const safeRing = new THREE.Mesh(
      new THREE.RingGeometry(STARTER_SAFE_RADIUS - 5, STARTER_SAFE_RADIUS + 5, 64),
      new THREE.MeshBasicMaterial({ color: '#9c958a', transparent: true, opacity: 0.16, side: THREE.DoubleSide })
    );
    safeRing.rotation.x = -Math.PI / 2;
    safeRing.position.set(sx, 0.9, sz);
    group.add(safeRing);
  }

  // 5. Winding Medieval Cobblestone Roads
  if (layout.roads) {
    for (const road of layout.roads) {
      group.add(buildRoadRibbon(road));
    }
  }

  // 6. Monumental Royal Hub City OR Giant Open-World Settlements
  if (zone === 'hub') {
    group.add(
      buildHubRoyalCity3D(
        layout,
        animatedPortals,
        animatedBanners,
        animatedFlames,
        animatedNpcs,
        animatedWaterJets,
        nightGlowMats,
        stoneMat,
        plasterMat,
        timberMat,
        roofMat,
        windowGlowMat
      )
    );
  }

  if (layout.settlements) {
    for (const stl of layout.settlements) {
      group.add(
        buildSettlement3D(
          stl,
          animatedPortals,
          animatedBanners,
          animatedFlames,
          animatedNpcs,
          plasterMat,
          timberMat,
          nightGlowMats,
          windowGlowMat
        )
      );
    }
  }

  // 7. World Portals & Exit Portals
  if (layout.worldPortals) {
    for (const wp of layout.worldPortals) {
      group.add(
        buildStationMesh3D(
          { id: 'portal', x: wp.x, y: wp.y, radius: wp.radius, color: wp.color },
          animatedPortals,
          animatedBanners,
          animatedFlames,
          animatedNpcs,
          stoneMat,
          plasterMat,
          timberMat,
          roofMat,
          nightGlowMats
        )
      );
    }
  }
  if (layout.exitPortal) {
    const ep = layout.exitPortal;
    group.add(
      buildStationMesh3D(
        { id: 'portal', x: ep.x, y: ep.y, radius: ep.radius, color: '#c084fc' },
        animatedPortals,
        animatedBanners,
        animatedFlames,
        animatedNpcs,
        stoneMat,
        plasterMat,
        timberMat,
        roofMat,
        nightGlowMats
      )
    );
  }

  // 8. Obstacles (Organic Trees, Ruins, Obsidian Spires, Ice Shards)
  for (const ob of layout.obstacles) {
    group.add(buildObstacleProps(ob, theme.obstacleTheme, rng, barkMat, stoneMat));
  }

  // 9. Instanced Ground Foliage / Clutter (1 draw call!)
  group.add(buildGroundClutterInstanced(layout, zone, rng));

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else if (obj.material) {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    group,
    animatedPortals,
    animatedWaters,
    animatedBanners,
    animatedFlames,
    animatedNpcs,
    pets,
    street,
    animatedWaterJets,
    nightGlowMats,
    dispose,
  };
}
