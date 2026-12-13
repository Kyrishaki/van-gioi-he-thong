import * as THREE from 'three';
import { pick, rollFor } from '../../../../shared/worldVariety';
import { yardBuilder } from './StreetLife';
import { cityTexture, masonry } from './CityMaterials';

const mat = (color: string, extra?: THREE.MeshStandardMaterialParameters) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
const pigments = ['#bd472e', '#45658c', '#34715e', '#c28839'];
const goods = ['#e15531', '#82abca', '#74a338', '#d59042'];

export function merchantBooth(kind: number, nightGlowMats?: THREE.MeshStandardMaterial[]) {
  const { box, put, finish } = yardBuilder();
  const oak = masonry('oak', 0xb78658);
  const cream = mat('#efd7a9', { roughness: 0.9 });
  const dye = mat(pigments[kind], { roughness: 0.88 });
  const produce = mat(goods[kind]);
  const trim = mat('#5c3d28', { roughness: 0.85 });
  const iron = mat('#332b29', { metalness: 0.65, roughness: 0.42 });

  // Ground contact shadow disc
  const shadeMat = new THREE.MeshBasicMaterial({
    map: cityTexture('shade'),
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  put(new THREE.PlaneGeometry(108, 72).rotateX(-Math.PI / 2), shadeMat, 0, 0.25, 2);

  // Corner timber posts & stone footings
  for (const side of [-1, 1]) {
    box(oak, side * 30, 20, 0, 3.2, 40, 4.2);
    box(trim, side * 30, 3.5, 0, 7.5, 7, 8.2);
    box(oak, side * 30, 20, -14, 2.8, 36, 3.2);
  }
  // Overhead beam & hanging guild plaque on front-left post
  box(trim, 0, 39, -14, 64, 3, 4);
  box(iron, -33, 30, 2, 7, 1.2, 1.2);
  box(dye, -35, 25, 2, 1.2, 8, 10);

  // Hanging brass lantern on front-right post (lights up at dusk/night)
  box(iron, 33, 30, 3, 7, 1.2, 1.2);
  const lanternGlass = mat('#fde047', { emissive: '#ffaa44', emissiveIntensity: 1.2, roughness: 0.25 });
  nightGlowMats?.push(lanternGlass);
  put(new THREE.CylinderGeometry(2.6, 2.1, 6, 8), lanternGlass, 35.5, 25.5, 3);
  put(new THREE.ConeGeometry(3.6, 2.8, 8), iron, 35.5, 29.2, 3);

  // Counter & draped cloth apron
  box(oak, 0, 10, 9, 62, 16, 14);
  box(trim, 0, 17, 9, 65, 2.2, 16);
  box(dye, 0, 11, 16.5, 51, 10, 1);

  // 3-segment curved draped awning canopy
  for (let i = -4; i <= 4; i++) {
    const fabric = i % 2 ? cream : dye;
    box(fabric, i * 7.8, 41.2, -7.5, 7.8, 1.6, 14, 0.14);
    box(fabric, i * 7.8, 38.2, 4.5, 7.8, 1.6, 13, 0.34);
    box(fabric, i * 7.8, 33.4, 14.5, 7.8, 1.6, 10, 0.56);
    box(fabric, i * 7.8, 29.2, 18.2, 7.8, 4.8, 1.2);
  }

  // Distinct craft & cargo silhouettes per stall kind (readable without text)
  if (kind === 0) {
    // Fruit & Produce: 3 woven tapered baskets overflowing with stacked multi-colored fruits
    const berryRed = mat('#d94832', { roughness: 0.55 });
    const citrus = mat('#e88c28', { roughness: 0.55 });
    const pear = mat('#d8bd45', { roughness: 0.6 });
    const fruitMats = [berryRed, citrus, pear];
    for (let bi = 0; bi < 3; bi++) {
      const bx = (bi - 1) * 20;
      put(new THREE.CylinderGeometry(7.2, 5.2, 6, 10), trim, bx, 21, 9);
      const fm = fruitMats[bi];
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2;
        put(new THREE.SphereGeometry(2.4, 8, 6), fm, bx + Math.cos(ang) * 3.1, 24.4, 9 + Math.sin(ang) * 2.6);
      }
      put(new THREE.SphereGeometry(2.6, 8, 6), fm, bx, 26.8, 9);
    }
    // Side crate angled on ground
    box(oak, -39, 6.5, 1, 13, 13, 14);
    put(new THREE.SphereGeometry(4.5, 8, 6), citrus, -39, 15, 1);
  } else if (kind === 1) {
    // Dyed Cloth: Overhead hanging dye bolts + rolled bolts + folded fabric stacks
    box(trim, 0, 33, -8, 52, 1.8, 1.8);
    const clothPalette = [
      mat('#3b5f8a', { roughness: 0.9 }),
      mat('#a83830', { roughness: 0.9 }),
      mat('#2f6e59', { roughness: 0.9 }),
      mat('#d49a38', { roughness: 0.9 }),
    ];
    for (let i = 0; i < 4; i++) {
      const cx = -18 + i * 12;
      box(clothPalette[i], cx, 24.5, -8, 8.5, 15.5, 1.3);
      // Horizontal rolled bolt on counter
      put(new THREE.CylinderGeometry(2.6, 2.6, 12, 10).rotateX(Math.PI / 2), clothPalette[i], cx, 20.8, 9);
    }
    // Folded cloth stack
    for (let layer = 0; layer < 3; layer++) {
      box(clothPalette[(layer + 1) % 4], 23, 19.5 + layer * 2.6, 9, 11, 2.2, 11);
    }
    box(oak, 39, 7, 0, 12, 14, 14);
    put(new THREE.CylinderGeometry(3.2, 3.2, 13, 10).rotateZ(Math.PI / 4), clothPalette[0], 39, 17, 0);
  } else if (kind === 2) {
    // Herbs & Remedies: Hanging dried bundles + terracotta planters + glowing elixir vials + mortar
    const leafGreen = mat('#4e8238', { roughness: 0.85 });
    const dryHerb = mat('#8d9948', { roughness: 0.9 });
    const terra = mat('#a65436', { roughness: 0.88 });
    const elixir = mat('#34d399', { emissive: '#10b981', emissiveIntensity: 0.72, roughness: 0.2 });
    nightGlowMats?.push(elixir);
    for (let i = -2; i <= 2; i++) {
      put(new THREE.ConeGeometry(2.4, 9, 6).rotateX(Math.PI), i % 2 ? leafGreen : dryHerb, i * 10, 32.5, 10);
    }
    for (const px of [-19, 0]) {
      put(new THREE.CylinderGeometry(4.4, 3.1, 6.5, 9), terra, px, 21.4, 9);
      for (let j = 0; j < 4; j++) {
        const geo = new THREE.SphereGeometry(1, 6, 5).scale(1.6, 4.6, 1.8).rotateZ(j % 2 ? 0.35 : -0.35);
        put(geo, j % 2 ? leafGreen : produce, px + (j - 1.5) * 1.4, 26.2, 9 + (j % 2 ? 1.4 : -1.4));
      }
    }
    // Stone mortar & glowing vials
    put(new THREE.CylinderGeometry(4.2, 2.8, 4.5, 10), mat('#7a736a'), 18, 20.5, 10);
    put(new THREE.CylinderGeometry(1.3, 1.5, 4.5, 8), elixir, 25, 20.5, 7);
    put(new THREE.CylinderGeometry(1.1, 1.3, 3.8, 8), mat('#38bdf8', { emissive: '#0284c7', emissiveIntensity: 0.7 }), 27.5, 20, 11);
    put(new THREE.CylinderGeometry(5, 3.6, 9, 10), terra, -39, 4.5, 0);
    put(new THREE.SphereGeometry(5, 8, 6), leafGreen, -39, 11, 0);
  } else {
    // Bakery & Hot Buns: Wooden baker peels, scored golden loaves, round buns & warm ember oven
    const crust = mat('#c77d32', { roughness: 0.72 });
    const score = mat('#6e3a16', { roughness: 0.85 });
    const ember = mat('#fb923c', { emissive: '#ea580c', emissiveIntensity: 0.95 });
    nightGlowMats?.push(ember);
    // Baker trays with scored loaves
    for (const tx of [-19, 1]) {
      box(cream, tx, 18.8, 9, 16, 1.2, 12);
      for (const lz of [6.5, 11.5]) {
        put(new THREE.SphereGeometry(1, 10, 6).scale(5.6, 2.3, 2.4), crust, tx, 20.4, lz);
        box(score, tx, 22.3, lz, 7.2, 0.5, 0.7);
      }
    }
    // Warm pastry box with ember heat
    box(trim, 21, 22, 8, 14, 8, 12);
    box(ember, 21, 20, 14.1, 8, 3.2, 0.8);
    for (let r = 0; r < 3; r++) {
      put(new THREE.SphereGeometry(2.1, 8, 6).scale(1.1, 0.75, 1.1), crust, 17 + r * 4, 27, 8);
    }
    box(oak, 39, 6.5, 0, 12, 13, 14);
    box(trim, 39, 11, 0, 13, 2, 15);
  }

  return finish();
}

// Actors are grouped by joint so a coat, belt and apron share a draw call.
function citizen(color: string, vendor = false) {
  const root = new THREE.Group();
  const { box, put, finish } = yardBuilder();
  const cloth = mat(color);
  const skin = mat('#d8a476');
  const dark = mat('#402820');
  const shadeMat = new THREE.MeshBasicMaterial({
    map: cityTexture('shade'),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  put(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), shadeMat, 0, 0.25, 0);
  put(new THREE.CylinderGeometry(4, 5.4, 11, 8), cloth, 0, 13, 0);
  put(new THREE.CylinderGeometry(5, 5.1, 1.6, 8), dark, 0, 11, 0);
  put(new THREE.SphereGeometry(4, 10, 7), skin, 0, 21, 0);
  put(new THREE.SphereGeometry(4.2, 10, 5, 0, Math.PI * 2, 0, 1.4), dark, 0, 21, -0.4);
  if (vendor) {
    put(new THREE.CylinderGeometry(3, 6, 3, 12), cloth, 0, 25, 0);
    box(mat('#f4e2be'), 0, 12, 4.4, 7, 10, 1);
  }
  for (const side of [-1, 1]) {
    box(dark, side * 1.5, 21, 3.7, 0.8, 0.85, 0.6);
    box(cloth, side * 5, 14, 1, 2.5, 7, 3, -0.35);
    box(skin, side * 5, 10, 2.6, 2.2, 3, 2);
  }
  const legs = [-1, 1].map((side) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(3, 8, 3.6).translate(0, -4, 0), dark);
    leg.position.set(side * 2, 9, 0);
    root.add(leg);
    return leg;
  });
  root.add(finish());
  return { root, legs };
}

export function marketTrade(x: number, z: number, kind: number) {
  const root = new THREE.Group();
  root.position.set(x, 1.8, z);
  const rng = rollFor('customer', x, z);
  const pace = 0.72 + rng() * 0.48;
  const vendor = citizen(pigments[kind], true);
  const buyer = citizen(
    pick(rng, ['#426678', '#915334', '#69527b', '#70834c', '#a46a29', '#533a42', '#914c6a'])
  );
  buyer.root.scale.setScalar(0.88 + rng() * 0.22);
  vendor.root.position.z = -4;
  const bag = new THREE.Mesh(new THREE.SphereGeometry(3.8, 8, 6), mat(goods[kind]));
  root.add(vendor.root, buyer.root, bag);
  const side = rng() < 0.5 ? -1 : 1;
  const start = rng() * 12;

  function update(now: number, _dt?: number, _playerX?: number, _playerZ?: number) {
    const t = (now * pace / 1000 + start) % 12;
    const walk = t < 4 || t > 8;
    const browse = t >= 4 && t <= 5.4;
    const u = Math.max(0, Math.min(1, t < 6 ? 1 - t / 4 : (t - 8) / 4));
    const gait = walk ? Math.sin(now * 0.012 * pace) * 0.52 : 0;
    const swayX = browse ? Math.sin((t - 4) * Math.PI * 1.4) * 5.5 : 0;
    buyer.root.position.set(side * 46 * u + swayX, Math.abs(gait) * 1.4, 29 + u * 7);
    buyer.root.rotation.y = walk
      ? Math.atan2(side * 46, 7) + (t < 4 ? Math.PI : 0)
      : Math.PI + (browse ? Math.sin((t - 4) * 4) * 0.22 : 0);
    buyer.legs[0].rotation.x = gait;
    buyer.legs[1].rotation.x = -gait;
    vendor.root.rotation.x = t > 5 && t < 7 ? Math.sin((t - 5) * Math.PI) * 0.23 : 0;
    const handoff = THREE.MathUtils.smoothstep(t, 5.4, 6.7);
    bag.visible = t > 5.3;
    bag.position.set(
      buyer.root.position.x + 4,
      22 - 10 * handoff + 5 * Math.sin(handoff * Math.PI),
      THREE.MathUtils.lerp(9, buyer.root.position.z - 3, handoff)
    );
  }
  update(Date.now());
  return { root, update };
}

// The wagon rolls down one side of the avenue, slows cleanly around pedestrians, and steers into turns.
export function horseCart(
  cx: number,
  cz: number,
  span: number,
  offset: number,
  nightGlowMats?: THREE.MeshStandardMaterial[]
) {
  const root = new THREE.Group();
  const { box, put, finish } = yardBuilder();
  const rng = rollFor('cart', cx, cz, offset);
  const cargo = pick(rng, ['grain', 'cloth', 'crates']);
  const oak = masonry('oak', 0xb98652);
  const iron = mat('#392b27');
  const hide = mat(pick(rng, ['#8d4b2f', '#47322b', '#aea69b', '#382f32', '#af6a39']));
  const flax = mat('#efd3a0');
  const dye = mat(pick(rng, pigments));
  const lanternMat = mat('#fde047', { emissive: '#ffaa44', emissiveIntensity: 1.25 });
  nightGlowMats?.push(lanternMat);

  const shadeMat = new THREE.MeshBasicMaterial({
    map: cityTexture('shade'),
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  put(new THREE.PlaneGeometry(46, 60).rotateX(-Math.PI / 2), shadeMat, 0, 0.25, -24);

  box(oak, 0, 13, -24, 31, 4, 46);
  for (const side of [-1, 1]) {
    for (const y of [17, 23]) box(oak, side * 15, y, -24, 2, 5, 46);
    box(iron, side * 10, 18, 12, 1.6, 2, 42);
    box(oak, 0, 20, -24 + side * 22, 31, 12, 2);
  }
  // Front carriage brass lantern
  box(iron, 13, 25, -1, 2.5, 4, 2.5);
  box(lanternMat, 13, 25, 0.2, 2, 3, 1.5);

  for (const z of [-36, -21]) {
    for (const x of [-7, 7]) {
      if (cargo === 'crates') {
        box(oak, x, 24, z, 13, 17, 14);
        box(iron, x, 32.8, z, 2, 1, 14);
        continue;
      }
      if (cargo === 'cloth') {
        for (let layer = 0; layer < 3; layer++) box(layer === 1 ? flax : dye, x, 21 + layer * 5, z, 13, 4.8, 14);
        continue;
      }
      put(new THREE.SphereGeometry(1, 9, 7).scale(7, 11, 7), flax, x, 23, z);
      put(new THREE.CylinderGeometry(2.6, 2, 3, 7), oak, x, 34, z);
    }
  }
  const wheels: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-39, -9]) {
      const wheel = yardBuilder();
      wheel.put(new THREE.TorusGeometry(9, 1.4, 5, 18).rotateY(Math.PI / 2), iron, 0, 0, 0);
      for (let i = 0; i < 5; i++) wheel.box(oak, 0, 0, 0, 1.5, 1.4, 18, (i * Math.PI) / 5);
      const joint = wheel.finish();
      joint.position.set(side * 17, 10, z);
      wheels.push(joint);
      root.add(joint);
    }
  }
  const driver = citizen(pick(rng, pigments));
  driver.root.position.set(0, 20, -5);
  driver.legs.forEach((leg) => (leg.rotation.x = -1.42));
  root.add(driver.root, finish());

  const horse = new THREE.Group();
  horse.position.z = 25;
  root.add(horse);
  const body = yardBuilder();
  body.put(new THREE.PlaneGeometry(24, 42).rotateX(-Math.PI / 2), shadeMat, 0, 0.25, 2);
  const oval = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) =>
    body.put(new THREE.SphereGeometry(1, 12, 8).scale(w, h, d), m, x, y, z, tilt);
  oval(hide, 0, 22, 0, 7.5, 8.3, 16);
  oval(hide, 0, 29, 11, 5.2, 12, 5, 0.48);
  oval(iron, 0, 31, 7, 2.8, 10, 3, 0.5);
  oval(hide, 0, 38, 17, 4.3, 5, 7.8, 0.48);
  oval(iron, 0, 34, 23, 3.6, 3.6, 3.5);
  oval(iron, 0, 17, -16, 2, 11, 2.6, 0.32);
  body.box(iron, 0, 30, 0, 14, 2, 4);
  for (const side of [-1, 1]) {
    oval(iron, side * 4, 39, 17, 0.78, 0.95, 0.8);
    oval(hide, side * 2.5, 43, 14, 1.35, 3.3, 1.4);
    body.box(iron, side * 7.1, 23, 0, 1.6, 14, 3);
    body.box(iron, side * 5.2, 33, 6, 0.7, 0.7, 33, -0.22);
  }
  const torso = body.finish();
  horse.add(torso);
  const legs = [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => {
      const leg = new THREE.Group();
      const knee = new THREE.Group();
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(3, 1.6, 10, 8), hide);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.1, 9, 8), hide);
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(3, 2.8, 4), iron);
      thigh.position.y = -5;
      shin.position.y = -4.5;
      hoof.position.set(0, -10, 0.4);
      knee.position.y = -10;
      knee.add(shin, hoof);
      leg.add(thigh, knee);
      leg.position.set(side * 4, 21, end * 10);
      horse.add(leg);
      return { leg, knee, phase: side * end };
    })
  );

  const turn = 22;
  const length = span * 4 + 2 * Math.PI * turn;
  let travel = ((offset % length) + length) % length;
  let wheelSpin = travel / 9;
  let gaitPhase = 0;
  let currentSpeed = 43;

  function update(now: number, dt = 0.016, playerX?: number, playerZ?: number) {
    const stepDt = Math.max(0.001, Math.min(0.05, dt));
    const dir = travel < length / 2 ? 1 : -1;
    const dist = travel % (length / 2);
    const a = Math.max(0, dist - 2 * span) / turn;
    const yaw = dir * Math.PI / 2 - a;
    const pxPos = cx + dir * (dist < 2 * span ? dist - span : span + Math.sin(a) * turn);
    const pzPos = cz - dir * Math.cos(a) * turn;

    // Gentle pedestrian yield when player crosses right in front of horse carriage
    let targetSpeed = a > 0.05 && a < Math.PI - 0.05 ? 31 : 43;
    if (playerX !== undefined && playerZ !== undefined) {
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const relX = playerX - pxPos;
      const relZ = playerZ - pzPos;
      const forwardDot = relX * fwdX + relZ * fwdZ;
      const lateralDist = Math.abs(relX * fwdZ - relZ * fwdX);
      if (forwardDot > 4 && forwardDot < 110 && lateralDist < 38) {
        targetSpeed = 12;
      }
    }
    currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, stepDt * 5);

    const ds = currentSpeed * stepDt;
    travel = (travel + ds) % length;
    wheelSpin += ds / 9;
    gaitPhase += ds * 0.14;

    const nextDir = travel < length / 2 ? 1 : -1;
    const nextDist = travel % (length / 2);
    const nextA = Math.max(0, nextDist - 2 * span) / turn;
    const nextX = nextDist < 2 * span ? nextDist - span : span + Math.sin(nextA) * turn;
    const nextYaw = nextDir * Math.PI / 2 - nextA;

    root.position.set(cx + nextDir * nextX, 1.95, cz - nextDir * Math.cos(nextA) * turn);
    root.rotation.y = nextYaw;

    // Articulate horse slightly ahead into the curve
    const turning = nextA > 0.02 && nextA < Math.PI - 0.02 ? -Math.sin(nextA) * 0.28 * nextDir : 0;
    horse.rotation.y = turning;

    for (const wheel of wheels) wheel.rotation.x = wheelSpin;
    const strideScale = Math.max(0.15, Math.min(1, currentSpeed / 43));
    torso.position.y = Math.abs(Math.cos(gaitPhase)) * 0.8 * strideScale;
    for (const { leg, knee, phase } of legs) {
      leg.rotation.x = Math.sin(gaitPhase) * phase * 0.38 * strideScale;
      knee.rotation.x = Math.max(0, Math.cos(gaitPhase) * phase) * 0.58 * strideScale;
    }
  }
  update(Date.now(), 0.016);
  return { root, update };
}
