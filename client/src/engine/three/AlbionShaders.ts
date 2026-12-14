import * as THREE from 'three';

export const sharedShaderUniforms = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.6, 0.72, 0.35).normalize() },
  uSkyHorizon: { value: new THREE.Color('#8db8d9') },
  uSkyZenith: { value: new THREE.Color('#386291') },
  uDayFactor: { value: 1.0 },
  uNightFactor: { value: 0.0 },
  uTwilightFactor: { value: 0.0 },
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
 * Patches MeshStandardMaterial to inject multi-octave procedural noise patches across
 * world XZ coordinates, creating damp hollows, organic moss patches, and micro soil grain.
 */
export function applyMacroTerrainShader(
  mat: THREE.MeshStandardMaterial,
  accentHex: string
): void {
  const accentColor = new THREE.Color(accentHex);
  mat.customProgramCacheKey = () => `albion-macro-terrain-v2-${accentHex}`;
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
float nMacro = albNoise2D(vMacroWorldPos.xz * 0.0011);
float nMeso = albNoise2D(vMacroWorldPos.xz * 0.0046 + vec2(17.3, 9.1));
float nMicro = albNoise2D(vMacroWorldPos.xz * 0.019 + vec2(43.7, 29.4));
float nDetail = albNoise2D(vMacroWorldPos.xz * 0.062 - vec2(11.8, 37.2));
float fbmPatch = nMacro * 0.48 + nMeso * 0.30 + nMicro * 0.15 + nDetail * 0.07;
float dampHollow = smoothstep(0.54, 0.22, nMeso * 0.65 + nMicro * 0.35);
float mossCluster = smoothstep(0.56, 0.84, nMeso * 0.55 + nMicro * 0.45) * (1.0 - dampHollow * 0.45);
diffuseColor.rgb = mix(diffuseColor.rgb, uMacroAccent, clamp(fbmPatch * 0.42, 0.0, 0.46));
diffuseColor.rgb = mix(diffuseColor.rgb, uMacroAccent * vec3(0.84, 1.05, 0.82), mossCluster * 0.22);
diffuseColor.rgb *= mix(1.0, 0.78, dampHollow);
float sunDryCrest = smoothstep(0.36, 0.84, fbmPatch);
diffuseColor.rgb *= (0.94 + 0.14 * sunDryCrest);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float rMeso = albNoise2D(vMacroWorldPos.xz * 0.0046 + vec2(17.3, 9.1));
float rMicro = albNoise2D(vMacroWorldPos.xz * 0.019 + vec2(43.7, 29.4));
float rDamp = smoothstep(0.54, 0.22, rMeso * 0.65 + rMicro * 0.35);
roughnessFactor = clamp(roughnessFactor - rDamp * 0.16, 0.38, 1.0);`
      );
  };
  mat.needsUpdate = true;
}

/**
 * Patches tree foliage materials with multi-frequency canopy height wind sway in vertex space
 * and warm sunlit crown / subsurface backlit rim light in fragment space.
 */
export function applyFoliageShader(mat: THREE.MeshStandardMaterial): void {
  mat.customProgramCacheKey = () => 'albion-foliage-sway-v2';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedShaderUniforms.uTime;
    shader.uniforms.uSunDir = sharedShaderUniforms.uSunDir;
    shader.uniforms.uDayFactor = sharedShaderUniforms.uDayFactor;
    shader.uniforms.uTwilightFactor = sharedShaderUniforms.uTwilightFactor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
varying vec3 vFoliageWorldNormal;
varying vec3 vFoliageWorldPos;`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
vec3 folObjNorm = objectNormal;
#ifdef USE_INSTANCING
  folObjNorm = mat3(instanceMatrix) * folObjNorm;
#endif
vFoliageWorldNormal = normalize(mat3(modelMatrix) * folObjNorm);`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec4 folWp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  folWp = instanceMatrix * folWp;
#endif
folWp = modelMatrix * folWp;
float swayHeight = clamp(max(0.0, transformed.y * 0.044), 0.0, 2.2);
float swayGust = sin(uTime * 1.45 + folWp.x * 0.013 + folWp.z * 0.011);
float swayCross = cos(uTime * 2.35 + folWp.x * 0.024 - folWp.z * 0.019);
float swayFlutter = sin(uTime * 4.6 + folWp.x * 0.09 + folWp.y * 0.11 + folWp.z * 0.08);
transformed.x += (swayGust * 1.45 + swayCross * 0.55 + swayFlutter * 0.22) * swayHeight;
transformed.z += (swayCross * 1.15 + swayGust * 0.45 - swayFlutter * 0.18) * swayHeight;
transformed.y += swayFlutter * 0.12 * swayHeight;
vFoliageWorldPos = folWp.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uSunDir;
uniform float uDayFactor;
uniform float uTwilightFactor;
varying vec3 vFoliageWorldNormal;
varying vec3 vFoliageWorldPos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float crownSun = clamp(vFoliageWorldNormal.y * 0.5 + 0.5, 0.0, 1.0);
vec3 warmCanopy = diffuseColor.rgb * mix(vec3(1.18, 1.15, 0.90), vec3(1.24, 1.04, 0.78), uTwilightFactor);
vec3 coolShade = diffuseColor.rgb * vec3(0.66, 0.78, 0.84);
diffuseColor.rgb = mix(coolShade, warmCanopy, smoothstep(0.18, 0.88, crownSun));`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
vec3 folViewDir = normalize(cameraPosition - vFoliageWorldPos);
vec3 folSunDir = normalize(uSunDir);
float folBackScatter = pow(clamp(dot(folViewDir, -folSunDir), 0.0, 1.0), 2.5);
float folRimWrap = pow(1.0 - abs(dot(normalize(vFoliageWorldNormal), folViewDir)), 1.75);
float folTopExposure = smoothstep(-0.18, 0.75, vFoliageWorldNormal.y);
float folSunActive = clamp(uDayFactor * 0.85 + uTwilightFactor * 0.9, 0.0, 1.0) * smoothstep(0.02, 0.35, folSunDir.y + 0.12);
vec3 folSssTint = mix(vec3(0.45, 0.84, 0.38), vec3(1.0, 0.72, 0.34), clamp(uTwilightFactor * 0.75 + 0.22, 0.0, 1.0));
totalEmissiveRadiance += diffuseColor.rgb * folSssTint * (folBackScatter * 0.52 + folRimWrap * 0.26) * folTopExposure * folSunActive;`
      );
  };
  mat.needsUpdate = true;
}

/**
 * Stylized animated water ShaderMaterial with Fresnel sky reflection, 2-layer smooth bottom
 * caustics, sun-sparkling ripples, and organic shoreline foam.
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
      uSkyHorizon: sharedShaderUniforms.uSkyHorizon,
      uSkyZenith: sharedShaderUniforms.uSkyZenith,
      uDayFactor: sharedShaderUniforms.uDayFactor,
      uNightFactor: sharedShaderUniforms.uNightFactor,
      uTwilightFactor: sharedShaderUniforms.uTwilightFactor,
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
uniform vec3 uSkyHorizon;
uniform vec3 uSkyZenith;
uniform float uDayFactor;
uniform float uNightFactor;
uniform float uTwilightFactor;
uniform vec3 uDeepColor;
uniform vec3 uShallowColor;
varying vec2 vUv;
varying vec3 vWorldPos;

float causticLayer(vec2 p, float t) {
  vec2 q = p + vec2(sin(p.y * 1.3 + t), cos(p.x * 1.15 - t * 0.85)) * 0.55;
  float c1 = sin(q.x * 2.1 + t * 1.1) * cos(q.y * 1.9 - t * 0.9);
  float c2 = sin((q.x + q.y) * 1.75 - t * 1.25) * cos((q.x - q.y) * 1.65 + t * 0.8);
  return smoothstep(0.15, 0.95, 1.0 - abs(c1 + c2) * 0.55);
}

void main() {
  vec2 centered = (vUv - 0.5) * 2.0;
  float radial = clamp(length(centered), 0.0, 1.0);

  float w1 = sin(vWorldPos.x * 0.08 + uTime * 2.1) * cos(vWorldPos.z * 0.07 - uTime * 1.6);
  float w2 = sin((vWorldPos.x + vWorldPos.z) * 0.055 - uTime * 1.35);
  float wave = (w1 + w2) * 0.5;

  // Perturbed water surface normal for Fresnel reflection & crisp sun ripples
  float nx = sin(vWorldPos.x * 0.09 + uTime * 2.05) * cos(vWorldPos.z * 0.075 - uTime * 1.5)
           + sin((vWorldPos.x - vWorldPos.z) * 0.14 + uTime * 2.7) * 0.45;
  float nz = cos(vWorldPos.z * 0.092 - uTime * 1.75) * sin(vWorldPos.x * 0.068 + uTime * 1.35)
           + cos((vWorldPos.x + vWorldPos.z) * 0.13 - uTime * 2.4) * 0.45;
  vec3 N = normalize(vec3(nx * 0.085, 1.0, nz * 0.085));
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);

  // Base radial depth gradient
  vec3 waterBody = mix(uDeepColor, uShallowColor, smoothstep(0.22, 0.95, radial));
  waterBody *= (0.42 + 0.62 * uDayFactor);

  // Two-layer smooth scrolling bottom caustics visible through shallow/mid depth
  float caustA = causticLayer(vWorldPos.xz * 0.052 + vec2(uTime * 0.16, uTime * 0.11), uTime * 0.85);
  float caustB = causticLayer(vWorldPos.xz * 0.078 + vec2(-uTime * 0.14, uTime * 0.18), -uTime * 0.72);
  float caustics = pow(clamp(caustA * caustB * 1.38, 0.0, 1.0), 1.65);
  float shallowMask = smoothstep(0.16, 0.86, radial) * (1.0 - smoothstep(0.92, 1.0, radial));
  vec3 causticCol = mix(vec3(0.32, 0.82, 0.94), vec3(0.95, 0.78, 0.48), uTwilightFactor * 0.55);
  waterBody += causticCol * caustics * shallowMask * (0.16 + 0.34 * uDayFactor);
  waterBody += vec3(0.04, 0.09, 0.12) * smoothstep(0.2, 0.85, wave) * (0.4 + 0.6 * uDayFactor);

  // Fresnel sky reflection
  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.1);
  vec3 R = reflect(-V, N);
  vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, clamp(R.y * 0.8 + 0.15, 0.0, 1.0));
  vec3 baseCol = mix(waterBody, skyRefl, clamp(fresnel * 0.72 + 0.10, 0.0, 0.78));

  // Sun/moon sparkling ripples
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 92.0);
  float shimmer = pow(max(0.0, sin(vWorldPos.x * 0.22 + vWorldPos.z * 0.18 + uTime * 3.4) * cos(vWorldPos.z * 0.24 - uTime * 2.9)), 6.0);
  float crestGlint = pow(max(0.0, wave), 3.5);
  vec3 glintCol = mix(vec3(0.96, 0.98, 1.0), vec3(1.0, 0.78, 0.48), uTwilightFactor * 0.7);
  glintCol = mix(glintCol, vec3(0.68, 0.84, 1.0), uNightFactor * 0.8);
  baseCol += glintCol * (spec * 0.9 + (crestGlint * 0.32 + shimmer * 0.42) * (0.28 + 0.55 * max(0.0, L.y)));

  // Natural multi-frequency shoreline foam + gentle receding ripple line
  float shoreNoise = sin(vWorldPos.x * 0.11 + uTime * 1.4) * 0.022
                   + cos(vWorldPos.z * 0.13 - uTime * 1.1) * 0.018
                   + wave * 0.026;
  float foamEdge = smoothstep(0.83, 0.955, radial + shoreNoise);
  float foamRipple = smoothstep(0.71, 0.745, radial + shoreNoise * 0.75) * (1.0 - smoothstep(0.745, 0.79, radial + shoreNoise * 0.75));
  float foamCut = 1.0 - smoothstep(0.955, 1.0, radial);
  vec3 foamTint = mix(vec3(0.88, 0.96, 1.0), vec3(0.45, 0.58, 0.75), uNightFactor * 0.78);
  foamTint = mix(foamTint, vec3(1.0, 0.88, 0.76), uTwilightFactor * 0.42);
  vec3 finalCol = mix(baseCol, foamTint, clamp(foamEdge * 0.58 + foamRipple * 0.24, 0.0, 0.72));
  float alpha = mix(0.92, 0.62, smoothstep(0.72, 1.0, radial)) * clamp(foamCut + 0.35, 0.0, 1.0);

  gl_FragColor = vec4(finalCol, alpha);
}`,
  });
}

/**
 * Japanese light-novel / Ghibli-inspired dynamic celestial sky dome shader:
 * horizon-to-zenith gradient, solar disc + Mie glow, moon + twinkling stars,
 * and drifting anime cumulus / stratocumulus cloud bands.
 */
export function createFantasySkyShaderMaterial(
  horizonHex = '#8db8d9',
  zenithHex = '#386291'
): THREE.ShaderMaterial {
  const horizon = new THREE.Color(horizonHex);
  const zenith = new THREE.Color(zenithHex);
  const mid = horizon.clone().lerp(zenith, 0.48);

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: sharedShaderUniforms.uTime,
      uSunDir: sharedShaderUniforms.uSunDir,
      uMoonDir: { value: new THREE.Vector3(0.55, 0.48, -0.68).normalize() },
      uHorizonColor: { value: horizon },
      uMidColor: { value: mid },
      uZenithColor: { value: zenith },
      uSunColor: { value: new THREE.Color('#fff2cf') },
      uCloudSunColor: { value: new THREE.Color('#fff7eb') },
      uCloudShadowColor: { value: new THREE.Color('#8ea5cc') },
      uDayFactor: sharedShaderUniforms.uDayFactor,
      uNightFactor: sharedShaderUniforms.uNightFactor,
      uTwilightFactor: sharedShaderUniforms.uTwilightFactor,
      uCloudDensity: { value: 0.48 },
    },
    vertexShader: `
varying vec3 vSkyDir;
void main() {
  vSkyDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uHorizonColor;
uniform vec3 uMidColor;
uniform vec3 uZenithColor;
uniform vec3 uSunColor;
uniform vec3 uCloudSunColor;
uniform vec3 uCloudShadowColor;
uniform float uDayFactor;
uniform float uNightFactor;
uniform float uTwilightFactor;
uniform float uCloudDensity;
varying vec3 vSkyDir;

float skyHash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
  return fract(p.x * p.y);
}

float skyNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = skyHash21(i);
  float b = skyHash21(i + vec2(1.0, 0.0));
  float c = skyHash21(i + vec2(0.0, 1.0));
  float d = skyHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float skyFbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += amp * skyNoise2D(p);
    p = rot * p * 2.04 + vec2(13.1, 7.7);
    amp *= 0.5;
  }
  return v;
}

float starLayer(vec2 uv, float scale, float density, float t) {
  vec2 gv = fract(uv * scale) - 0.5;
  vec2 id = floor(uv * scale);
  float h = skyHash21(id);
  if (h < density) return 0.0;
  vec2 offset = vec2(skyHash21(id + 11.3), skyHash21(id + 27.9)) - 0.5;
  float d = length(gv - offset * 0.65);
  float twinkle = 0.62 + 0.38 * sin(t * (1.8 + h * 3.5) + h * 42.0);
  return smoothstep(0.11, 0.0, d) * twinkle;
}

void main() {
  vec3 dir = normalize(vSkyDir);
  float h = clamp(dir.y, -0.25, 1.0);

  // Smooth horizon -> mid -> zenith sky gradient
  vec3 skyCol = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, max(0.0, h)));
  skyCol = mix(skyCol, uZenithColor, smoothstep(0.20, 0.86, max(0.0, h)));
  if (h < 0.0) {
    skyCol = mix(uHorizonColor, uHorizonColor * 0.68, clamp(-h * 4.5, 0.0, 1.0));
  }

  // Solar disc, Mie scattering glow, and twilight horizon bloom
  vec3 sunDir = normalize(uSunDir);
  float sunCos = max(dot(dir, sunDir), 0.0);
  float sunMask = smoothstep(-0.08, 0.18, sunDir.y) * (1.0 - smoothstep(0.72, 0.98, uNightFactor));
  float mieGlow = pow(sunCos, 5.0) * (0.22 + 0.32 * uTwilightFactor) * (1.0 - smoothstep(0.0, 0.55, max(0.0, h)));
  float sunHalo = pow(sunCos, 28.0) * 0.55 + pow(sunCos, 160.0) * 0.85;
  float sunDisc = smoothstep(0.9987, 0.9994, sunCos) * 1.45;
  skyCol += uSunColor * (mieGlow + sunHalo + sunDisc) * sunMask;

  // Starfield + celestial nebula band + crescent/full moon at night
  if (uNightFactor > 0.04 && h > -0.02) {
    float horizonFade = smoothstep(0.01, 0.24, h);
    vec2 skyPlane = dir.xz / (abs(dir.y) + 0.45);
    float stars = starLayer(skyPlane, 24.0, 0.91, uTime) * 0.85
                + starLayer(skyPlane + vec2(4.2, -2.9), 42.0, 0.94, uTime * 1.2) * 0.65;
    float mwBand = exp(-abs(dir.x * 0.54 + dir.y * 0.62 - dir.z * 0.57) * 5.5);
    vec3 starCol = mix(vec3(0.84, 0.91, 1.0), vec3(1.0, 0.94, 0.84), skyHash21(floor(skyPlane * 24.0)));
    skyCol += starCol * stars * uNightFactor * horizonFade;
    skyCol += vec3(0.14, 0.19, 0.34) * mwBand * (0.45 + 0.55 * skyFbm(skyPlane * 2.2)) * uNightFactor * horizonFade;

    vec3 moonDir = normalize(uMoonDir);
    float moonCos = dot(dir, moonDir);
    float moonDisc = smoothstep(0.9988, 0.99935, moonCos);
    float moonCut = smoothstep(0.9987, 0.9993, dot(dir, normalize(moonDir + vec3(0.017, 0.012, 0.0))));
    float crescent = clamp(moonDisc - moonCut * 0.72, 0.0, 1.0);
    float moonHalo = pow(max(moonCos, 0.0), 38.0) * 0.28;
    vec3 moonCol = vec3(0.85, 0.93, 1.0);
    skyCol += moonCol * (crescent * 1.15 + moonHalo) * smoothstep(0.15, 0.75, uNightFactor) * horizonFade;
  }

  // Slow-drifting anime / light-novel cumulus & stratocumulus cloud bands
  if (h > 0.01 && uCloudDensity > 0.01) {
    vec2 cloudUv = dir.xz / (h + 0.19);
    vec2 drift = vec2(uTime * 0.011, uTime * 0.0055);
    float cBase = skyFbm(cloudUv * 0.52 + drift);
    float cDetail = skyFbm(cloudUv * 1.35 - drift * 1.4);
    float cloudShape = cBase * 0.72 + cDetail * 0.28;
    float threshold = mix(0.64, 0.44, uCloudDensity);
    float cloudAlpha = smoothstep(threshold, threshold + 0.18, cloudShape);

    // Directional top/bottom cloud shading toward the sun
    vec2 sunStep = sunDir.xz * 0.075;
    float cSunSample = skyFbm((cloudUv + sunStep) * 0.52 + drift) * 0.72 + cDetail * 0.28;
    float cloudLight = clamp(0.45 + (cloudShape - cSunSample) * 4.2 + sunDir.y * 0.35, 0.0, 1.0);
    vec3 cloudCol = mix(uCloudShadowColor, uCloudSunColor, cloudLight);

    // Warm rim near sunset/sunrise
    float sunCloudRim = pow(sunCos, 6.0) * (0.25 + 0.45 * uTwilightFactor);
    cloudCol += uSunColor * sunCloudRim * 0.42;

    float horizonMist = smoothstep(0.01, 0.22, h);
    skyCol = mix(skyCol, cloudCol, cloudAlpha * horizonMist * 0.78);
  }

  gl_FragColor = vec4(skyCol, 1.0);
}`,
  });
}

/**
 * Soft slanted crepuscular god-ray shader for dawn / golden hour sunbeams.
 */
export function createVolumetricSunbeamMaterial(colorHex = '#ffe6b0'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: sharedShaderUniforms.uTime,
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.16 },
    },
    vertexShader: `
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
    fragmentShader: `
uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  // Soft radial edge fade across beam width (no hard plane edges)
  float radial = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
  radial = pow(max(radial, 0.0), 1.85);

  // Soft vertical fade near sky top and ground touch
  float vertical = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));

  // View-angle softness so grazing angles fade cleanly
  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  float viewFade = pow(abs(dot(normalize(vWorldNormal), viewDir)), 0.85);

  // Subtle drifting light striations
  float rayBands = 0.72 + 0.28 * sin(vUv.x * 16.0 + uTime * 0.45 + vWorldPos.x * 0.01);
  float shimmer = 0.85 + 0.15 * sin(uTime * 1.1 + vWorldPos.z * 0.015);

  float alpha = radial * vertical * viewFade * rayBands * shimmer * uOpacity;
  gl_FragColor = vec4(uColor, alpha);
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
    positions.push(Math.cos(a) * r, Math.sin(a) * r, 0);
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
