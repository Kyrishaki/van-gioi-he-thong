import * as THREE from 'three';

export const sharedShaderUniforms = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.6, 0.72, 0.35).normalize() },
};

function seededRand(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Patches MeshStandardMaterial to inject large-scale procedural noise patches across
 * world XZ coordinates, completely breaking up repeating ground texture tiling.
 */
export function applyMacroTerrainShader(
  mat: THREE.MeshStandardMaterial,
  accentHex: string
): void {
  const accentColor = new THREE.Color(accentHex);
  mat.customProgramCacheKey = () => `albion-macro-terrain-${accentHex}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMacroAccent = { value: accentColor };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vMacroWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec4 macroWp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  macroWp = instanceMatrix * macroWp;
#endif
macroWp = modelMatrix * macroWp;
vMacroWorldPos = macroWp.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uMacroAccent;
varying vec3 vMacroWorldPos;
float albHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float albNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = albHash21(i);
  float b = albHash21(i + vec2(1.0, 0.0));
  float c = albHash21(i + vec2(0.0, 1.0));
  float d = albHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float nBig = albNoise2D(vMacroWorldPos.xz * 0.0014);
float nMed = albNoise2D(vMacroWorldPos.xz * 0.0048 + vec2(17.3, 9.1));
float nPatch = nBig * 0.65 + nMed * 0.35;
diffuseColor.rgb = mix(diffuseColor.rgb, uMacroAccent, clamp(nPatch * 0.36, 0.0, 0.42));
float hollow = smoothstep(0.28, 0.78, nMed);
diffuseColor.rgb *= (0.86 + 0.24 * hollow);`
      );
  };
  mat.needsUpdate = true;
}

/**
 * Patches tree foliage materials with subtle wind sway in vertex space
 * and warm sunlit crown / shaded underside gradient in fragment space.
 */
export function applyFoliageShader(mat: THREE.MeshStandardMaterial): void {
  mat.customProgramCacheKey = () => 'albion-foliage-sway-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedShaderUniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
varying vec3 vFoliageWorldNormal;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
vFoliageWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec4 folWp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  folWp = instanceMatrix * folWp;
#endif
folWp = modelMatrix * folWp;
float swayHeight = max(0.0, transformed.y * 0.045);
float swayPhase = uTime * 1.85 + folWp.x * 0.015 + folWp.z * 0.012;
transformed.x += sin(swayPhase) * 1.8 * swayHeight;
transformed.z += cos(swayPhase * 0.82) * 1.4 * swayHeight;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vFoliageWorldNormal;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float crownSun = clamp(vFoliageWorldNormal.y * 0.5 + 0.5, 0.0, 1.0);
vec3 warmCanopy = diffuseColor.rgb * vec3(1.16, 1.14, 0.92);
vec3 coolShade = diffuseColor.rgb * vec3(0.68, 0.78, 0.82);
diffuseColor.rgb = mix(coolShade, warmCanopy, smoothstep(0.18, 0.88, crownSun));`
      );
  };
  mat.needsUpdate = true;
}

/**
 * Stylized animated water ShaderMaterial with shoreline foam, radial depth tint,
 * dual-scrolling wave highlights, and directional sun specular glints.
 */
export function createStylizedWaterMaterial(
  deepHex = '#0c4a6e',
  shallowHex = '#1e88a8'
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: sharedShaderUniforms.uTime,
      uSunDir: sharedShaderUniforms.uSunDir,
      uDeepColor: { value: new THREE.Color(deepHex) },
      uShallowColor: { value: new THREE.Color(shallowHex) },
    },
    vertexShader: `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
    fragmentShader: `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
varying vec2 vUv;
varying vec3 vWorldPos;

void main() {
  vec2 centered = (vUv - 0.5) * 2.0;
  float radial = clamp(length(centered), 0.0, 1.0);

  float w1 = sin(vWorldPos.x * 0.08 + uTime * 2.1) * cos(vWorldPos.z * 0.07 - uTime * 1.6);
  float w2 = sin((vWorldPos.x + vWorldPos.z) * 0.055 - uTime * 1.35);
  float wave = (w1 + w2) * 0.5;

  vec3 baseCol = mix(uDeepColor, uShallowColor, smoothstep(0.25, 0.96, radial));
  baseCol += vec3(0.05, 0.11, 0.14) * smoothstep(0.2, 0.85, wave);

  // Specular sun glints across wave crests
  float glint = pow(max(0.0, wave), 4.0) * (0.35 + 0.35 * max(0.0, uSunDir.y));
  baseCol += vec3(0.92, 0.97, 1.0) * glint * 0.65;

  // Animated foamy edge ring near shoreline
  float foamBand = smoothstep(0.82, 0.96, radial + wave * 0.035);
  float foamCut = 1.0 - smoothstep(0.95, 1.0, radial);
  vec3 finalCol = mix(baseCol, vec3(0.86, 0.95, 0.99), foamBand * 0.55);
  float alpha = mix(0.90, 0.62, smoothstep(0.7, 1.0, radial)) * clamp(foamCut + 0.35, 0.0, 1.0);

  gl_FragColor = vec4(finalCol, alpha);
}`,
  });
}

// =========================================================================
// SCULPTED GEOMETRY FACTORIES (NO PRIMITIVE BLOCKY LOOK)
// =========================================================================

export function createOrganicRockGeo(
  radius: number,
  detail = 1,
  seed = 101,
  flatness = 0.72
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.getAttribute('position');
  const rng = seededRand(seed);

  // Deduplicate displaced vertices by rounded coordinate key so seams never crack
  const dispMap = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${Math.round(x * 100)}_${Math.round(y * 100)}_${Math.round(z * 100)}`;
    let d = dispMap.get(key);
    if (!d) {
      const n = 0.76 + rng() * 0.44;
      const ridge = Math.sin(x * 0.18 + seed) * Math.cos(z * 0.16) * 0.16;
      const sx = x * (n + ridge);
      const sy = (y < 0 ? y * 0.35 : y * n * flatness);
      const sz = z * (n - ridge * 0.7);
      d = [sx, sy, sz];
      dispMap.set(key, d);
    }
    pos.setXYZ(i, d[0], d[1], d[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createOrganicLakeGeo(radius: number, seed = 77): THREE.BufferGeometry {
  const segs = 36;
  const positions: number[] = [0, 0, 0];
  const uvs: number[] = [0.5, 0.5];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const lobe =
      1 +
      Math.sin(a * 3 + seed) * 0.11 +
      Math.cos(a * 5 - seed * 0.7) * 0.065 +
      Math.sin(a * 2 + 1.1) * 0.08;
    const r = radius * lobe;
    positions.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    uvs.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
  }
  for (let i = 1; i <= segs; i++) {
    indices.push(0, i, i + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createGabledRoofGeo(width: number, height: number, depth: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(0, height);
  shape.lineTo(hw, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 1.8,
    bevelSize: 1.4,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function createPagodaRoofGeo(radius: number, height: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.88, height * 0.08),
    new THREE.Vector2(radius * 0.56, height * 0.34),
    new THREE.Vector2(radius * 0.28, height * 0.72),
    new THREE.Vector2(radius * 0.06, height),
    new THREE.Vector2(0, height * 1.06),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.computeVertexNormals();
  return geo;
}

export function createSculptedBladeGeo(length: number, width: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw * 0.9, 0);
  shape.lineTo(-hw, length * 0.74);
  shape.lineTo(0, length);
  shape.lineTo(hw, length * 0.74);
  shape.lineTo(hw * 0.9, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.9,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.4,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.45, 0);
  geo.computeVertexNormals();
  return geo;
}

export function createCurvedCapeGeo(topW: number, botW: number, height: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, height, 6, 8);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i); // -0.5 .. 0.5
    const ny = pos.getY(i); // -h/2 .. h/2
    const t = 1 - (ny + height * 0.5) / height; // 0 at top, 1 at bottom
    const w = topW + (botW - topW) * t;
    const curveZ = -Math.sin(t * Math.PI * 0.85) * 3.5 - Math.abs(nx) * 2.4;
    const ripple = Math.sin(nx * 9.0) * 0.85 * t;
    pos.setXYZ(i, nx * w, ny, curveZ + ripple);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createDragonWingGeo(span: number, chord: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(span * 0.45, chord * 0.62);
  shape.lineTo(span, chord * 0.42);
  shape.lineTo(span * 0.78, -chord * 0.18);
  shape.lineTo(span * 0.58, -chord * 0.04);
  shape.lineTo(span * 0.34, -chord * 0.36);
  shape.lineTo(span * 0.14, -chord * 0.16);
  shape.lineTo(0, -chord * 0.42);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.6,
    bevelEnabled: true,
    bevelThickness: 0.7,
    bevelSize: 0.6,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.8);
  geo.computeVertexNormals();
  return geo;
}

export function createArmorTorsoGeo(scale = 1): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(5.2 * scale, 0),
    new THREE.Vector2(6.1 * scale, 2.2 * scale),
    new THREE.Vector2(5.4 * scale, 5.5 * scale),
    new THREE.Vector2(6.9 * scale, 10.5 * scale),
    new THREE.Vector2(7.3 * scale, 13.6 * scale),
    new THREE.Vector2(4.9 * scale, 15.6 * scale),
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.scale(1.12, 1, 0.78);
  geo.translate(0, -7.6 * scale, 0);
  geo.computeVertexNormals();
  return geo;
}
