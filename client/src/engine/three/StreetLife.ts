import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { petPosition, type TownPet } from '../ProceduralMap';
import { getSoftGlowTexture } from './AlbionMaterials';
import { cityTexture, masonry } from './CityMaterials';
import { roofGeometry } from './CitySkyline';
import { buildCourtyardFountainAndGuildSign } from './FantasyLandmarks';

// Bake stationary details into one mesh per material per yard.
export function yardBuilder() {
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  function put(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, pitch = 0) {
    geo.rotateX(pitch).translate(x, y, z);
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat)!.push(geo);
  }
  function box(mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, pitch = 0) {
    put(new THREE.BoxGeometry(w, h, d), mat, x, y, z, pitch);
  }
  function finish() {
    const group = new THREE.Group();
    for (const [mat, geos] of batches) {
      const hasIndexed = geos.some((g) => g.index !== null);
      const hasNonIndexed = geos.some((g) => g.index === null);
      const list = hasIndexed && hasNonIndexed ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos;
      const merged = list.length === 1 ? list[0] : mergeGeometries(list);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
  return { put, box, finish };
}

export function yardFence(width: number, depth: number, opening: number) {
  const { box, finish } = yardBuilder();
  const oak = masonry('oak', 0x996f4a);
  const beam = masonry('oak', 0xb28b62);
  const iron = new THREE.MeshStandardMaterial({ color: 0x463c33, metalness: 0.55, roughness: 0.6 });
  function section(x: number, z: number, length: number, side = false) {
    const spans = Math.ceil(length / 27);
    for (let i = 0; i <= spans; i++) {
      if (side && (i === 0 || i === spans)) continue;
      const px = x + (side ? 0 : (i * length) / spans),
        pz = z + (side ? (i * length) / spans : 0);
      box(oak, px, 10, pz, 3.6, 20, 3.6);
      box(iron, px, 18, pz, 4, 1.6, 4);
    }
    for (const y of [7, 14])
      box(beam, x + (side ? 0 : length / 2), y, z + (side ? length / 2 : 0), side ? 2 : length, 3, side ? length : 2);
  }
  section(-width / 2, -depth / 2, width);
  for (const side of [-1, 1]) {
    section(side * width / 2, -depth / 2, depth, true);
    section(side < 0 ? -width / 2 : opening / 2, depth / 2, (width - opening) / 2);
  }
  return finish();
}

export function courtyardInn() {
  const { box, put, finish } = yardBuilder();
  const walls = masonry('ashlar', 0xdcc8ab);
  const stoneBase = masonry('ashlar', 0x8b8075);
  const oak = masonry('oak', 0x6f4930);
  const boards = masonry('oak', 0xbd8d5c);
  const roof = masonry('slate', 0x7d4235);
  const roofCap = new THREE.MeshStandardMaterial({ color: 0x6e3a2f, roughness: 0.52 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x352c28, metalness: 0.65, roughness: 0.44 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd6a54f, metalness: 0.72, roughness: 0.34 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x982f24, roughness: 0.94 });
  const linen = new THREE.MeshStandardMaterial({ color: 0xf2d9a8, roughness: 0.92 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xffd78a,
    map: cityTexture('glass'),
    emissive: 0xffa438,
    emissiveMap: cityTexture('glass'),
    emissiveIntensity: 1.35,
    roughness: 0.25,
  });
  const lanternGlow = new THREE.MeshBasicMaterial({
    map: getSoftGlowTexture(),
    color: 0xffad48,
    transparent: true,
    opacity: 0.32,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Main 2-story half-timbered tavern hall + stone plinth + chimney
  box(stoneBase, 0, 5, -30, 128, 10, 66);
  box(walls, 0, 29, -30, 124, 48, 62);
  box(oak, 0, 52, -30, 130, 4, 69);
  put(roofGeometry().scale(142, 37, 81), roof, 0, 71, -30);
  box(oak, 0, 90, -30, 94, 3, 4);

  // Dormer window on front roof slope
  box(walls, 0, 68, -4, 24, 18, 22);
  put(roofGeometry().scale(30, 13, 28), roof, 0, 82, -4);
  box(glass, 0, 68, 7.2, 12, 11, 1.5);
  box(oak, 0, 68, 7.6, 1.5, 11.5, 2);

  // Hearth chimney with stepped crown & terracotta pot
  box(walls, -39, 79, -36, 15, 45, 15);
  box(stoneBase, -39, 102, -36, 18, 4, 18);
  put(new THREE.CylinderGeometry(3.2, 3.6, 6, 8), roofCap, -39, 106.5, -36);

  // Double arched oak doorway, stone steps & wrought-iron sconces
  box(oak, 0, 19, 2, 23, 38, 3);
  box(gold, 0, 19, 3.6, 1.4, 36, 1);
  box(stoneBase, 0, 3.5, 7, 32, 6, 11);

  for (const side of [-1, 1]) {
    for (const dx of [14, 39, 60]) box(oak, side * dx, 27, 2, 3.4, 52, 4);
    for (const dx of [26, 49]) {
      // Ground floor amber stained-glass windows + shutters
      box(glass, side * dx, 20, 2, 14, 17, 2);
      box(oak, side * dx, 11, 3.5, 16, 2, 4);
      box(oak, side * (dx + 8.2), 20, 2.2, 2.8, 17, 1.6);
      box(oak, side * (dx - 8.2), 20, 2.2, 2.8, 17, 1.6);
      // Upper balcony amber windows
      box(glass, side * dx, 43, 2, 13, 13, 2);
    }

    // Porch wall-mounted iron lanterns flanking entrance
    box(iron, side * 14.5, 23.5, 4.5, 1.4, 1.4, 5.5);
    put(new THREE.CylinderGeometry(2.0, 1.5, 4.6, 6), glass, side * 14.5, 20.4, 6.8);
    put(new THREE.ConeGeometry(2.7, 2.0, 6), iron, side * 14.5, 23.2, 6.8);
    put(new THREE.PlaneGeometry(20, 20), lanternGlow, side * 14.5, 20.4, 8.2);

    // Front veranda corner posts & hanging lanterns
    box(oak, side * 57, 18, 26, 3.2, 36, 3.2);
    box(oak, side * 57, 31, 27, 10, 2, 10);
    put(new THREE.CylinderGeometry(3.5, 3.1, 8.5, 8), glass, side * 57, 25, 27);
    put(new THREE.ConeGeometry(4.4, 2.5, 8), iron, side * 57, 29.8, 27);
    put(new THREE.PlaneGeometry(24, 24), lanternGlow, side * 57, 25, 30);
  }

  // Projecting upper wooden balcony (ban cong go nho ra) with knee braces, balusters & flower boxes
  box(boards, 0, 33.5, 8.5, 106, 2.4, 14);
  box(oak, 0, 32, 15, 108, 2.2, 2.4);
  box(oak, 0, 42.5, 15, 108, 1.8, 2.2);
  for (let bx = -50; bx <= 50; bx += 10) {
    box(oak, bx, 38, 15, 2, 9.5, 2);
  }
  for (const braceX of [-48, -24, 0, 24, 48]) {
    box(oak, braceX, 28, 7.5, 2.8, 11, 2.8, 0.56);
  }

  // Striped crimson-linen veranda awning with scalloped trim
  for (let i = -5; i <= 5; i++) {
    const fabric = i % 2 ? cloth : linen;
    box(fabric, i * 11, 41, 15, 11, 1.6, 33, 0.31);
    box(fabric, i * 11, 33.2, 30.5, 10.6, 5.4, 1.5);
    put(new THREE.CylinderGeometry(5.2, 5.2, 1.5, 8).rotateX(Math.PI / 2), fabric, i * 11, 30.5, 30.5);
  }

  // Hanging Guild Mug Signboard projecting from right balcony edge
  box(iron, 18, 35, 20, 1.6, 1.6, 10);
  box(oak, 18, 29.5, 21, 1.4, 8, 9);
  box(gold, 18, 29.5, 21, 1.8, 4.5, 5);

  // Garden dining tables & benches (pushed to x = +-47 so central path & fountain stay clear)
  for (const side of [-1, 1]) {
    const x = side * 47;
    for (const offset of [-14, 0, 14]) {
      const y = offset === 0 ? 14 : 8;
      box(boards, x, y, 52 + offset, 34, 2, offset === 0 ? 15 : 6);
      for (const leg of [-12, 12]) box(oak, x + leg, y / 2, 52 + offset, 3, y, 4);
    }
    for (const dx of [-9, 9]) {
      put(new THREE.CylinderGeometry(3.5, 2, 2.5, 12), linen, x + dx, 16, 52);
      put(new THREE.CylinderGeometry(1.5, 1.6, 4, 8), boards, x + dx + 4, 17, 48);
    }
    // Small warm table candle lantern
    put(new THREE.CylinderGeometry(1.3, 1.3, 3.2, 6), glass, x, 16.8, 52);

    // Oak wine barrels with iron hoops & brass spigot along flanks
    for (const depth of [11, 31]) {
      put(new THREE.CylinderGeometry(7.2, 6.8, 16, 12), boards, side * 73, 8, depth);
      for (const y of [3.5, 8, 12.5]) put(new THREE.CylinderGeometry(7.5, 7.5, 1.3, 12), iron, side * 73, y, depth);
    }
  }
  // Horizontal tapped cask on timber cradle on left flank
  box(oak, -73, 4, 21, 11, 8, 8);
  put(new THREE.CylinderGeometry(6.2, 6.2, 14, 12).rotateZ(Math.PI / 2), boards, -73, 13, 21);
  put(new THREE.CylinderGeometry(1.0, 1.0, 3, 6).rotateZ(Math.PI / 2), gold, -65, 11, 21);

  // Lush foliage, flowers, soup bowls & balcony flower boxes
  const foliage = new THREE.MeshStandardMaterial({ color: 0x4f753a });
  const sakuraBloom = new THREE.MeshStandardMaterial({ color: 0xf6b5cb });
  const goldBloom = new THREE.MeshStandardMaterial({ color: 0xf7cf6d });
  const terra = new THREE.MeshStandardMaterial({ color: 0xa05333 });
  const soup = new THREE.MeshStandardMaterial({ color: 0xd97224 });

  // Balcony railing flower boxes
  for (const bx of [-34, -14, 14, 34]) {
    box(oak, bx, 43.8, 16.5, 13, 2.6, 4.2);
    box(foliage, bx, 45.6, 16.5, 11, 2.4, 3.2);
    put(new THREE.SphereGeometry(1.6, 6, 5), bx % 28 === 0 ? sakuraBloom : goldBloom, bx - 3, 47.0, 16.6);
    put(new THREE.SphereGeometry(1.6, 6, 5), cloth, bx + 3, 47.0, 16.6);
  }

  for (const side of [-1, 1]) {
    for (const offset of [-9, 9]) {
      put(new THREE.CylinderGeometry(2.85, 2.85, 0.45, 12), soup, side * 47 + offset, 17.35, 52);
      box(foliage, side * 47 + offset, 17.8, 52, 1.6, 0.6, 1.5);
    }
    for (const z of [53, 69]) {
      const x = side * 73;
      put(new THREE.CylinderGeometry(7, 4.5, 10, 10), terra, x, 6, z);
      for (let j = 0; j < 7; j++) {
        const a = (j * Math.PI * 2) / 7;
        const leaf = new THREE.SphereGeometry(1, 6, 5).scale(1.9, 7, 2.6).rotateZ(0.65).rotateY(a);
        put(leaf, foliage, x - 4 * Math.cos(a), 15, z + 4 * Math.sin(a));
        put(
          new THREE.SphereGeometry(1.9, 6, 5),
          j % 3 === 0 ? sakuraBloom : j % 2 ? cloth : goldBloom,
          x - 4 * Math.cos(a),
          21 + (j % 3),
          z + 4 * Math.sin(a)
        );
      }
    }
  }

  const group = finish();
  group.add(yardFence(172, 158, 46));
  group.add(buildCourtyardFountainAndGuildSign());
  return group;
}

export function createTownPet(pet: TownPet) {
  const cat = pet.kind === 'cat';
  const root = new THREE.Group();
  const coat = new THREE.MeshStandardMaterial({ color: cat ? 0xc87838 : 0xd5ad78, roughness: 1 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xffe5c3, roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x30211e, roughness: 0.78 });
  const sphere = new THREE.SphereGeometry(1, 10, 7);
  function part(
    parent: THREE.Object3D,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number
  ) {
    const mesh = new THREE.Mesh(sphere, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  part(root, coat, 0, 8, 0, 4.6, 4.9, 8.3);
  part(root, cream, 0, 8, 5, 4.2, 4.7, 3.7);
  if (!cat) part(root, dark, 1.2, 9, -2, 3.9, 4.3, 4.9);
  const head = new THREE.Group();
  head.position.set(0, 13, 6);
  root.add(head);
  part(head, coat, 0, 0, 1, 4.8, 4.4, 4.3);
  part(head, cream, 0, -1, 4, 3, 2.1, cat ? 1.6 : 3.2);
  part(head, dark, 0, -0.2, cat ? 5.4 : 6.9, 1, 0.75, 0.75);
  const legs: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    part(head, dark, side * 2.25, 0.9, 4.6, 0.62, 0.77, 0.5);
    if (cat) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.8, 4), coat);
      ear.position.set(side * 3, 4, 1);
      ear.rotation.z = -side * 0.23;
      head.add(ear);
    } else part(head, dark, side * 4.4, -0.3, 0, 1.8, 4, 2.4).rotation.z = side * 0.27;
    for (const end of [-1, 1]) legs.push(part(root, cream, side * 2.6, 4.1, end * 4.6, 1.5, 4.2, 1.7));
  }
  const tail = new THREE.Group();
  tail.position.set(0, 9, -6.4);
  root.add(tail);
  part(tail, coat, 0, 3, -3, 1.55, 1.55, 5.2).rotation.x = 0.78;
  part(tail, cat ? dark : cream, 0, 7, -6, 1.45, 3.1, 1.5);
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(3.8, 0.68, 6, 14),
    new THREE.MeshStandardMaterial({ color: cat ? 0xaa2531 : 0x20687c })
  );
  collar.position.set(0, 11, 5.6);
  collar.rotation.x = 1.02;
  root.add(collar);
  root.scale.setScalar(cat ? 0.86 : 1.08);
  function update(now: number) {
    const p = petPosition(pet, now);
    const happy = pet.happyUntil > now;
    const gait = Math.sin(now * 0.015) * p.stride;
    root.position.set(p.x, 2 + Math.abs(gait) * 0.75 + (happy ? Math.abs(Math.sin(now * 0.011)) * 3 : 0), p.y);
    root.rotation.y = p.yaw;
    head.rotation.z = happy ? 0.28 : Math.sin(now * 0.002) * 0.08;
    tail.rotation.z = Math.sin(now * (happy ? 0.023 : 0.006)) * (happy ? 0.95 : 0.42);
    legs.forEach((leg, i) => (leg.rotation.x = gait * (i === 0 || i === 3 ? 0.62 : -0.62)));
  }
  update(Date.now());
  return { root, update };
}
