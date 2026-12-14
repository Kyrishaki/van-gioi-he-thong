import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BedDouble,
  Coffee,
  DoorOpen,
  Home,
  MessageSquare,
  Moon,
  ScrollText,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import { isDuskTime, isNightTime } from '../../../shared/timeSystem';
import { useGameStore } from '../store/useGameStore';
import type { GameEngine } from '../engine/GameEngine';
import { createCharacterRig, updateCharacterRig } from '../engine/three/AlbionModels';
import { cityTexture, masonry } from '../engine/three/CityMaterials';

const places = {
  talk: { x: 0, z: -36, label: 'Hỏi đường' },
  tea: { x: -68, z: 3, label: 'Uống trà' },
  rest: { x: 70, z: -5, label: 'Nghỉ chân' },
  exit: { x: 0, z: 75, label: 'Ra phố' },
};
type Place = keyof typeof places;
const actions = Object.keys(places) as Place[];

interface CivilianHostRig {
  root: THREE.Group;
  head: THREE.Group;
  armR: THREE.Mesh;
  update: (now: number, playerX: number, playerZ: number) => void;
}

function createCivilianHostRig(cloakHex: string, prop: GameEngine['home']['prop']): CivilianHostRig {
  const root = new THREE.Group();
  const tunicMat = new THREE.MeshStandardMaterial({ color: cloakHex, roughness: 0.88 });
  const apronMat = new THREE.MeshStandardMaterial({ color: '#eed8b6', roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#eab78d', roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#3b2822', roughness: 0.82 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#422d22', roughness: 0.85 });

  // Shadow ring under host feet
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: cityTexture('shade'), transparent: true, opacity: 0.52, depthWrite: false })
  );
  shadow.position.y = 0.3;
  root.add(shadow);

  // Legs + Boots
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.8, 10, 8), bootMat);
    leg.position.set(s * 2.4, 5, 0);
    leg.castShadow = true;
    root.add(leg);
  }

  // Tunic & Linen Apron (no armor pauldrons, weapons or combat helmet)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.4, 13, 10), tunicMat);
  torso.position.y = 15.5;
  torso.castShadow = true;
  const apron = new THREE.Mesh(new THREE.BoxGeometry(7.6, 11.5, 1.4), apronMat);
  apron.position.set(0, 14.5, 4.8);
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(5.7, 5.7, 2.0, 10), bootMat);
  sash.position.y = 12.2;
  root.add(torso, apron, sash);

  // Arms
  const armL = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.4, 10, 8), tunicMat);
  armL.position.set(-6.5, 16, 0.8);
  armL.rotation.z = 0.16;
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.4, 10, 8), tunicMat);
  armR.position.set(6.5, 16.5, 2.2);
  armR.rotation.x = -0.55;
  root.add(armL, armR);

  // Profession handheld prop
  if (prop === 'book') {
    const ledger = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.2, 7), new THREE.MeshStandardMaterial({ color: '#8f3a29', roughness: 0.7 }));
    ledger.position.set(6.8, 12.5, 6.8);
    root.add(ledger);
  } else if (prop === 'herb') {
    const sprig = new THREE.Mesh(new THREE.ConeGeometry(2.4, 7, 6), new THREE.MeshStandardMaterial({ color: '#4d8a45', roughness: 0.8 }));
    sprig.position.set(6.8, 13.5, 6.5);
    root.add(sprig);
  } else {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.5, 3.2, 10), apronMat);
    cup.position.set(6.8, 13, 6.5);
    root.add(cup);
  }

  // Head + Cloth Hair Cap + Gentle eyes
  const head = new THREE.Group();
  head.position.set(0, 25.5, 0);
  const face = new THREE.Mesh(new THREE.SphereGeometry(4.5, 12, 10), skinMat);
  face.castShadow = true;
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(4.75, 12, 8, 0, Math.PI * 2, 0, 1.65), hairMat);
  hairCap.position.y = 0.35;
  hairCap.rotation.x = -0.18;
  const bun = new THREE.Mesh(new THREE.SphereGeometry(2.0, 8, 6), apronMat);
  bun.position.set(0, 4.6, -1.6);
  head.add(face, hairCap, bun);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.6), hairMat);
    eye.position.set(s * 1.55, 0.2, 4.15);
    head.add(eye);
  }
  root.add(head);

  function update(now: number, playerX: number, playerZ: number) {
    const idle = Math.sin(now * 0.0024);
    torso.scale.y = 1 + idle * 0.015;
    armR.rotation.x = -0.55 + Math.sin(now * 0.003) * 0.08;
    const dx = playerX - root.position.x;
    const dz = playerZ - root.position.z;
    const lookYaw = Math.atan2(dx, dz);
    root.rotation.y = lookYaw * 0.45;
    head.rotation.y = Math.max(-0.55, Math.min(0.55, lookYaw * 0.4));
    head.rotation.x = Math.sin(now * 0.0018) * 0.05;
  }

  return { root, head, armR, update };
}

function furnish(scene: THREE.Scene, home: GameEngine['home'], isNight: boolean, isDusk: boolean) {
  const room = new THREE.Group();
  room.scale.x = home.mirror ? -1 : 1;
  scene.add(room);
  const wood = masonry('oak', 0xa36a43);
  const stone = masonry('ashlar', 0xbab3a1);
  const linen = new THREE.MeshStandardMaterial({ color: 0xffe6c6 });
  const red = new THREE.MeshStandardMaterial({ color: home.rug });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a358 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x392c29 });
  const green = new THREE.MeshStandardMaterial({ color: 0x56834b });

  const windowColor = isNight ? 0x6285c4 : isDusk ? 0xff9f52 : 0xffe4ad;
  const windowEmissive = isNight ? 0x3f5e9c : isDusk ? 0xff8c3a : 0xffc978;
  const windowInt = isNight ? 0.85 : isDusk ? 1.45 : 1.55;
  const glass = new THREE.MeshStandardMaterial({
    color: windowColor,
    map: cityTexture('glass'),
    emissive: windowEmissive,
    emissiveMap: cityTexture('glass'),
    emissiveIntensity: windowInt,
  });

  const cube = new THREE.BoxGeometry();
  function box(m: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const b = new THREE.Mesh(cube, m);
    b.scale.set(w, h, d);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    room.add(b);
    return b;
  }
  for (let i = -10; i <= 10; i++) box(wood, i * 13, -2, 0, 12.8, 4, 190);
  box(stone, 0, 36, -94, 280, 76, 8);
  box(red, 0, 0, 10, 116, 1, 103);
  for (const s of [-1, 1]) {
    box(wood, s * 137, 19, 0, 6, 40, 190);
    box(stone, s * 79, 8, 92, 114, 16, 7);
    box(wood, s * 79, 17, 92, 115, 3, 9);
    box(gold, s * 54, 1, 10, 2, 1, 98);
    box(gold, 0, 1, 10 + s * 47, 109, 1, 2);
    box(glass, s * 84, 44, -89, 32, 44, 2);
    for (const dx of [-18, 0, 18]) box(wood, s * 84 + dx, 44, -87, 3, 48, 4);
    for (const dy of [-23, 0, 23]) box(wood, s * 84, 44 + dy, -87, 40, 3, 4);
    for (const z of [-90, 0, 90]) box(wood, s * 134, 28, z, 9, 58, 9);
  }
  box(wood, 0, 74, -92, 281, 7, 12);
  box(wood, 0, 36, -87, 38, 72, 9);
  box(dark, 0, 15, -79, 34, 30, 15);
  box(stone, 0, 32, -78, 49, 6, 24);
  for (let i = -2; i <= 2; i++) box(glass, i * 5, 8, -70, 4, i % 2 ? 19 : 12, 4);

  // Profession wall decor flanking the chimney (left & right upper panels)
  if (home.prop === 'book' || home.prop === 'cloth') {
    box(wood, 40, 48, -88, 28, 3, 10);
    for (let b = 0; b < 4; b++) {
      box(b % 2 ? red : green, 30 + b * 6, 54, -88, 4.5, 9, 7);
    }
    if (home.prop === 'cloth') {
      box(red, -40, 44, -88, 20, 28, 1.5);
      box(gold, -40, 58, -87, 22, 2, 3);
    }
  } else {
    // Hanging botanical herbs / parchment wall board
    box(wood, -40, 52, -88, 26, 2, 4);
    for (let h = -1; h <= 1; h++) {
      box(home.prop === 'herb' ? green : linen, -40 + h * 7, 43, -88, 4, 14, 2);
    }
    box(wood, 40, 46, -88, 22, 16, 2);
    box(linen, 40, 46, -87, 18, 12, 1.5);
  }

  // Bed & Tea Table
  box(wood, 103, 9, -21, 52, 18, 93);
  box(linen, 103, 21, -21, 51, 7, 90);
  box(red, 103, 25, -7, 52, 6, 59);
  box(gold, 103, 28, -30, 52, 1, 4);
  box(linen, 103, 27, -53, 32, 6, 15);
  box(wood, -101, 17, -8, 44, 5, 56);
  for (const s of [-1, 1]) {
    box(wood, -101 + s * 16, 8, -8, 6, 16, 44);
    box(wood, -100, 7, -8 + s * 39, 32, 14, 12);
    box(linen, -100, 15, -8 + s * 39, 34, 3, 13);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(4, 2.5, 5, 12), linen);
    cup.position.set(-98, 22, -8 + s * 15);
    room.add(cup);
  }
  const pot = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 8), gold);
  pot.position.set(-103, 25, -9);
  room.add(pot);

  // Workbench in the free corner, outside the central walking area.
  box(wood, 104, 9, 64, 47, 18, 24);
  box(gold, 104, 18, 64, 48, 2, 25);
  for (let i = 0; i < 3; i++) {
    const x = 90 + i * 14;
    if (home.prop === 'book' || home.prop === 'wood') {
      for (let k = 0; k <= i + 1; k++) {
        box(home.prop === 'wood' ? wood : [red, linen, green][k % 3], x, 21 + k * 3, 64, 12, 3, 17).rotation.y =
          0.12 * (k - 1);
      }
    } else if (home.prop === 'cloth') {
      for (let j = 0; j < 3; j++) box([linen, red, green][i], x, 22 + j * 5, 64, 13, 4, 18);
    } else {
      const h = 10 + (i % 2) * 5;
      const vessel = new THREE.Mesh(
        new THREE.CylinderGeometry(home.prop === 'pot' ? 3 : 6, 5, h, 10),
        home.prop === 'grain' ? linen : red
      );
      vessel.position.set(x, 19 + h / 2, 64);
      room.add(vessel);
      if (home.prop === 'herb') {
        for (let j = -1; j <= 1; j++) box(green, x + j * 3, 24 + h, 64, 3, 13, 4).rotation.z = -j * 0.5;
      }
      if (home.prop === 'grain') box(gold, x, 20 + h, 64, 9, 2, 9);
    }
  }
  box(wood, 0, 1, 91, 43, 2, 13);

  // Balanced Hearth & Day/Night Window Lighting (no blown-out faces!)
  const fire = new THREE.PointLight(0xff8c3d, isNight ? 1650 : 1250, 225, 1.6);
  fire.position.set(0, 24, -52);
  const sunColor = isNight ? 0x7ca2d8 : isDusk ? 0xffae6b : 0xffebc5;
  const sunIntensity = isNight ? 0.58 : isDusk ? 1.25 : 1.85;
  const sun = new THREE.DirectionalLight(sunColor, sunIntensity);
  sun.position.set(-80, 185, 70);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -180, right: 180, top: 170, bottom: -180, near: 1, far: 490 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.45;
  sun.shadow.mapSize.set(1024, 1024);
  const hemiGround = isNight ? 0x3b312d : 0x746056;
  const hemiSky = isNight ? 0x627ab0 : isDusk ? 0xffcfa3 : 0xffead6;
  scene.add(sun, fire, new THREE.HemisphereLight(hemiSky, hemiGround, isNight ? 0.72 : 1.15));
  return fire;
}

export function HouseInterior({ engine }: { engine: GameEngine }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const go = useRef<(key: Place) => void>(() => {});
  const [message, setMessage] = useState(
    'Chọn góc muốn tới, bấm lên sàn để đi lại hoặc dùng WASD. Nhấn F khi đứng cạnh.'
  );
  const worldMin = useGameStore((s) => s.character?.survival?.worldTimeMinutes ?? 480);
  const isNight = isNightTime(worldMin);
  const isDusk = isDuskTime(worldMin);
  const close = () => useGameStore.getState().setActiveModal(null);

  useEffect(() => {
    const el = canvas.current!;
    const char = useGameStore.getState().character!;
    const worldMin = char.survival?.worldTimeMinutes ?? 480;
    const isNight = isNightTime(worldMin);
    const isDusk = isDuskTime(worldMin);

    const scene = new THREE.Scene();
    const cam = new THREE.OrthographicCamera(-170, 170, 126, -126, 1, 900);
    cam.position.set(0, 325, 250);
    cam.lookAt(0, 16, 0);

    let renderer: THREE.WebGLRenderer;
    function perform(key: Place) {
      if (key === 'exit') close();
      else setMessage(engine.homeAction(key));
    }
    try {
      renderer = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: true });
    } catch {
      go.current = perform;
      setMessage('Không mở được phòng 3D. Chọn hành động bên dưới.');
      return;
    }
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));

    const resize = new ResizeObserver(() => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      const half = Math.max(111, (151 * h) / w);
      cam.left = (-half * w) / h;
      cam.right = -cam.left;
      cam.top = half;
      cam.bottom = -half;
      cam.updateProjectionMatrix();
    });
    resize.observe(el);

    const fire = furnish(scene, engine.home, isNight, isDusk);
    const side = engine.home.mirror ? -1 : 1;
    const px = (key: Place) => side * places[key].x;
    const hero = createCharacterRig(char.avatar.cloakColor);
    hero.root.scale.setScalar(0.86);
    scene.add(hero.root);

    // Civilian Host stands comfortably beside the hearth so face is lit warmly, not burnt out
    const host = createCivilianHostRig(engine.home.cloak, engine.home.prop);
    host.root.position.set(side * 24, 0, -45);
    host.root.scale.setScalar(0.95);
    scene.add(host.root);

    // Soft hover target ring for floor clicks & interactive stations
    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(10, 14, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d4a853', transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    hoverRing.position.y = 1.1;
    hoverRing.visible = false;
    scene.add(hoverRing);

    let x = 0;
    let z = 55;
    let angle = -Math.PI / 2;
    let phase = 0;
    let target: Place | null = null;
    let walkPos: { x: number; z: number } | null = null;
    let last = performance.now();
    let frame = 0;
    const keys = new Set<string>();

    go.current = (key) => {
      walkPos = null;
      target = key;
      setMessage('Đang đến · ' + places[key].label);
    };
    const near = () => actions.find((k) => Math.hypot(px(k) - x, places[k].z - z) < 26);

    function keydown(e: KeyboardEvent) {
      if (e.code === 'Escape') {
        close();
        return;
      }
      if (e.code === 'KeyF' && !e.repeat) {
        const key = near();
        if (key) {
          target = null;
          walkPos = null;
          perform(key);
        } else {
          setMessage('Hãy đến gần chủ nhà, bàn trà, giường hoặc cửa.');
        }
      }
      if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
        keys.add(e.code);
        target = null;
        walkPos = null;
      }
    }
    const keyup = (e: KeyboardEvent) => keys.delete(e.code);
    const blur = () => keys.clear();
    const held = (code: string, arrow: string) => Number(keys.has(code) || keys.has(arrow));

    function hitGround(clientX: number, clientY: number): THREE.Vector3 | null {
      const b = el.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(
        new THREE.Vector2((2 * (clientX - b.left)) / b.width - 1, 1 - (2 * (clientY - b.top)) / b.height),
        cam
      );
      return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    }

    function detectPlaceAt(p: THREE.Vector3): Place | null {
      const localX = p.x * side;
      if (localX < -72 && localX > -133 && p.z > -46 && p.z < 48) return 'tea';
      if (localX > 74 && localX < 134 && p.z > -72 && p.z < 45) return 'rest';
      if (Math.abs(p.x) < 27 && p.z > 68 && p.z < 112) return 'exit';
      if (Math.hypot(p.x - host.root.position.x, p.z - host.root.position.z) < 22 || (Math.abs(p.x) < 22 && p.z < -34 && p.z > -75)) {
        return 'talk';
      }
      return null;
    }

    function onMove(e: PointerEvent) {
      const p = hitGround(e.clientX, e.clientY);
      if (!p) {
        hoverRing.visible = false;
        return;
      }
      const pl = detectPlaceAt(p);
      if (pl) {
        hoverRing.visible = true;
        hoverRing.position.set(px(pl), 1.1, places[pl].z);
        el.style.cursor = 'pointer';
      } else {
        hoverRing.visible = false;
        el.style.cursor = 'default';
      }
    }

    function onClick(e: PointerEvent) {
      const p = hitGround(e.clientX, e.clientY);
      if (!p) return;
      const pl = detectPlaceAt(p);
      if (pl) {
        go.current(pl);
        return;
      }
      // Empty floor click moves the hero calmly without triggering tea/rest/talk
      target = null;
      walkPos = {
        x: THREE.MathUtils.clamp(p.x, -68, 68),
        z: THREE.MathUtils.clamp(p.z, -40, 75),
      };
    }

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerdown', onClick);
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    window.addEventListener('blur', blur);

    function draw(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let dx = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft');
      let dz = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp');

      if (target) {
        dx = px(target) - x;
        dz = places[target].z - z;
        if (Math.hypot(dx, dz) < 3) {
          const key = target;
          target = null;
          dx = dz = 0;
          perform(key);
          angle = key === 'rest' || key === 'tea' ? (px(key) > 0 ? 0 : Math.PI) : -Math.PI / 2;
        }
      } else if (walkPos) {
        dx = walkPos.x - x;
        dz = walkPos.z - z;
        if (Math.hypot(dx, dz) < 3) {
          walkPos = null;
          dx = dz = 0;
        }
      }

      const len = Math.hypot(dx, dz);
      if (len > 0) {
        angle = Math.atan2(dz, dx);
        const step = target || walkPos ? Math.min(len, dt * 119) : dt * 119;
        x = THREE.MathUtils.clamp(x + (step * dx) / len, -70, 70);
        z = THREE.MathUtils.clamp(z + (step * dz) / len, -41, 77);
        phase += dt * 10;
      }

      updateCharacterRig(hero, {
        attackSwing: 0,
        dashTime: 0,
        shieldActive: false,
        now,
        x,
        y: z,
        aimAngle: angle,
        walkPhase: phase,
        isMoving: len > 0,
        cloakColor: char.avatar.cloakColor,
      });
      hero.weaponGroup.visible = hero.offhandGroup.visible = hero.groundRing.visible = false;
      host.update(now, x, z);

      fire.intensity = (isNight ? 1600 : 1220) + 120 * Math.sin(now * 0.01);
      renderer.render(scene, cam);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerdown', onClick);

      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          disposedGeos.add(o.geometry);
          for (const m of [o.material].flat()) disposedMats.add(m);
        } else if (o instanceof THREE.DirectionalLight) {
          o.shadow.dispose();
        }
      });
      for (const g of disposedGeos) g.dispose();
      for (const m of disposedMats) m.dispose();
      renderer.dispose();
    };
  }, [engine]);

  const placeIcon = (key: Place) => {
    switch (key) {
      case 'talk':
        return <MessageSquare className="h-4 w-4 stroke-[1.5] text-[#d4a853]" />;
      case 'tea':
        return <Coffee className="h-4 w-4 stroke-[1.5] text-[#4cc38a]" />;
      case 'rest':
        return <BedDouble className="h-4 w-4 stroke-[1.5] text-[#5b9bd5]" />;
      case 'exit':
        return <DoorOpen className="h-4 w-4 stroke-[1.5] text-[#c4bdb2]" />;
    }
  };

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="Không gian nhà dân & quán trọ"
      className="fixed inset-0 z-[150] flex flex-col items-center overflow-auto bg-[#14110e] p-3 sm:p-4 text-[#efe9de]"
    >
      <div className="flex w-full max-w-5xl flex-1 flex-col gap-3">
        {/* Inn / Home Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[rgba(212,168,83,0.28)] bg-[#1c1814] px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#d4a853]/40 bg-[#262019] text-[#d4a853]">
              <Home className="h-4 w-4 stroke-[1.5]" />
            </span>
            <div>
              <div className="text-[11px] font-medium text-[#9c958a]">Nhật ký trú chân</div>
              <h1 className="font-fantasy font-serif text-lg sm:text-xl font-semibold text-[#efe9de]">
                {engine.homeLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-[rgba(239,233,222,0.12)] bg-[#161310] px-2.5 py-1.5 text-xs text-[#c4bdb2]">
              {isNight ? (
                <Moon className="h-3.5 w-3.5 stroke-[1.5] text-[#5b9bd5]" />
              ) : isDusk ? (
                <Sunset className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
              ) : (
                <Sun className="h-3.5 w-3.5 stroke-[1.5] text-[#d4a853]" />
              )}
              <span>{isNight ? 'Đêm khuya' : isDusk ? 'Hoàng hôn' : 'Ban ngày'}</span>
            </span>

            <button
              type="button"
              onClick={close}
              className="lg-btn-ghost inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-medium text-[#efe9de] cursor-pointer"
            >
              <span>Rời nhà</span>
              <span className="sys-keycap">Esc</span>
              <X className="h-3.5 w-3.5 stroke-[1.5] text-[#9c958a]" />
            </button>
          </div>
        </header>

        {/* Framed 3D Room Viewport */}
        <div className="relative flex min-h-[200px] flex-1 basis-0 overflow-hidden rounded-[16px] border border-[rgba(212,168,83,0.28)] bg-[#1a1510]">
          <canvas ref={canvas} className="h-full w-full touch-none" />
          <div className="pointer-events-none absolute bottom-3 left-3 hidden sm:flex items-center gap-2 rounded-[8px] border border-[rgba(239,233,222,0.12)] bg-[#14110e]/85 px-2.5 py-1 text-[11px] text-[#c4bdb2]">
            <span className="sys-keycap">WASD</span>
            <span>Di chuyển</span>
            <span className="text-[#9c958a]">·</span>
            <span className="sys-keycap">F</span>
            <span>Tương tác</span>
          </div>
        </div>

        {/* Journal Log Strip */}
        <div
          aria-live="polite"
          className="flex items-center gap-2.5 rounded-[10px] border border-[rgba(239,233,222,0.1)] bg-[#1c1814] px-4 py-2.5 text-xs text-[#c4bdb2]"
        >
          <ScrollText className="h-4 w-4 shrink-0 stroke-[1.5] text-[#d4a853]" />
          <span className="leading-snug">{message}</span>
        </div>

        {/* 4 Station Actions */}
        <div className="grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4">
          {actions.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => go.current(key)}
              className="lg-card inline-flex items-center justify-center gap-2 rounded-[10px] px-3 py-3 text-xs sm:text-sm font-medium text-[#efe9de] cursor-pointer"
            >
              {placeIcon(key)}
              <span>{key === 'tea' ? engine.home.tea : places[key].label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
