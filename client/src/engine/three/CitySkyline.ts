import * as THREE from 'three';
import { planDistrict } from '../CityPlan';
import { getSoftGlowTexture } from './AlbionMaterials';
import { cityTexture, masonry } from './CityMaterials';
import { buildCitadelFantasyCrown } from './FantasyLandmarks';

type Lot = { x: number; y: number; radius: number; id: string };

function lancet() {
  const path = new THREE.Shape();
  path.moveTo(-0.5, -0.5);
  path.lineTo(0.5, -0.5);
  path.lineTo(0.5, 0.16);
  path.quadraticCurveTo(0.47, 0.36, 0, 0.5);
  path.quadraticCurveTo(-0.47, 0.36, -0.5, 0.16);
  path.closePath();
  const geo = new THREE.ShapeGeometry(path, 8);

  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + 0.5, uv.getY(i) + 0.5);
  return geo;
}

// Hipped roof with a long ridge, independent UVs for each pitched face.
export function roofGeometry() {
  const geo = new THREE.BufferGeometry();
  const a = [-0.5, -0.5, 0.5],
    b = [0.5, -0.5, 0.5],
    c = [0.5, -0.5, -0.5],
    d = [-0.5, -0.5, -0.5];
  const l = [-0.32, 0.5, 0],
    r = [0.32, 0.5, 0];
  geo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([a, b, r, a, r, l, b, c, r, c, d, l, c, l, r, d, a, l].flat(), 3)
  );
  const slope = [0, 0, 1, 0, 0.82, 1, 0, 0, 0.82, 1, 0.18, 1, 0, 0, 1, 0, 0.5, 1];
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([...slope, ...slope], 2));
  geo.computeVertexNormals();
  return geo;
}

export function buildSkyline(
  cx: number,
  cz: number,
  radius: number,
  lots: Lot[],
  windows: THREE.Material,
  nightGlowMats: THREE.MeshStandardMaterial[],
  hub = false
) {
  const group = new THREE.Group();
  group.position.set(cx, 0, cz);

  const glass = new THREE.MeshStandardMaterial({
    color: 0x8d725c,
    map: cityTexture('glass'),
    emissiveMap: cityTexture('glass'),
    emissive: 0xffc786,
    emissiveIntensity: 1.28,
    roughness: 0.3,
  });
  const rose = glass.clone();
  rose.color.setHex(0xc9b4a0);
  rose.map = rose.emissiveMap = cityTexture('rose');

  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: 0xffaa44,
    emissiveIntensity: 1.32,
    roughness: 0.25,
  });
  nightGlowMats.push(glass, rose, lanternMat);

  const pieces = {
    leaves: [new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true })],
    blossom: [new THREE.IcosahedronGeometry(0.48, 0), new THREE.MeshStandardMaterial({ roughness: 0.88, flatShading: true })],
    flag: [new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.94 })],
    ring: [new THREE.RingGeometry(0.47, 0.5, 72).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.64 })],
    wall: [new THREE.BoxGeometry(), masonry('ashlar')],
    pier: [new THREE.CylinderGeometry(0.49, 0.52, 1, 12), masonry('ashlar')],
    band: [new THREE.CylinderGeometry(0.5, 0.5, 1, 12), new THREE.MeshStandardMaterial({ roughness: 0.72 })],
    cap: [new THREE.ConeGeometry(0.5, 1, 12), masonry('slate')],
    roof: [roofGeometry(), masonry('slate')],
    beam: [new THREE.BoxGeometry(), masonry('oak')],
    trim: [new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.68 })],
    brass: [new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ metalness: 0.68, roughness: 0.36 })],
    arch: [lancet(), masonry('ashlar')],
    door: [lancet(), masonry('oak')],
    light: [lancet(), glass],
    rose: [new THREE.CircleGeometry(0.5, 48), rose],
    rim: [new THREE.TorusGeometry(0.47, 0.03, 6, 48), new THREE.MeshStandardMaterial({ roughness: 0.54 })],
    lamp: [new THREE.BoxGeometry(), windows],
    lantern: [new THREE.CylinderGeometry(0.48, 0.36, 1, 6), lanternMat],
    glow: [
      new THREE.PlaneGeometry(),
      new THREE.MeshBasicMaterial({
        map: getSoftGlowTexture(),
        transparent: true,
        opacity: 0.36,
        color: 0xffad50,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ],
    shade: [
      new THREE.PlaneGeometry().rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: cityTexture('shade'),
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
      }),
    ],
  } as const;

  type Part = keyof typeof pieces;
  const batches = new Map<Part, Array<[THREE.Matrix4, number]>>();
  let scale = hub ? 1.55 : radius / 1520;
  let origin = hub ? -460 : -radius * 0.175;

  const stone = 0xbeb3a2,
    pale = 0xd6c7b0,
    base = 0x766e68,
    shadow = 0x282422,
    iron = 0x332b29;
  const slate = 0x41536b,
    gold = 0xc99f5c,
    wood = 0x674430,
    crimson = 0x8e222e,
    clay = 0x9b563b;

  const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const tmpScale = new THREE.Vector3();

  function add(
    part: Part,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color = 0xffffff,
    yaw = 0,
    roll = 0
  ) {
    tmpEuler.set(0, yaw, roll, 'YXZ');
    tmpScale.set(w * scale, h * scale, d * scale);
    const matrix = new THREE.Matrix4().makeRotationFromEuler(tmpEuler);
    matrix.scale(tmpScale);
    matrix.setPosition(x * scale, y * scale, origin + z * scale);
    if (!batches.has(part)) batches.set(part, []);
    batches.get(part)!.push([matrix, color]);
  }

  function windowBay(x: number, y: number, z: number, w: number, h: number, a = 0) {
    const dx = Math.sin(a),
      dz = Math.cos(a);
    add('arch', x, y, z, w + 5, h + 6, 1, pale, a);
    add('arch', x + dx * 0.3, y, z + dz * 0.3, w + 2, h + 3, 1, shadow, a);
    add('light', x + dx * 0.6, y, z + dz * 0.6, w, h, 1, 0xffffff, a);
    add('trim', x, y - h / 2 - 1, z, w + 7, 2.7, 5, stone, a);
  }

  function tower(x: number, z: number, w: number, h: number, grand = false) {
    add('pier', x, h / 2, z, w, h, w, stone);
    add('pier', x, h * 0.13, z, w * 1.14, h * 0.26, w * 1.14, base);
    for (const f of [0.26, 0.62, 0.92, 0.98, 1]) {
      const width = w * (f > 0.9 ? 1.16 : 1.08);
      add('band', x, h * f, z, width, f === 0.98 ? 2 : 4, width, f === 0.98 ? gold : pale);
    }
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) * Math.PI) / 6;
      const dx = Math.sin(a),
        dz = Math.cos(a);
      if (i % 2 === 0 || grand) {
        windowBay(x + dx * w * 0.488, h * 0.775, z + dz * w * 0.488, w * 0.1, h * 0.19, a);
      }
      if (grand) {
        add(
          'trim',
          x + Math.sin(a - 0.262) * w * 0.5,
          h * 0.57,
          z + Math.cos(a - 0.262) * w * 0.5,
          3,
          h * 0.69,
          4,
          stone,
          a - 0.262
        );
        add('trim', x + dx * w * 0.525, h + 4, z + dz * w * 0.525, w * 0.14, 9, 5, pale, a);
      }
    }
    add('cap', x, h + w * 0.22, z, w * 1.24, w * 0.51, w * 1.24, slate);
    add('cap', x, h + w * 0.95, z, w * 0.89, w * 1.63, w * 0.89, slate);
    for (const f of [0.25, 0.55, 1.34]) {
      const width = w * (1.8 - f) * 0.55;
      add('band', x, h + w * f, z, width, 1.7, width, f === 1.34 ? gold : base);
    }
    add('brass', x, h + w * 1.84, z, 1.6, w * 0.44, 1.6, gold);
    add('band', x, h + w * 1.71, z, 4, 5, 4, gold);
    add('shade', x, 2.4 / scale, z, w * 2.5, 1, w * 2.5);
  }

  // Foundation, transepts and recessed side aisles.
  add('shade', 0, 2.45 / scale, 0, 580, 1, 410);
  add('wall', 0, 14, 0, 364, 28, 204, base);
  add('wall', 0, 29, 0, 370, 6, 208, pale);
  add('wall', 0, 72, -7, 282, 84, 152, stone);
  add('trim', 0, 112, -7, 288, 6, 159, pale);
  add('roof', 0, 136, -7, 300, 49, 172, slate);
  add('wall', 0, 110, -22, 149, 164, 132, stone);
  add('trim', 0, 192, -22, 156, 7, 139, pale);
  add('roof', 0, 222, -22, 167, 58, 148, slate);
  tower(0, -60, 64, 272, true);

  for (const side of [-1, 1]) {
    tower(side * 140, -55, 53, 195, true);
    tower(side * 76, -48, 40, 236, true);
    tower(side * 146, 69, 45, 130, true);

    // Gothic flying buttresses arching from outer nave aisles up to the upper clerestory
    for (const bz of [-52, -18, 16]) {
      add('wall', side * 124, 62, bz, 16, 112, 16, base);
      add('cap', side * 124, 126, bz, 18, 28, 18, slate);
      add('brass', side * 124, 143, bz, 2, 10, 2, gold);
      add('wall', side * 98, 122, bz, 56, 10, 9, pale, 0, -side * 0.42);
      add('wall', side * 98, 102, bz, 52, 7, 7, stone, 0, -side * 0.36);
    }

    for (let j = 0; j < 4; j++) {
      const x = side * (61 + j * 21);
      add('wall', x - 9 * side, 68, 74, 6, 82, 15, pale);
      add('wall', x - 9 * side, 53, 84, 8, 55, 9, base);
      add('cap', x - 9 * side, 93, 78, 10, 26, 10, slate);
      windowBay(x, 74, 69.8, 10, 43);
    }
    for (let j = 0; j < 3; j++) windowBay(side * (17 + j * 21), 165, 44.6, 11, 31);
  }

  // Main gate with layered archivolts, carved stone portal ribs, rose window and flanking pinnacles.
  add('wall', 0, 91, 69, 87, 124, 54, stone);
  add('trim', 0, 151, 69, 91, 5, 59, pale);
  add('roof', 0, 175, 69, 98, 45, 68, slate);
  for (const side of [-1, 1]) {
    tower(side * 44, 91, 24, 149);
    add('wall', side * 29, 70, 98, 8, 87, 15, pale);
    add('cap', side * 29, 125, 98, 11, 32, 11, slate);
    add('brass', side * 29, 144, 98, 1.5, 9, 1.5, gold);
  }
  for (let layer = 0; layer < 5; layer++) {
    const height = 80 - layer * 5;
    add('arch', 0, 31 + height / 2, 97 + layer * 0.55, 58 - layer * 5, height, 1, [base, pale, base, stone, shadow][layer]);
  }
  add('door', 0, 59, 100, 34, 56, 1, wood);
  add('trim', 0, 59, 100.5, 1, 55, 1, shadow);
  for (const side of [-1, 1]) {
    for (const y of [39, 55, 71]) add('brass', side * 9, y, 101, 14, 1.8, 1, 0x8b643b);
    add('brass', side * 3, 52, 102, 1.5, 5, 1, gold);
    add('lantern', side * 26, 58, 108, 4.4, 8.5, 4.4);
    add('brass', side * 26, 63, 108, 5.4, 2, 5.4, iron);
    add('glow', side * 26, 58, 111, 62, 70, 1);
  }
  add('rose', 0, 129, 97, 32, 32, 1);
  add('rim', 0, 129, 98, 36, 36, 28, pale);
  add('rim', 0, 129, 99, 30, 30, 20, gold);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    add('trim', Math.sin(a) * 8, 129 + Math.cos(a) * 8, 98, 0.85, 15, 1, shadow, 0, -a);
  }
  add('glow', 0, 129, 102, 68, 68, 1);

  for (let i = 0; i < 15; i++) {
    const h = 32 - 2 * i;
    add('wall', 0, h / 2, 105 + i * 3.8, 72 + i * 1.5, h, 4.2, stone);
    add('trim', 0, h, 105 + i * 3.8, 73 + i * 1.5, 0.66, 4.4, pale);
    if (i % 5 === 0)
      for (const side of [-1, 1]) {
        const x = side * (38 + i * 0.75),
          z = 105 + i * 3.8;
        add('wall', x, h / 2 + 6, z, 8, h + 12, 8, base);
        add('brass', x, h + 13, z, 8, 3, 8, gold);
        add('lantern', x, h + 17, z, 4.5, 6.5, 4.5);
        add('glow', x, h + 17, z + 3, 42, 48, 1);
      }
  }

  // Raised planting beds and crimson-gold Guild standards flank the ceremonial stair.
  for (const side of [-1, 1]) {
    const x = side * 94;
    add('wall', x, 7, 128, 76, 14, 44, base);
    add('trim', x, 15, 128, 78, 3, 46, stone);
    add('trim', x, 17, 128, 71, 2, 39, 0x43392e);
    add('shade', x, 2.3 / scale, 128, 135, 1, 86);
    for (let i = -2; i <= 2; i++) {
      if (i === 0) continue; // Center of planter holds the sculpted sakura tree from FantasyLandmarks
      const px = x + i * 13;
      const height = 19 + 5 * Math.cos(i);
      for (let j = 0; j < 4; j++) {
        add(
          'leaves',
          px + Math.sin(j * 7) * 4,
          18 + height * (0.22 + j * 0.12),
          128 + Math.cos(j * 6.8) * 6,
          14 - j,
          height * 0.65,
          16 - j,
          [0x364d33, 0x455c37, 0x416137, 0x627a46][j]
        );
      }
      add('blossom', px, 18 + height * 0.75, 128, 6.5, 5.5, 6.5, i % 2 ? 0xf6b8cd : 0xfde2ec);
    }

    // Crimson & gold Guild Banner Standards
    const fx = side * 68;
    add('brass', fx, 57, 111, 1.9, 102, 1.9, gold);
    add('brass', fx, 104, 111, 24, 1.6, 1.6, gold);
    add('flag', fx, 81, 112, 19, 44, 1, crimson);
    for (const edge of [-1, 1]) add('flag', fx + edge * 8.4, 81, 112.7, 1.2, 44, 0.5, gold);
    add('brass', fx, 84, 113, 8, 8, 1, gold, 0, Math.PI / 4);
    add('brass', fx, 84, 113, 2.2, 22, 1, gold);
    add('brass', fx, 61, 113, 19, 2.2, 0.6, gold);
  }

  // Attach Royal Citadel Mana Crystal Crown, Astrolabe Halo Rings, Portal Crest & Sakura Trees
  group.add(buildCitadelFantasyCrown(scale, origin, nightGlowMats));

  scale = 1;
  origin = 0;
  if (!hub) {
    // Compass inlay is flush with the crossing, below character selection markers.
    for (const r of [43, 50, 89, 97]) add('ring', 0, 1.96, 0, r * 2, 1, r * 2, r === 89 ? gold : base);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const length = i % 2 ? 32 : 58;
      const r = length / 2 + 22;
      add('trim', Math.sin(a) * r, 1.91, Math.cos(a) * r, 3, 0.12, length, i % 2 ? gold : base, a);
      add('trim', Math.sin(a) * 81, 1.91, Math.cos(a) * 81, 6, 0.12, 6, gold, a + Math.PI / 4);
    }
    for (const dx of [-1, 1])
      for (const dz of [-1, 1]) {
        const x = dx * 81,
          z = dz * 81;
        add('shade', x, 2.18, z, 60, 1, 60);
        add('band', x, 4, z, 21, 7, 21, base);
        add('band', x, 9, z, 15, 5, 15, stone);
        add('brass', x, 28, z, 3, 37, 3, iron);
        add('band', x, 44, z, 10, 3, 10, gold);
        add('lantern', x, 50, z, 6.5, 9, 6.5);
        add('cap', x, 58, z, 14, 9, 14, slate);
        add('glow', x, 50, z + 5, 48, 56, 1);
      }
  }

  // Half-timbered fantasy townhouses with bay windows, dormers, flower boxes, iron lanterns & chimneys
  const paint = [0xd4be9e, 0xb89c85, 0xb7aa9a, 0xd8c39b, 0xa3927d];
  const tile = [0x455a70, 0x874d3d, 0x415b66, 0x4c4a64, 0x6b473b];
  const flowerPalette = [0xf49bb6, 0xfbd46d, 0xe86f68, 0xfbe5ee, 0xa78bfa];

  for (const site of planDistrict(cx, cz, radius, lots, hub)) {
    const { x, z, w, h, d } = site;
    if (!d) {
      tower(x, z, w, h);
      continue;
    }
    const front = z + d / 2;
    const roof = tile[site.tile];
    const hasBayWindow = h > 40 || site.paint % 2 === 1;
    const hasDormer = site.tile % 2 === 0 || h > 40;

    add('shade', x, 2.34, z, w * 2, 1, d * 2);
    add('wall', x, h / 2, z, w, h, d, paint[site.paint]);
    add('wall', x, 6, z, w + 3, 12, d + 3, base);
    add('beam', x, h - 2, z, w + 6, 5, d + 6, wood);
    add('roof', x, h + 14, z, w + 13, 31, d + 14, roof);
    add('trim', x, h + 29, z, w * 0.7, 3, 4, roof);

    // Chimney shaft, stepped stone crown & terracotta chimney pot
    add('wall', x + w * 0.27, h + 19, z - 7, 9, 39, 10, base);
    add('trim', x + w * 0.27, h + 39, z - 7, 12, 3, 13, stone);
    add('band', x + w * 0.27, h + 42.5, z - 7, 4.4, 4.5, 4.4, clay);

    // Recessed arched oak door + stone doorstep
    add('door', x, 14, front + 1.7, 15, 25, 1, wood);
    add('trim', x, 3, front + 4, 19, 4, 8, base);

    // Wrought-iron wall-mounted lantern beside the doorway
    const lanternSide = site.tile % 2 === 0 ? -1 : 1;
    const lx = x + lanternSide * 11.5;
    add('brass', lx, 22, front + 3.6, 1.4, 1.4, 6.5, iron);
    add('lantern', lx + lanternSide * 0.3, 18.8, front + 5.8, 3.2, 4.8, 3.2);
    add('cap', lx + lanternSide * 0.3, 21.8, front + 5.8, 4.4, 2.2, 4.4, iron);
    add('glow', lx + lanternSide * 0.3, 18.8, front + 7.2, 24, 26, 1);

    for (const side of [-1, 1]) {
      add('beam', x + side * (w / 2 - 2), h / 2, front, 3, h, 4, wood);
      // Diagonal half-timber brace beams
      add('beam', x + side * (w / 2 - 8), h - 8, front + 0.4, 2.2, 12, 1.6, wood, 0, side * 0.62);
      add('light', x + side * w * 0.27, h - 14, front + 0.6, 9, 15, 1);
      add('trim', x + side * w * 0.27, h - 22, front + 1, 13, 2, 4, pale);

      // Window flower boxes with green foliage & vibrant blossoms
      add('beam', x + side * w * 0.27, h - 20.5, front + 3.2, 12, 2.8, 4.2, wood);
      add('leaves', x + side * w * 0.27, h - 18.2, front + 3.4, 10, 3.6, 3.8, 0x456b38);
      add('blossom', x + side * w * 0.27 - 2.6, h - 17.4, front + 4.0, 2.8, 2.6, 2.8, flowerPalette[(site.paint + 1) % 5]);
      add('blossom', x + side * w * 0.27 + 2.4, h - 17.2, front + 4.1, 2.6, 2.6, 2.6, flowerPalette[(site.tile + 2) % 5]);

      add('light', x + side * (w / 2 + 0.5), h - 15, z, 10, 16, 1, 0xffffff, side * Math.PI / 2);
      if (site.paint % 2 === 0) {
        // Timber shutters & rain hoods add residential facade relief
        add('beam', x + side * w * 0.27 + side * 6.2, h - 14, front + 1.2, 2.8, 14, 1.6, wood);
        add('trim', x + side * w * 0.27, h - 5, front + 2.4, 13, 2.2, 5.5, roof);
      }
    }

    if (h > 40) {
      add('beam', x, h - 26, z, w + 3, 3, d + 3, wood);
      for (const side of [-1, 1]) add('beam', x + side * w * 0.12, h - 14, front, 2, 24, 3, wood);
      if (hasBayWindow) {
        // Projecting upper-story bay window with timber corbels & mini rooflet
        add('wall', x, h - 13.5, front + 3.5, 13, 16, 7.5, paint[site.paint]);
        add('beam', x, h - 22, front + 3.5, 14, 2.4, 8.2, wood);
        add('roof', x, h - 3.2, front + 3.8, 15.5, 6.2, 10, roof);
        add('light', x, h - 13.5, front + 7.4, 8, 12, 1);
        for (const side of [-1, 1]) {
          add('beam', x + side * 5.8, h - 13.5, front + 7.2, 1.6, 15, 1.6, wood);
        }
      } else {
        add('light', x, h - 14, front + 0.5, 8, 14, 1);
      }
      // Hanging brass shop sign bracket on taller commercial buildings
      add('brass', x + w * 0.38, 24, front + 7, 1.4, 1.4, 14, gold);
      add('flag', x + w * 0.38, 18, front + 11, 1.2, 9, 10, site.tile % 2 ? 0x8a392b : 0x2f5f72);
    }

    if (hasDormer) {
      const dx = hasBayWindow && h <= 40 ? x - w * 0.16 : x;
      add('wall', dx, h + 10, z + d * 0.24, 16, 18, 18, stone);
      add('roof', dx, h + 23, z + d * 0.24, 22, 12, 24, roof);
      add('light', dx, h + 12, z + d * 0.24 + 9.5, 8, 11, 1);
      add('beam', dx, h + 4.2, z + d * 0.24 + 10.6, 10, 2, 3, wood);
    }
    if (site.paint % 2) add('glow', x, h - 14, front + 2, w, 35, 1);
  }

  // Split large districts into blocks for camera and shadow frustum culling.
  const tmpColor = new THREE.Color();
  for (const [key, items] of batches) {
    const [geo, mat] = pieces[key];
    const blocks = new Map<number, typeof items>();
    for (const item of items) {
      const pos = item[0].elements;
      const block = Math.round(pos[12] / 1000) * 32 + Math.round(pos[14] / 1000);
      if (!blocks.has(block)) blocks.set(block, []);
      blocks.get(block)!.push(item);
    }
    for (const block of blocks.values()) {
      const mesh = new THREE.InstancedMesh(geo, mat, block.length);
      const hasColors = block.some(([, c]) => c !== 0xffffff);
      block.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix);
        if (hasColors) mesh.setColorAt(i, tmpColor.setHex(color));
      });
      mesh.castShadow = ['wall', 'roof', 'pier', 'cap', 'beam', 'leaves', 'blossom', 'flag'].includes(key);
      mesh.receiveShadow = !['glow', 'shade', 'lamp', 'light', 'rose', 'lantern'].includes(key);
      group.add(mesh);
    }
  }
  return group;
}
