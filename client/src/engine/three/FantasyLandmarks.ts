import * as THREE from 'three';
import { getSoftGlowTexture } from './AlbionMaterials';
import { cityTexture, masonry } from './CityMaterials';

/**
 * Builds the royal citadel's light-novel fantasy crown:
 * - Main spire glowing mana crystal + dual tilted golden astrolabe halo rings
 * - Secondary tower mana crystals
 * - Carved portal royal crest
 * - Ancient blossoming sakura courtyard trees
 */
export function buildCitadelFantasyCrown(
  scale: number,
  origin: number,
  nightGlowMats: THREE.MeshStandardMaterial[]
): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad5b,
    metalness: 0.72,
    roughness: 0.3,
  });
  const stoneMat = masonry('ashlar', 0xd6c7b0);
  const barkMat = masonry('oak', 0x4d3326);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.16,
    metalness: 0.25,
  });
  const amberRuneMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    map: getSoftGlowTexture(),
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sakuraMats = [
    new THREE.MeshStandardMaterial({ color: 0xf7b6cb, roughness: 0.9, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0xfce1eb, roughness: 0.9, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0xe68aa8, roughness: 0.9, flatShading: true }),
  ];
  nightGlowMats.push(crystalMat, amberRuneMat);

  const pos = (x: number, y: number, z: number): [number, number, number] => [
    x * scale,
    y * scale,
    origin + z * scale,
  ];

  // 1. Central Citadel Keep Mana Crystal + Astrolabe Halo Rings
  const crownCenter = new THREE.Group();
  crownCenter.position.set(...pos(0, 424, -60));

  const mainCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(13 * scale, 0).scale(1, 2.25, 1),
    crystalMat
  );
  mainCrystal.castShadow = false;
  crownCenter.add(mainCrystal);

  const crystalHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(88 * scale, 88 * scale),
    glowMat
  );
  crownCenter.add(crystalHalo);

  // 4-prong golden cradle claws beneath the floating crystal
  const clawGeo = new THREE.BoxGeometry(2.4 * scale, 18 * scale, 2.4 * scale);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const claw = new THREE.Mesh(clawGeo, goldMat);
    claw.position.set(Math.cos(a) * 14 * scale, -18 * scale, Math.sin(a) * 14 * scale);
    claw.rotation.z = Math.cos(a) * 0.36;
    claw.rotation.x = -Math.sin(a) * 0.36;
    crownCenter.add(claw);
  }

  // Dual intersecting golden astrolabe halo rings + rune studs
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(42 * scale, 1.55 * scale, 8, 48),
    goldMat
  );
  outerRing.rotation.set(Math.PI * 0.36, 0.32, 0.2);
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(31 * scale, 1.25 * scale, 8, 40),
    goldMat
  );
  innerRing.rotation.set(-Math.PI * 0.28, -0.45, Math.PI * 0.35);
  crownCenter.add(outerRing, innerRing);

  const studGeo = new THREE.OctahedronGeometry(2.8 * scale, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const stud = new THREE.Mesh(studGeo, i % 2 === 0 ? crystalMat : amberRuneMat);
    stud.position.set(Math.cos(a) * 42 * scale, Math.sin(a) * 42 * scale, 0);
    outerRing.add(stud);
  }
  group.add(crownCenter);

  // 2. Flanking Spire Mana Crystals & Mini Halo Collars
  const subCrystalGeo = new THREE.OctahedronGeometry(7.2 * scale, 0).scale(1, 2.1, 1);
  const subRingGeo = new THREE.TorusGeometry(14 * scale, 0.9 * scale, 6, 24);
  for (const [tx, ty, tz] of [
    [-76, 326, -48],
    [76, 326, -48],
    [-140, 308, -55],
    [140, 308, -55],
  ]) {
    const spireCrystal = new THREE.Mesh(subCrystalGeo, crystalMat);
    spireCrystal.position.set(...pos(tx, ty, tz));
    const spireRing = new THREE.Mesh(subRingGeo, goldMat);
    spireRing.position.set(...pos(tx, ty - 4, tz));
    spireRing.rotation.x = Math.PI / 2 - 0.18;
    group.add(spireCrystal, spireRing);
  }

  // 3. Carved Stone Keystone Crest above the Cathedral Gate
  const crestGroup = new THREE.Group();
  crestGroup.position.set(...pos(0, 104, 100.5));
  const shield = new THREE.Mesh(
    new THREE.CylinderGeometry(9 * scale, 6 * scale, 3.2 * scale, 6).rotateX(Math.PI / 2),
    stoneMat
  );
  const crestGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(4.2 * scale, 0),
    amberRuneMat
  );
  crestGem.position.z = 1.8 * scale;
  const crestFrame = new THREE.Mesh(
    new THREE.TorusGeometry(9.6 * scale, 1.1 * scale, 6, 24),
    goldMat
  );
  crestGroup.add(shield, crestFrame, crestGem);
  group.add(crestGroup);

  // 4. Ancient Blossoming Sakura Trees flanking the Citadel Courtyard
  const trunkGeo = new THREE.CylinderGeometry(3.8 * scale, 6.2 * scale, 36 * scale, 7);
  const branchGeo = new THREE.CylinderGeometry(1.6 * scale, 2.8 * scale, 22 * scale, 6);
  const blossomGeo = new THREE.IcosahedronGeometry(11 * scale, 1);
  const petalDropGeo = new THREE.CircleGeometry(3.2 * scale, 7).rotateX(-Math.PI / 2);
  const shadeMat = new THREE.MeshBasicMaterial({
    map: cityTexture('shade'),
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const treeShadeGeo = new THREE.PlaneGeometry(54 * scale, 54 * scale).rotateX(-Math.PI / 2);

  for (const side of [-1, 1]) {
    const trees = [
      { x: side * 144, y: 0, z: 146, s: 1.18 },
      { x: side * 94, y: 17, z: 128, s: 0.92 },
    ];
    for (const t of trees) {
      const tree = new THREE.Group();
      tree.position.set(...pos(t.x, t.y, t.z));
      tree.scale.setScalar(t.s);

      if (t.y === 0) {
        const sh = new THREE.Mesh(treeShadeGeo, shadeMat);
        sh.position.y = 2.2;
        tree.add(sh);
      }

      const trunk = new THREE.Mesh(trunkGeo, barkMat);
      trunk.position.y = 18 * scale;
      trunk.rotation.z = side * 0.08;
      trunk.castShadow = true;
      tree.add(trunk);

      for (let b = 0; b < 4; b++) {
        const a = (b * Math.PI) / 2 + 0.4;
        const branch = new THREE.Mesh(branchGeo, barkMat);
        branch.position.set(Math.cos(a) * 8 * scale, 33 * scale, Math.sin(a) * 8 * scale);
        branch.rotation.z = -Math.cos(a) * 0.68;
        branch.rotation.x = Math.sin(a) * 0.68;
        branch.castShadow = true;
        tree.add(branch);

        const puff = new THREE.Mesh(blossomGeo, sakuraMats[b % sakuraMats.length]);
        puff.position.set(Math.cos(a) * 14 * scale, 41 * scale + (b % 2) * 4 * scale, Math.sin(a) * 14 * scale);
        puff.scale.set(1.25, 0.85, 1.25);
        puff.castShadow = true;
        tree.add(puff);
      }

      const crownPuff = new THREE.Mesh(blossomGeo, sakuraMats[1]);
      crownPuff.position.set(0, 48 * scale, 0);
      crownPuff.scale.set(1.45, 0.92, 1.45);
      crownPuff.castShadow = true;
      tree.add(crownPuff);

      // Scattered fallen sakura petals around tree base
      for (let p = 0; p < 5; p++) {
        const pa = p * 1.26 + side;
        const pr = (12 + (p % 3) * 5) * scale;
        const petal = new THREE.Mesh(petalDropGeo, sakuraMats[p % sakuraMats.length]);
        petal.position.set(Math.cos(pa) * pr, (t.y === 0 ? 2.4 : 1.3), Math.sin(pa) * pr);
        tree.add(petal);
      }

      group.add(tree);
    }
  }

  return group;
}

/**
 * Builds the Adventurer's Inn courtyard stone fountain (placed clear of the central NPC walkway)
 * and the wrought-iron Guild Tavern signpost with hanging lantern inside the gate.
 */
export function buildCourtyardFountainAndGuildSign(): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = masonry('ashlar', 0xc9bca8);
  const paleStone = masonry('ashlar', 0xdcd0bd);
  const oakMat = masonry('oak', 0x69452f);
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x352c29, metalness: 0.65, roughness: 0.42 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a44e, metalness: 0.72, roughness: 0.34 });
  const crestCrimson = new THREE.MeshStandardMaterial({ color: 0x8f2924, roughness: 0.85 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.48,
    roughness: 0.14,
    metalness: 0.18,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xffa638,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });

  // 1. Small Octagonal Stone Courtyard Fountain at (25, 0, 31)
  // Clear of innkeeper NPC at (-11, 46) and clear of center doorway path.
  const fountain = new THREE.Group();
  fountain.position.set(25, 0, 31);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 13.4, 2.2, 8), stoneMat);
  plinth.position.y = 1.1;
  plinth.receiveShadow = true;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(9.6, 1.35, 7, 8).rotateX(Math.PI / 2), paleStone);
  rim.rotation.y = Math.PI / 8;
  rim.position.y = 4.2;
  rim.castShadow = true;
  rim.receiveShadow = true;

  const basinWall = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.6, 4.4, 8, 1, true), stoneMat);
  basinWall.position.y = 3.2;
  basinWall.castShadow = true;

  const water = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 0.8, 8), waterMat);
  water.position.y = 3.8;

  const column = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.0, 9.5, 8), paleStone);
  column.position.y = 6.2;
  column.castShadow = true;

  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 2.0, 2.6, 8), paleStone);
  upperBowl.position.y = 11.2;
  upperBowl.castShadow = true;

  const upperWater = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 0.5, 8), waterMat);
  upperWater.position.y = 12.2;

  const spout = new THREE.Mesh(new THREE.OctahedronGeometry(1.7, 0), goldMat);
  spout.position.y = 14.5;

  fountain.add(plinth, basinWall, rim, water, column, upperBowl, upperWater, spout);
  group.add(fountain);

  // 2. Adventurer Guild Tavern Signpost & Hanging Lantern inside left gate (-25, 0, 64)
  const signpost = new THREE.Group();
  signpost.position.set(-25, 0, 64);

  const postBase = new THREE.Mesh(new THREE.BoxGeometry(6.4, 5, 6.4), stoneMat);
  postBase.position.y = 2.5;
  postBase.castShadow = true;

  const post = new THREE.Mesh(new THREE.BoxGeometry(3.2, 32, 3.2), oakMat);
  post.position.y = 16;
  post.castShadow = true;

  const arm = new THREE.Mesh(new THREE.BoxGeometry(14, 1.8, 1.8), ironMat);
  arm.position.set(6.5, 29, 0);
  arm.castShadow = true;

  const brace = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8.5, 1.2), ironMat);
  brace.position.set(3.2, 26, 0);
  brace.rotation.z = -Math.PI / 4;

  const board = new THREE.Mesh(new THREE.BoxGeometry(10.5, 8, 1.2), oakMat);
  board.position.set(7.2, 23.2, 0);
  board.castShadow = true;

  const crest = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0).scale(1, 1.2, 0.4), crestCrimson);
  crest.position.set(7.2, 23.2, 0.7);
  const crestBack = crest.clone();
  crestBack.position.z = -0.7;

  const rimGold = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.9, 1.6), goldMat);
  rimGold.position.set(7.2, 27.2, 0);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.2, 6), ironMat);
  lanternCap.position.set(13.2, 27.4, 0);
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.3, 4.2, 6), lanternMat);
  lanternGlass.position.set(13.2, 24.6, 0);

  signpost.add(postBase, post, arm, brace, board, crest, crestBack, rimGold, lanternCap, lanternGlass);
  group.add(signpost);

  return group;
}
