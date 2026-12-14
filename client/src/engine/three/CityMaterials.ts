import * as THREE from 'three';

type Surface = 'ashlar' | 'slate' | 'paving' | 'oak' | 'glass' | 'rose' | 'shade';
const cache = new Map<Surface, THREE.CanvasTexture>();

export function clearCityTextures() {
  cache.forEach((texture) => texture.dispose());
  cache.clear();
}

function paintAstronomicalRose(c: CanvasRenderingContext2D, n: number, rand: () => number) {
  c.fillStyle = '#120c14';
  c.fillRect(0, 0, n, n);
  c.save();
  c.translate(256, 256);

  // Outer celestial backdrop glow
  const outerGlow = c.createRadialGradient(0, 0, 28, 0, 0, 248);
  outerGlow.addColorStop(0, '#4d321c');
  outerGlow.addColorStop(0.55, '#1d1b33');
  outerGlow.addColorStop(1, '#0e0b16');
  c.fillStyle = outerGlow;
  c.beginPath();
  c.arc(0, 0, 246, 0, Math.PI * 2);
  c.fill();

  const jewels = ['#ffd98e', '#f5b041', '#5ca9e6', '#a78bfa', '#e879a8', '#52c49c', '#ffeeb8'];
  c.strokeStyle = '#140e14';
  c.lineWidth = 5;

  // Outer zodiacal ring segments
  for (let i = 0; i < 24; i++) {
    const a0 = (i * Math.PI) / 12;
    const a1 = ((i + 1) * Math.PI) / 12;
    c.fillStyle = i % 2 === 0 ? '#3b6ea5' : '#6c4f9e';
    c.beginPath();
    c.arc(0, 0, 236, a0, a1);
    c.arc(0, 0, 206, a1, a0, true);
    c.closePath();
    c.fill();
    c.stroke();
  }

  // 12-fold lancet petals & inner star tracery
  for (let i = 0; i < 12; i++) {
    c.save();
    c.rotate((i * Math.PI) / 6);
    for (const [r, w, h] of [
      [154, 34, 68],
      [88, 19, 40],
      [219, 10, 13],
    ]) {
      c.fillStyle = jewels[Math.floor(rand() * jewels.length)];
      c.beginPath();
      c.ellipse(0, r, w, h, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    // Astrolabe radial spokes & degree ticks
    c.strokeStyle = '#d4a656';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(0, 44);
    c.lineTo(0, 204);
    c.stroke();
    c.restore();
  }

  // Concentric brass astrolabe halo rings
  for (const [radius, lw, col] of [
    [206, 6, '#c89b4b'],
    [132, 4, '#e5c172'],
    [62, 4, '#c89b4b'],
  ] as const) {
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.stroke();
  }

  // Radiant sun-star center medallion
  c.fillStyle = '#fff1b3';
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const rr = i % 2 === 0 ? 44 : 24;
    if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
  c.strokeStyle = '#69441d';
  c.lineWidth = 4;
  c.stroke();

  c.restore();
}

function paintCelestialGlass(c: CanvasRenderingContext2D, n: number, rand: () => number) {
  c.fillStyle = '#18110c';
  c.fillRect(0, 0, n, n);

  const warmPanes = ['#ffd584', '#f4b25c', '#ffe7a8', '#e69545', '#ffd07b'];
  const coolAccents = ['#7cb4d8', '#9c89d9', '#f7cf86'];

  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 4; x++) {
      const isBorder = y < 2 || x === 0 || x === 3;
      const palette = isBorder && rand() < 0.35 ? coolAccents : warmPanes;
      c.fillStyle = palette[Math.floor(rand() * palette.length)];
      c.fillRect(x * 128 + 8, y * 51 + 4, 112, 44);
    }
  }

  // Diagonal lead-came diamond lattice
  c.strokeStyle = 'rgba(26, 17, 13, 0.72)';
  c.lineWidth = 3;
  for (let i = -n; i < n * 2; i += 64) {
    c.beginPath();
    c.moveTo(i, 0);
    c.lineTo(i + n, n);
    c.stroke();
    c.beginPath();
    c.moveTo(i, n);
    c.lineTo(i + n, 0);
    c.stroke();
  }

  // Structural horizontal transoms & central mullion
  c.fillStyle = '#241a13';
  for (const y of [104, 307, 410]) c.fillRect(0, y, n, 10);
  c.fillRect(242, 0, 28, n);

  // Twin Gothic arch frames + small celestial star medallion at top center
  c.strokeStyle = '#1b130e';
  c.lineWidth = 18;
  for (const x of [128, 384]) {
    c.beginPath();
    c.arc(x, 130, 120, Math.PI, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = '#fff2be';
  c.beginPath();
  c.arc(256, 66, 22, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#241a13';
  c.lineWidth = 5;
  c.stroke();
}

function addPeriodicNoise(c: CanvasRenderingContext2D, n: number, rand: () => number, strength = 1) {
  const data = c.getImageData(0, 0, n, n);
  for (const frequency of [4, 16, 64, 256, 512]) {
    const noise = Float32Array.from({ length: frequency ** 2 }, () => rand() - 0.5);
    const sample = (x: number, y: number) => noise[(y % frequency) * frequency + (x % frequency)];
    const amp = (frequency === 512 ? 32 : 20) * strength;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const u = (x * frequency) / n;
        const v = (y * frequency) / n;
        const a = Math.floor(u);
        const b = Math.floor(v);
        const f = u - a;
        const g = v - b;
        const d =
          ((sample(a, b) * (1 - f) + sample(a + 1, b) * f) * (1 - g) +
            (sample(a, b + 1) * (1 - f) + sample(a + 1, b + 1) * f) * g) *
          amp;
        const p = (y * n + x) * 4;
        for (let k = 0; k < 3; k++) {
          data.data[p + k] = Math.max(0, Math.min(255, data.data[p + k] + d));
        }
      }
    }
  }
  c.putImageData(data, 0, 0);
}

// Bake mortar, edge wear, moss and mineral variation once. Every district shares these maps.
export function cityTexture(kind: Surface) {
  const existing = cache.get(kind);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  const n = (canvas.width = canvas.height = 512);
  const c = canvas.getContext('2d')!;
  let seed = 2418;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  if (kind === 'shade') {
    const g = c.createRadialGradient(256, 256, 35, 256, 256, 256);
    g.addColorStop(0, '#080505ed');
    g.addColorStop(0.57, '#080505a8');
    g.addColorStop(1, '#08050500');
    c.fillStyle = g;
    c.fillRect(0, 0, n, n);
  } else if (kind === 'rose') {
    paintAstronomicalRose(c, n, rand);
  } else if (kind === 'glass') {
    paintCelestialGlass(c, n, rand);
  } else {
    const slate = kind === 'slate';
    const wood = kind === 'oak';
    const paving = kind === 'paving';
    const ashlar = kind === 'ashlar';
    const rows = wood ? 1 : slate ? 24 : paving ? 16 : 12;

    // Mortar / seam base
    c.fillStyle = slate ? '#1c2233' : wood ? '#2c1b10' : paving ? '#332f28' : '#352f29';
    c.fillRect(0, 0, n, n);

    for (let row = 0; row < rows; row++) {
      const h = n / rows;
      const y = row * h;
      const count = wood ? 9 : slate ? 16 : paving ? 11 : 6 + Math.floor(rand() * 3);
      const widths = Array.from({ length: count }, () => 1 + (rand() - 0.5) * (slate ? 0.1 : 0.65));
      const total = widths.reduce((a, b) => a + b);
      let x = row % 2 ? -n / count / 2 : 0;

      for (const width of widths) {
        const w = (n * width) / total;
        const baseLight = (slate ? 54 : wood ? 44 : paving ? 55 : 67) + rand() * 16;
        const dampTint = paving && rand() < 0.24 ? -10 : 0;
        const mossChance = rand();

        for (const dx of [x, x + n]) {
          if (dx >= n) continue;
          const gradient = c.createLinearGradient(dx, y, wood ? dx + w : dx, wood ? y : y + h);
          const tone = (v: number) => {
            if (wood) return `hsl(${27 + (row % 3)},36%,${Math.max(12, v)}%)`;
            if (slate) return `hsl(${226 + (row % 4) * 3},22%,${Math.max(16, v)}%)`;
            if (paving) return `hsl(${34 + (dampTint ? 16 : 0)},${dampTint ? 13 : 10}%,${Math.max(14, v + dampTint)}%)`;
            return `hsl(35,11%,${Math.max(16, v)}%)`;
          };

          gradient.addColorStop(0, tone(slate ? baseLight - 26 : baseLight + 13));
          gradient.addColorStop(0.14, tone(slate ? baseLight - 6 : baseLight + 2));
          gradient.addColorStop(0.88, tone(baseLight - 6));
          gradient.addColorStop(1, tone(slate ? baseLight - 32 : baseLight - 25));
          c.fillStyle = gradient;

          const padX = ashlar ? 1.15 : paving ? 1.25 : 0.75;
          const padY = ashlar ? 1.15 : paving ? 1.2 : 0.7;
          c.beginPath();
          c.roundRect(dx + padX, y + padY, w - padX * 2, h - padY * 2, slate ? 1.4 : 2.2 + rand() * 2.8);
          c.fill();

          // Subtle bevel lip at top edge of stone/slate for deeper mortar relief
          if (ashlar || paving || slate) {
            c.strokeStyle = slate ? 'rgba(182, 204, 244, 0.14)' : 'rgba(255, 244, 224, 0.14)';
            c.lineWidth = 1;
            c.beginPath();
            c.moveTo(dx + padX + 2, y + padY + 1);
            c.lineTo(dx + w - padX - 2, y + padY + 1);
            c.stroke();
          }

          // Rich oak wood grain fibers & knots
          if (wood) {
            for (let i = 0; i < 48; i++) {
              const gx = dx + rand() * (w - 3);
              const gy = rand() * n;
              const gh = 40 + rand() * 280;
              c.fillStyle = i % 5 === 0 ? 'rgba(210, 154, 96, 0.11)' : 'rgba(28, 15, 8, 0.18)';
              c.fillRect(gx, gy, 0.9 + rand() * 2.1, Math.min(gh, n - gy));
            }
            if (rand() < 0.45) {
              const kx = dx + w * (0.25 + rand() * 0.5);
              const ky = rand() * n;
              c.strokeStyle = 'rgba(32, 17, 9, 0.24)';
              c.lineWidth = 1.4;
              for (let r = 3; r <= 9; r += 3) {
                c.beginPath();
                c.ellipse(kx, ky, r * 0.55, r * 1.9, 0, 0, Math.PI * 2);
                c.stroke();
              }
            }
          }

          // Subtle moss & mineral lichen along ashlar wall bases & damp paving seams
          if ((ashlar && (row >= rows - 3 || mossChance < 0.22)) || (paving && mossChance < 0.28)) {
            const mossAlpha = ashlar && row >= rows - 2 ? 0.22 : 0.12;
            c.fillStyle = `rgba(68, 98, 48, ${mossAlpha})`;
            const mw = w * (0.28 + rand() * 0.35);
            const mx = dx + rand() * Math.max(1, w - mw);
            c.beginPath();
            c.ellipse(mx + mw * 0.5, y + h - 2, mw * 0.5, 3.2 + rand() * 3.5, 0, 0, Math.PI * 2);
            c.fill();
          }

          // Subtle damp sheen pockets on paving stones
          if (paving && dampTint < 0) {
            c.fillStyle = 'rgba(42, 62, 68, 0.16)';
            c.beginPath();
            c.ellipse(dx + w * 0.5, y + h * 0.55, w * 0.32, h * 0.28, 0, 0, Math.PI * 2);
            c.fill();
          }
        }
        x += w;
      }
    }

    // Periodic noise keeps the material continuous at the UV boundaries.
    addPeriodicNoise(c, n, rand, slate ? 0.85 : 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  cache.set(kind, tex);
  return tex;
}

export function masonry(kind: 'ashlar' | 'paving' | 'slate' | 'oak', color = 0xffffff) {
  const map = cityTexture(kind);
  const mat = new THREE.MeshStandardMaterial({
    color,
    map,
    bumpMap: map,
    bumpScale: kind === 'paving' ? 0.78 : kind === 'ashlar' ? 0.52 : 0.44,
    roughness: kind === 'slate' ? 0.48 : kind === 'oak' ? 0.78 : 0.88,
  });
  // World-space projection keeps masonry courses at the same height on every instance.
  if (kind === 'ashlar' || kind === 'paving') {
    const projection =
      kind === 'paving'
        ? 'wp.xz / 105.0'
        : '(abs(normal.y) > 0.7 ? wp.xz : vec2(abs(normal.x)>0.7 ? wp.z : wp.x,wp.y)) / 67.0';
    mat.customProgramCacheKey = () => kind;
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
        #include <uv_vertex>
        vec4 pCity = vec4(position,1.0);
        #ifdef USE_INSTANCING
          pCity = instanceMatrix * pCity;
        #endif
        vec3 wp = (modelMatrix * pCity).xyz;
        vMapUv = ${projection};
        vBumpMapUv = vMapUv;
      `
      );
    };
  }
  return mat;
}
