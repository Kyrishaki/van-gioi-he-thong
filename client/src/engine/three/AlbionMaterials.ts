import { clearCityTextures } from './CityMaterials';
import * as THREE from 'three';
import type { ZoneId } from '../../../../shared/types';

export type GroundKind =
  | 'grass'
  | 'cobble'
  | 'sand'
  | 'volcanic'
  | 'snow'
  | 'swamp'
  | 'ocean'
  | 'arcane'
  | 'nether';

export type ObstacleTheme =
  | 'forest'
  | 'ruins'
  | 'desert'
  | 'volcano'
  | 'glacier'
  | 'ocean'
  | 'nether'
  | 'heaven';

export type ArchTextureKind = 'stoneWall' | 'timberWall' | 'roofTiles' | 'bark';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export interface ZoneTheme3D {
  skyColor: string;
  skyZenith: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  rimColor: string;
  rimIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  hearthColor: string;
  hearthIntensity: number;
  particleColor: string;
  particleKind: 'dust' | 'snow' | 'ember' | 'spore';
  groundKind: GroundKind;
  groundBase: string;
  groundAccent: string;
  obstacleTheme: ObstacleTheme;
}

const ZONE_THEMES: Partial<Record<ZoneId, ZoneTheme3D>> = {
  hub: {
    skyColor: '#98c9eb',
    skyZenith: '#33669e',
    fogColor: '#9bc2de',
    fogDensity: 0.00038,
    sunColor: '#ffebc7',
    sunIntensity: 2.55,
    rimColor: '#91c2eb',
    rimIntensity: 0.56,
    hemiSky: '#b5d8f5',
    hemiGround: '#544535',
    hemiIntensity: 0.84,
    hearthColor: '#ffb969',
    hearthIntensity: 1.3,
    particleColor: '#fff6db',
    particleKind: 'dust',
    groundKind: 'cobble',
    groundBase: '#635c50',
    groundAccent: '#786e5e',
    obstacleTheme: 'ruins',
  },
  open_world: {
    skyColor: '#9ad4cb',
    skyZenith: '#2f6d82',
    fogColor: '#8ec4ba',
    fogDensity: 0.0004,
    sunColor: '#ffe7b3',
    sunIntensity: 2.65,
    rimColor: '#8cd4d8',
    rimIntensity: 0.54,
    hemiSky: '#b0e0d4',
    hemiGround: '#3d3926',
    hemiIntensity: 0.86,
    hearthColor: '#ffd085',
    hearthIntensity: 0.9,
    particleColor: '#fef9d7',
    particleKind: 'dust',
    groundKind: 'grass',
    groundBase: '#3c7a47',
    groundAccent: '#285936',
    obstacleTheme: 'forest',
  },
  forest: {
    skyColor: '#4e8a82',
    skyZenith: '#1a454a',
    fogColor: '#3a6e6b',
    fogDensity: 0.0005,
    sunColor: '#e6f7c8',
    sunIntensity: 2.35,
    rimColor: '#67d4c4',
    rimIntensity: 0.54,
    hemiSky: '#78bdb5',
    hemiGround: '#1e2e24',
    hemiIntensity: 0.84,
    hearthColor: '#a7f3d0',
    hearthIntensity: 0.8,
    particleColor: '#bbf7d0',
    particleKind: 'spore',
    groundKind: 'grass',
    groundBase: '#2a593a',
    groundAccent: '#1c402b',
    obstacleTheme: 'forest',
  },
  urban_ruins: {
    skyColor: '#c9936b',
    skyZenith: '#42496e',
    fogColor: '#a67a5c',
    fogDensity: 0.00046,
    sunColor: '#ffd299',
    sunIntensity: 2.5,
    rimColor: '#f5b97d',
    rimIntensity: 0.56,
    hemiSky: '#d9b08c',
    hemiGround: '#3d3329',
    hemiIntensity: 0.82,
    hearthColor: '#fbbf24',
    hearthIntensity: 0.95,
    particleColor: '#fde68a',
    particleKind: 'dust',
    groundKind: 'cobble',
    groundBase: '#6b5b49',
    groundAccent: '#4f4336',
    obstacleTheme: 'ruins',
  },
  desert_waste: {
    skyColor: '#dbb07b',
    skyZenith: '#4b6e9e',
    fogColor: '#cca06e',
    fogDensity: 0.00044,
    sunColor: '#ffe2ad',
    sunIntensity: 2.68,
    rimColor: '#f5cc90',
    rimIntensity: 0.52,
    hemiSky: '#f0d7a8',
    hemiGround: '#634122',
    hemiIntensity: 0.84,
    hearthColor: '#ffd485',
    hearthIntensity: 0.75,
    particleColor: '#fde68a',
    particleKind: 'dust',
    groundKind: 'sand',
    groundBase: '#b88b52',
    groundAccent: '#946b38',
    obstacleTheme: 'desert',
  },
  poison_swamp: {
    skyColor: '#3e6357',
    skyZenith: '#18332f',
    fogColor: '#2f4f45',
    fogDensity: 0.00058,
    sunColor: '#c8ebb0',
    sunIntensity: 1.95,
    rimColor: '#5eead4',
    rimIntensity: 0.52,
    hemiSky: '#6fa897',
    hemiGround: '#242e22',
    hemiIntensity: 0.96,
    hearthColor: '#a3e635',
    hearthIntensity: 0.9,
    particleColor: '#bef264',
    particleKind: 'spore',
    groundKind: 'swamp',
    groundBase: '#2b4735',
    groundAccent: '#1d3326',
    obstacleTheme: 'forest',
  },
  volcano: {
    skyColor: '#733527',
    skyZenith: '#26110e',
    fogColor: '#542318',
    fogDensity: 0.00054,
    sunColor: '#ffbd85',
    sunIntensity: 2.45,
    rimColor: '#ff7b47',
    rimIntensity: 0.64,
    hemiSky: '#cf6f4a',
    hemiGround: '#240e09',
    hemiIntensity: 0.76,
    hearthColor: '#fb923c',
    hearthIntensity: 1.48,
    particleColor: '#fdba74',
    particleKind: 'ember',
    groundKind: 'volcanic',
    groundBase: '#36221f',
    groundAccent: '#692616',
    obstacleTheme: 'volcano',
  },
  glacier: {
    skyColor: '#a6d4f2',
    skyZenith: '#386ea8',
    fogColor: '#96c4e6',
    fogDensity: 0.00036,
    sunColor: '#f5fbff',
    sunIntensity: 2.38,
    rimColor: '#99e6ff',
    rimIntensity: 0.68,
    hemiSky: '#d4f2ff',
    hemiGround: '#54718a',
    hemiIntensity: 1.18,
    hearthColor: '#7dd3fc',
    hearthIntensity: 0.95,
    particleColor: '#ffffff',
    particleKind: 'snow',
    groundKind: 'snow',
    groundBase: '#a8cbe0',
    groundAccent: '#7ea6c4',
    obstacleTheme: 'glacier',
  },
  deep_ocean: {
    skyColor: '#2c8299',
    skyZenith: '#0f3b54',
    fogColor: '#20687d',
    fogDensity: 0.00046,
    sunColor: '#c7f5ff',
    sunIntensity: 2.15,
    rimColor: '#2dd4bf',
    rimIntensity: 0.66,
    hemiSky: '#7ad8e8',
    hemiGround: '#163f52',
    hemiIntensity: 1.12,
    hearthColor: '#2dd4bf',
    hearthIntensity: 1.12,
    particleColor: '#a5f3fc',
    particleKind: 'spore',
    groundKind: 'ocean',
    groundBase: '#19576b',
    groundAccent: '#123e52',
    obstacleTheme: 'ocean',
  },
  thunder_plains: {
    skyColor: '#48568f',
    skyZenith: '#1b2247',
    fogColor: '#374270',
    fogDensity: 0.00048,
    sunColor: '#dfe3ff',
    sunIntensity: 2.08,
    rimColor: '#60a5fa',
    rimIntensity: 0.62,
    hemiSky: '#8a9ee8',
    hemiGround: '#292e4a',
    hemiIntensity: 1.02,
    hearthColor: '#93c5fd',
    hearthIntensity: 1.05,
    particleColor: '#c7d2fe',
    particleKind: 'ember',
    groundKind: 'arcane',
    groundBase: '#353e63',
    groundAccent: '#252c4a',
    obstacleTheme: 'ruins',
  },
  sword_grave: {
    skyColor: '#754352',
    skyZenith: '#2b1824',
    fogColor: '#59323e',
    fogDensity: 0.0005,
    sunColor: '#ffd4c7',
    sunIntensity: 2.12,
    rimColor: '#fb7185',
    rimIntensity: 0.58,
    hemiSky: '#ba8291',
    hemiGround: '#362329',
    hemiIntensity: 1.02,
    hearthColor: '#fda4af',
    hearthIntensity: 0.92,
    particleColor: '#fecdd3',
    particleKind: 'ember',
    groundKind: 'cobble',
    groundBase: '#4f3b40',
    groundAccent: '#36272b',
    obstacleTheme: 'ruins',
  },
  ghost_nether: {
    skyColor: '#3d2c66',
    skyZenith: '#150f29',
    fogColor: '#2d204d',
    fogDensity: 0.00054,
    sunColor: '#d2bfff',
    sunIntensity: 1.9,
    rimColor: '#a855f7',
    rimIntensity: 0.64,
    hemiSky: '#8470ba',
    hemiGround: '#201833',
    hemiIntensity: 1.02,
    hearthColor: '#c084fc',
    hearthIntensity: 1.18,
    particleColor: '#d8b4fe',
    particleKind: 'spore',
    groundKind: 'nether',
    groundBase: '#2b2245',
    groundAccent: '#1d1630',
    obstacleTheme: 'nether',
  },
  demon_realm: {
    skyColor: '#632029',
    skyZenith: '#21090e',
    fogColor: '#47161c',
    fogDensity: 0.00054,
    sunColor: '#ffa191',
    sunIntensity: 2.15,
    rimColor: '#ef4444',
    rimIntensity: 0.66,
    hemiSky: '#cf5c5c',
    hemiGround: '#260d10',
    hemiIntensity: 0.96,
    hearthColor: '#f87171',
    hearthIntensity: 1.38,
    particleColor: '#fca5a5',
    particleKind: 'ember',
    groundKind: 'volcanic',
    groundBase: '#3d1c21',
    groundAccent: '#611e22',
    obstacleTheme: 'nether',
  },
  heaven_realm: {
    skyColor: '#e3d09e',
    skyZenith: '#5e6b8f',
    fogColor: '#cbb98b',
    fogDensity: 0.00036,
    sunColor: '#fff6d4',
    sunIntensity: 2.42,
    rimColor: '#fde68a',
    rimIntensity: 0.62,
    hemiSky: '#f7e9b5',
    hemiGround: '#75694b',
    hemiIntensity: 1.15,
    hearthColor: '#fef08a',
    hearthIntensity: 1.05,
    particleColor: '#fef9c3',
    particleKind: 'dust',
    groundKind: 'cobble',
    groundBase: '#968b6b',
    groundAccent: '#b0a480',
    obstacleTheme: 'heaven',
  },
  sky_islands: {
    skyColor: '#7bc4ed',
    skyZenith: '#235996',
    fogColor: '#69b0db',
    fogDensity: 0.00038,
    sunColor: '#fff6e0',
    sunIntensity: 2.32,
    rimColor: '#7dd3fc',
    rimIntensity: 0.64,
    hemiSky: '#b0dcff',
    hemiGround: '#43648a',
    hemiIntensity: 1.15,
    hearthColor: '#bae6fd',
    hearthIntensity: 1.0,
    particleColor: '#e0f2fe',
    particleKind: 'dust',
    groundKind: 'arcane',
    groundBase: '#457599',
    groundAccent: '#5d92b5',
    obstacleTheme: 'heaven',
  },
  chaos_abyss: {
    skyColor: '#4c2569',
    skyZenith: '#1a0c26',
    fogColor: '#3a1a52',
    fogDensity: 0.00054,
    sunColor: '#f5b8ff',
    sunIntensity: 2.04,
    rimColor: '#e879f9',
    rimIntensity: 0.66,
    hemiSky: '#ab68cc',
    hemiGround: '#21102b',
    hemiIntensity: 1.02,
    hearthColor: '#f0abfc',
    hearthIntensity: 1.25,
    particleColor: '#f5d0fe',
    particleKind: 'ember',
    groundKind: 'nether',
    groundBase: '#331b42',
    groundAccent: '#47225c',
    obstacleTheme: 'nether',
  },
  rift: {
    skyColor: '#3d3070',
    skyZenith: '#161130',
    fogColor: '#2d2354',
    fogDensity: 0.00052,
    sunColor: '#d9c4ff',
    sunIntensity: 2.05,
    rimColor: '#38bdf8',
    rimIntensity: 0.62,
    hemiSky: '#8c72c9',
    hemiGround: '#1e1938',
    hemiIntensity: 1.02,
    hearthColor: '#7dd3fc',
    hearthIntensity: 1.18,
    particleColor: '#ddd6fe',
    particleKind: 'spore',
    groundKind: 'arcane',
    groundBase: '#2d2852',
    groundAccent: '#1f1b3d',
    obstacleTheme: 'nether',
  },
  dungeon: {
    skyColor: '#2e364a',
    skyZenith: '#141824',
    fogColor: '#232838',
    fogDensity: 0.00058,
    sunColor: '#ffe3bd',
    sunIntensity: 2.0,
    rimColor: '#93c5fd',
    rimIntensity: 0.54,
    hemiSky: '#7d8eb3',
    hemiGround: '#242733',
    hemiIntensity: 0.98,
    hearthColor: '#fbbf24',
    hearthIntensity: 1.38,
    particleColor: '#fde68a',
    particleKind: 'dust',
    groundKind: 'cobble',
    groundBase: '#3a3f4d',
    groundAccent: '#282b36',
    obstacleTheme: 'ruins',
  },
  pvp_arena: {
    skyColor: '#7a4540',
    skyZenith: '#2b1817',
    fogColor: '#5c332f',
    fogDensity: 0.00044,
    sunColor: '#ffe0ba',
    sunIntensity: 2.25,
    rimColor: '#fda4af',
    rimIntensity: 0.58,
    hemiSky: '#cf9180',
    hemiGround: '#402a25',
    hemiIntensity: 1.02,
    hearthColor: '#fb923c',
    hearthIntensity: 1.25,
    particleColor: '#fed7aa',
    particleKind: 'ember',
    groundKind: 'cobble',
    groundBase: '#634a42',
    groundAccent: '#47342e',
    obstacleTheme: 'ruins',
  },
};

export function getZoneTheme3D(zone: ZoneId, dungeonBgColor?: string): ZoneTheme3D {
  const base = ZONE_THEMES[zone] ?? ZONE_THEMES.open_world!;
  if (zone === 'dungeon' && dungeonBgColor) {
    return {
      ...base,
      skyColor: dungeonBgColor,
      fogColor: dungeonBgColor,
      groundBase: dungeonBgColor,
    };
  }
  return base;
}

const pbrGroundCache = new Map<string, PbrTextureSet>();
const pbrArchCache = new Map<ArchTextureKind, PbrTextureSet>();
const skyTexCache = new Map<string, THREE.CanvasTexture>();
let cachedWaterBumpTex: THREE.CanvasTexture | null = null;
let cachedSoftGlowTex: THREE.CanvasTexture | null = null;
let cachedRuneCircleTex: THREE.CanvasTexture | null = null;
let cachedSelectionRingTex: THREE.CanvasTexture | null = null;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [80, 90, 75];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbaStr(rgb: [number, number, number], a: number, shift = 0): string {
  const r = Math.max(0, Math.min(255, Math.round(rgb[0] + shift)));
  const g = Math.max(0, Math.min(255, Math.round(rgb[1] + shift)));
  const b = Math.max(0, Math.min(255, Math.round(rgb[2] + shift)));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function wrapCanvasTex(canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeTriCanvas(size = 512): {
  colC: HTMLCanvasElement;
  colCtx: CanvasRenderingContext2D;
  bmpC: HTMLCanvasElement;
  bmpCtx: CanvasRenderingContext2D;
  rghC: HTMLCanvasElement;
  rghCtx: CanvasRenderingContext2D;
} {
  const colC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  colC.width = colC.height = size;
  bmpC.width = bmpC.height = size;
  rghC.width = rghC.height = size;
  const colCtx = colC.getContext('2d')!;
  const bmpCtx = bmpC.getContext('2d')!;
  const rghCtx = rghC.getContext('2d')!;
  bmpCtx.fillStyle = '#808080';
  bmpCtx.fillRect(0, 0, size, size);
  rghCtx.fillStyle = '#dadada';
  rghCtx.fillRect(0, 0, size, size);
  return { colC, colCtx, bmpC, bmpCtx, rghC, rghCtx };
}

export function createPaintedGroundTextureSet(
  kind: GroundKind,
  baseHex: string,
  accentHex: string
): PbrTextureSet {
  const key = `${kind}:${baseHex}:${accentHex}`;
  const existing = pbrGroundCache.get(key);
  if (existing) return existing;

  const size = 512;
  const { colC, colCtx, bmpC, bmpCtx, rghC, rghCtx } = makeTriCanvas(size);
  const baseRgb = hexToRgb(baseHex);
  const accRgb = hexToRgb(accentHex);

  colCtx.fillStyle = baseHex;
  colCtx.fillRect(0, 0, size, size);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Multi-scale organic soil / stone noise + micro-roughness variation
  for (let i = 0; i < 210; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 16 + rand() * 56;
    const ry = 12 + rand() * 42;
    const angle = rand() * Math.PI;
    const shift = (rand() - 0.5) * 28;
    const useAccent = rand() > 0.44;
    colCtx.fillStyle = useAccent
      ? rgbaStr(accRgb, 0.26 + rand() * 0.24, shift)
      : rgbaStr(baseRgb, 0.25, shift);
    colCtx.beginPath();
    colCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    colCtx.fill();

    const bVal = Math.round(105 + rand() * 52);
    bmpCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.38)`;
    bmpCtx.beginPath();
    bmpCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    bmpCtx.fill();

    const rVal = Math.round(180 + rand() * 62);
    rghCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.28)`;
    rghCtx.beginPath();
    rghCtx.ellipse(x, y, rx * 0.85, ry * 0.85, angle, 0, Math.PI * 2);
    rghCtx.fill();
  }

  // Fine mineral grain speckles for crisp surface micro-relief under PMREM
  for (let i = 0; i < 650; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const rad = 0.8 + rand() * 1.9;
    const light = rand() > 0.5;
    colCtx.fillStyle = rgbaStr(light ? baseRgb : accRgb, 0.2, light ? 26 : -26);
    colCtx.fillRect(sx, sy, rad, rad);
    const bv = light ? 175 : 85;
    bmpCtx.fillStyle = `rgba(${bv},${bv},${bv},0.32)`;
    bmpCtx.fillRect(sx, sy, rad, rad);
  }

  if (kind === 'cobble') {
    // Deep recessed mortar base with matte roughness
    colCtx.fillStyle = rgbaStr(accRgb, 0.92, -30);
    colCtx.fillRect(0, 0, size, size);
    bmpCtx.fillStyle = '#1e1e1e';
    bmpCtx.fillRect(0, 0, size, size);
    rghCtx.fillStyle = '#f5f5f5';
    rghCtx.fillRect(0, 0, size, size);

    const rows = 8;
    const cellH = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 6;
      const cellW = size / cols;
      const offset = (r % 2) * (cellW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const jx = (rand() - 0.5) * 3;
        const jy = (rand() - 0.5) * 2.5;
        const bx = c * cellW + offset + 4 + jx;
        const by = r * cellH + 4 + jy;
        const bw = cellW - 8;
        const bh = cellH - 8;
        const shade = (rand() - 0.5) * 34;

        colCtx.fillStyle = rgbaStr(baseRgb, 0.96, shade);
        colCtx.strokeStyle = rgbaStr(accRgb, 0.82, -38);
        colCtx.lineWidth = 2.2;
        colCtx.beginPath();
        colCtx.roundRect(bx, by, bw, bh, 8);
        colCtx.fill();
        colCtx.stroke();

        // Top sunlit stone chamfer bevel + bottom ambient shadow lip
        colCtx.strokeStyle = rgbaStr(baseRgb, 0.52, 40);
        colCtx.lineWidth = 1.6;
        colCtx.beginPath();
        colCtx.roundRect(bx + 2, by + 2, bw - 4, bh - 6, 6);
        colCtx.stroke();

        // Subtle weathering crack / mineral fleck inside stone
        if (rand() > 0.52) {
          colCtx.strokeStyle = rgbaStr(accRgb, 0.35, -35);
          colCtx.lineWidth = 1;
          colCtx.beginPath();
          colCtx.moveTo(bx + bw * 0.25, by + bh * 0.45);
          colCtx.lineTo(bx + bw * 0.58, by + bh * 0.55);
          colCtx.stroke();
        }

        const stoneBump = Math.round(178 + rand() * 56);
        bmpCtx.fillStyle = `rgb(${stoneBump},${stoneBump},${stoneBump})`;
        bmpCtx.beginPath();
        bmpCtx.roundRect(bx, by, bw, bh, 8);
        bmpCtx.fill();
        bmpCtx.strokeStyle = 'rgb(245,245,245)';
        bmpCtx.lineWidth = 1.5;
        bmpCtx.beginPath();
        bmpCtx.roundRect(bx + 3, by + 3, bw - 6, bh - 6, 5);
        bmpCtx.stroke();

        // Worn smoother stone crown reflects subtle PMREM highlights while crevices stay matte
        const stoneRgh = Math.round(122 + rand() * 54);
        rghCtx.fillStyle = `rgb(${stoneRgh},${stoneRgh},${stoneRgh})`;
        rghCtx.beginPath();
        rghCtx.roundRect(bx + 1, by + 1, bw - 2, bh - 2, 7);
        rghCtx.fill();
      }
    }
    // Delicate moss wisps along mortar joints
    for (let m = 0; m < 45; m++) {
      const mx = rand() * size;
      const my = Math.floor(rand() * rows) * cellH + (rand() - 0.5) * 4;
      colCtx.fillStyle = 'rgba(74, 122, 68, 0.34)';
      colCtx.beginPath();
      colCtx.ellipse(mx, my, 4 + rand() * 8, 2 + rand() * 3, 0, 0, Math.PI * 2);
      colCtx.fill();
    }
  } else if (kind === 'grass' || kind === 'swamp') {
    rghCtx.fillStyle = kind === 'swamp' ? '#b8b8b8' : '#e4e4e4';
    rghCtx.fillRect(0, 0, size, size);

    // Rich moss & clover undertones
    for (let i = 0; i < 90; i++) {
      const mx = rand() * size;
      const my = rand() * size;
      const mr = 8 + rand() * 20;
      colCtx.fillStyle = kind === 'swamp'
        ? rgbaStr(accRgb, 0.32, -10)
        : rgbaStr(baseRgb, 0.28, 18);
      colCtx.beginPath();
      colCtx.arc(mx, my, mr, 0, Math.PI * 2);
      colCtx.fill();
      if (kind === 'swamp' && rand() > 0.65) {
        // Damp mud pools catch skylight sheen
        rghCtx.fillStyle = 'rgba(75, 75, 75, 0.55)';
        rghCtx.beginPath();
        rghCtx.ellipse(mx, my, mr * 0.9, mr * 0.6, rand() * Math.PI, 0, Math.PI * 2);
        rghCtx.fill();
      }
    }

    // Layered directional grass blades (dark base -> sunlit tip)
    for (let i = 0; i < 520; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const len = 7 + rand() * 12;
      const lean = -3.5 + rand() * 7;
      colCtx.strokeStyle =
        rand() > 0.36 ? rgbaStr(baseRgb, 0.62, 32) : rgbaStr(accRgb, 0.58, -16);
      colCtx.lineWidth = 1.65;
      colCtx.beginPath();
      colCtx.moveTo(gx, gy);
      colCtx.quadraticCurveTo(gx + lean * 0.4, gy - len * 0.55, gx + lean, gy - len);
      colCtx.stroke();

      bmpCtx.strokeStyle = 'rgba(218,218,218,0.46)';
      bmpCtx.lineWidth = 1.6;
      bmpCtx.beginPath();
      bmpCtx.moveTo(gx, gy);
      bmpCtx.lineTo(gx + lean * 0.7, gy - len);
      bmpCtx.stroke();
    }
    if (kind === 'grass') {
      // Painterly meadow wildflowers (gold, white, sakura pink, periwinkle)
      const blooms = [
        'rgba(253, 224, 71, 0.72)',
        'rgba(255, 255, 255, 0.72)',
        'rgba(249, 168, 212, 0.65)',
        'rgba(165, 180, 252, 0.62)',
      ];
      for (let i = 0; i < 36; i++) {
        colCtx.fillStyle = blooms[i % blooms.length];
        colCtx.beginPath();
        colCtx.arc(rand() * size, rand() * size, 1.6 + rand() * 1.1, 0, Math.PI * 2);
        colCtx.fill();
      }
    }
  } else if (kind === 'sand') {
    rghCtx.fillStyle = '#cfcfcf';
    rghCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 28; i++) {
      const y = (i / 28) * size + rand() * 10;
      // Crest highlight + leeward shadow
      colCtx.strokeStyle = rgbaStr(baseRgb, 0.42, 24);
      colCtx.lineWidth = 3.5;
      colCtx.beginPath();
      colCtx.moveTo(0, y - 2);
      colCtx.bezierCurveTo(size * 0.33, y - 16, size * 0.66, y + 12, size, y - 2);
      colCtx.stroke();

      colCtx.strokeStyle = rgbaStr(accRgb, 0.38, -18);
      colCtx.lineWidth = 5;
      colCtx.beginPath();
      colCtx.moveTo(0, y + 2);
      colCtx.bezierCurveTo(size * 0.33, y - 12, size * 0.66, y + 16, size, y + 2);
      colCtx.stroke();

      bmpCtx.strokeStyle = 'rgba(215,215,215,0.5)';
      bmpCtx.lineWidth = 6;
      bmpCtx.beginPath();
      bmpCtx.moveTo(0, y);
      bmpCtx.bezierCurveTo(size * 0.33, y - 14, size * 0.66, y + 14, size, y);
      bmpCtx.stroke();
    }
    // Fine silica sparkle flecks in roughness map
    for (let i = 0; i < 180; i++) {
      rghCtx.fillStyle = 'rgba(90,90,90,0.45)';
      rghCtx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
    }
  } else if (kind === 'volcanic' || kind === 'nether') {
    rghCtx.fillStyle = '#b4b4b4';
    rghCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 38; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      colCtx.strokeStyle =
        kind === 'volcanic' ? 'rgba(251, 146, 60, 0.5)' : 'rgba(192, 132, 252, 0.44)';
      colCtx.lineWidth = 2.6;
      colCtx.beginPath();
      colCtx.moveTo(cx, cy);
      bmpCtx.strokeStyle = 'rgba(22,22,22,0.9)';
      bmpCtx.lineWidth = 3.5;
      bmpCtx.beginPath();
      bmpCtx.moveTo(cx, cy);
      rghCtx.strokeStyle = 'rgba(70,70,70,0.6)';
      rghCtx.lineWidth = 4;
      rghCtx.beginPath();
      rghCtx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rand() - 0.5) * 68;
        cy += (rand() - 0.5) * 68;
        colCtx.lineTo(cx, cy);
        bmpCtx.lineTo(cx, cy);
        rghCtx.lineTo(cx, cy);
      }
      colCtx.stroke();
      bmpCtx.stroke();
      rghCtx.stroke();
    }
  } else if (kind === 'snow') {
    rghCtx.fillStyle = '#888888';
    rghCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 72; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 22 + rand() * 46;
      const ry = 10 + rand() * 20;
      const ang = rand() * Math.PI;
      colCtx.fillStyle = 'rgba(240, 249, 255, 0.36)';
      colCtx.beginPath();
      colCtx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2);
      colCtx.fill();

      bmpCtx.fillStyle = 'rgba(185, 185, 185, 0.36)';
      bmpCtx.beginPath();
      bmpCtx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2);
      bmpCtx.fill();
    }
    // Crisp crystalline frost glints under PMREM
    for (let i = 0; i < 240; i++) {
      rghCtx.fillStyle = 'rgba(42, 42, 42, 0.6)';
      rghCtx.fillRect(rand() * size, rand() * size, 2, 2);
    }
  } else if (kind === 'ocean' || kind === 'arcane') {
    rghCtx.fillStyle = '#6c6c6c';
    rghCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 48; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 14 + rand() * 30;
      colCtx.strokeStyle =
        kind === 'ocean' ? 'rgba(94, 234, 212, 0.32)' : 'rgba(192, 132, 252, 0.32)';
      colCtx.lineWidth = 2.2;
      colCtx.beginPath();
      colCtx.arc(x, y, rad, 0, Math.PI * 1.45);
      colCtx.stroke();

      bmpCtx.strokeStyle = 'rgba(215, 215, 215, 0.45)';
      bmpCtx.lineWidth = 2.4;
      bmpCtx.beginPath();
      bmpCtx.arc(x, y, rad, 0, Math.PI * 1.45);
      bmpCtx.stroke();
    }
  }

  const set: PbrTextureSet = {
    map: wrapCanvasTex(colC, true),
    bumpMap: wrapCanvasTex(bmpC, false),
    roughnessMap: wrapCanvasTex(rghC, false),
  };
  pbrGroundCache.set(key, set);
  return set;
}

export function getArchTextureSet(kind: ArchTextureKind): PbrTextureSet {
  const existing = pbrArchCache.get(kind);
  if (existing) return existing;

  const size = 256;
  const { colC, colCtx, bmpC, bmpCtx, rghC, rghCtx } = makeTriCanvas(size);
  let seed = kind.length * 913 + 77;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (kind === 'stoneWall') {
    colCtx.fillStyle = '#47443e';
    colCtx.fillRect(0, 0, size, size);
    bmpCtx.fillStyle = '#222222';
    bmpCtx.fillRect(0, 0, size, size);
    rghCtx.fillStyle = '#efefef';
    rghCtx.fillRect(0, 0, size, size);
    const rows = 6;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const cw = size / cols;
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + off + 3;
        const by = r * ch + 3;
        const bw = cw - 6;
        const bh = ch - 6;
        const v = Math.round(122 + (rand() - 0.5) * 36);
        colCtx.fillStyle = `rgb(${v + 10},${v + 5},${v - 5})`;
        colCtx.fillRect(bx, by, bw, bh);

        // Chiseled top highlight & base shadow
        colCtx.strokeStyle = `rgba(255,248,232,0.22)`;
        colCtx.lineWidth = 1.5;
        colCtx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);

        const bv = Math.round(176 + rand() * 54);
        bmpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bmpCtx.fillRect(bx, by, bw, bh);

        const rv = Math.round(152 + rand() * 44);
        rghCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rghCtx.fillRect(bx, by, bw, bh);
      }
    }
  } else if (kind === 'timberWall') {
    colCtx.fillStyle = '#e5dac4';
    colCtx.fillRect(0, 0, size, size);
    rghCtx.fillStyle = '#dedede';
    rghCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 72; i++) {
      colCtx.fillStyle = `rgba(182,166,142,${0.12 + rand() * 0.14})`;
      colCtx.beginPath();
      colCtx.arc(rand() * size, rand() * size, 9 + rand() * 18, 0, Math.PI * 2);
      colCtx.fill();
      const b = Math.round(128 + (rand() - 0.5) * 34);
      bmpCtx.fillStyle = `rgba(${b},${b},${b},0.35)`;
      bmpCtx.beginPath();
      bmpCtx.arc(rand() * size, rand() * size, 8 + rand() * 14, 0, Math.PI * 2);
      bmpCtx.fill();
    }
    // Dark oak timber frame beams with woodgrain streaks
    colCtx.fillStyle = '#4e331e';
    colCtx.fillRect(0, 0, size, 18);
    colCtx.fillRect(0, size - 18, size, 18);
    colCtx.fillRect(0, 0, 18, size);
    colCtx.fillRect(size - 18, 0, 18, size);
    colCtx.fillRect(size / 2 - 7, 0, 14, size);
    bmpCtx.fillStyle = '#e8e8e8';
    bmpCtx.fillRect(0, 0, size, 18);
    bmpCtx.fillRect(0, size - 18, size, 18);
    bmpCtx.fillRect(0, 0, 18, size);
    bmpCtx.fillRect(size - 18, 0, 18, size);
    bmpCtx.fillRect(size / 2 - 7, 0, 14, size);
    rghCtx.fillStyle = '#b4b4b4';
    rghCtx.fillRect(0, 0, size, 18);
    rghCtx.fillRect(0, size - 18, size, 18);
  } else if (kind === 'roofTiles') {
    colCtx.fillStyle = '#9c4b30';
    colCtx.fillRect(0, 0, size, size);
    rghCtx.fillStyle = '#a4a4a4';
    rghCtx.fillRect(0, 0, size, size);
    const rows = 8;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 8;
      const cw = size / cols;
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + off + 1;
        const by = r * ch + 1;
        const tone = Math.round((rand() - 0.5) * 34);
        colCtx.fillStyle = `rgb(${Math.min(255, 198 + tone)},${Math.min(255, 114 + tone)},${Math.min(255, 82 + tone)})`;
        colCtx.beginPath();
        colCtx.roundRect(bx, by, cw - 2, ch - 2, 4);
        colCtx.fill();
        colCtx.strokeStyle = 'rgba(40,18,10,0.35)';
        colCtx.lineWidth = 1;
        colCtx.stroke();
        bmpCtx.fillStyle = `rgb(${150 + r * 9},${150 + r * 9},${150 + r * 9})`;
        bmpCtx.beginPath();
        bmpCtx.roundRect(bx, by, cw - 2, ch - 2, 4);
        bmpCtx.fill();
        const rv = Math.round(125 + rand() * 48);
        rghCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rghCtx.beginPath();
        rghCtx.roundRect(bx, by, cw - 2, ch - 2, 4);
        rghCtx.fill();
      }
    }
  } else {
    // bark
    colCtx.fillStyle = '#583921';
    colCtx.fillRect(0, 0, size, size);
    rghCtx.fillStyle = '#e2e2e2';
    rghCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 52; i++) {
      const x = rand() * size;
      colCtx.strokeStyle = rand() > 0.45 ? '#3b2413' : '#785032';
      colCtx.lineWidth = 2 + rand() * 3.2;
      colCtx.beginPath();
      colCtx.moveTo(x, 0);
      colCtx.lineTo(x + (rand() - 0.5) * 14, size);
      colCtx.stroke();

      bmpCtx.strokeStyle = rand() > 0.45 ? '#363636' : '#e2e2e2';
      bmpCtx.lineWidth = 3.2;
      bmpCtx.beginPath();
      bmpCtx.moveTo(x, 0);
      bmpCtx.lineTo(x + (rand() - 0.5) * 14, size);
      bmpCtx.stroke();
    }
    // Subtle moss flecks on ancient bark
    for (let m = 0; m < 16; m++) {
      colCtx.fillStyle = 'rgba(72, 118, 62, 0.28)';
      colCtx.beginPath();
      colCtx.ellipse(rand() * size, rand() * size, 4 + rand() * 8, 8 + rand() * 14, 0, 0, Math.PI * 2);
      colCtx.fill();
    }
  }

  const set: PbrTextureSet = {
    map: wrapCanvasTex(colC, true),
    bumpMap: wrapCanvasTex(bmpC, false),
    roughnessMap: wrapCanvasTex(rghC, false),
  };
  pbrArchCache.set(kind, set);
  return set;
}

export function getWaterBumpTexture(): THREE.CanvasTexture {
  if (cachedWaterBumpTex) return cachedWaterBumpTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  let seed = 8821;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 64; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 18 + rand() * 24);
    g.addColorStop(0, 'rgba(220,220,220,0.45)');
    g.addColorStop(0.5, 'rgba(80,80,80,0.3)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = wrapCanvasTex(canvas, false);
  tex.repeat.set(4, 4);
  cachedWaterBumpTex = tex;
  return tex;
}

export function getSoftGlowTexture(): THREE.CanvasTexture {
  if (cachedSoftGlowTex) return cachedSoftGlowTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSoftGlowTex = tex;
  return tex;
}

export function getRuneCircleTexture(): THREE.CanvasTexture {
  if (cachedRuneCircleTex) return cachedRuneCircleTex;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';

  // Outer double circle
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, 104, 0, Math.PI * 2);
  ctx.stroke();

  // Radial runic ticks around outer rim
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 96 : 104;
    const r1 = 117;
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    ctx.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Bagua / Daoist 8-point star geometry (two rotated squares)
  ctx.lineWidth = 2.5;
  for (const offset of [0, Math.PI / 4]) {
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = offset + (i / 4) * Math.PI * 2;
      const px = c + Math.cos(a) * 92;
      const py = c + Math.sin(a) * 92;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Segmented inner arc ring + center seal
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2 + 0.08;
    const a1 = ((i + 1) / 6) * Math.PI * 2 - 0.08;
    ctx.beginPath();
    ctx.arc(c, c, 54, a0, a1);
    ctx.stroke();
  }

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, 24, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * 76, c + Math.sin(a) * 76, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedRuneCircleTex = tex;
  return tex;
}

export function getSoftSelectionRingTexture(): THREE.CanvasTexture {
  if (cachedSelectionRingTex) return cachedSelectionRingTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(c, c, c * 0.56, c, c, c * 0.98);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.22)');
  grad.addColorStop(0.78, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.92, 'rgba(255, 255, 255, 0.3)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();

  // Subtle 4 cardinal ticks
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * (c * 0.78), c + Math.sin(a) * (c * 0.78), 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSelectionRingTex = tex;
  return tex;
}

export function createSkyDomeTexture(
  zenithHex: string,
  horizonHex: string
): THREE.CanvasTexture {
  const key = `${zenithHex}:${horizonHex}`;
  const existing = skyTexCache.get(key);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const zRgb = hexToRgb(zenithHex);
  const hRgb = hexToRgb(horizonHex);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, zenithHex);
  grad.addColorStop(0.28, rgbaStr([zRgb[0] * 0.72 + hRgb[0] * 0.28, zRgb[1] * 0.72 + hRgb[1] * 0.28, zRgb[2] * 0.72 + hRgb[2] * 0.28], 1));
  grad.addColorStop(0.48, rgbaStr([(zRgb[0] + hRgb[0]) * 0.5, (zRgb[1] + hRgb[1]) * 0.5, (zRgb[2] + hRgb[2]) * 0.5], 1));
  grad.addColorStop(0.62, horizonHex);
  grad.addColorStop(0.76, rgbaStr(hRgb, 1, 20));
  grad.addColorStop(1, horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle wispy high-altitude light-novel cloud streaks & horizon haze
  let seed = (zenithHex.charCodeAt(1) || 65) * 197 + (horizonHex.charCodeAt(1) || 70) * 53;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 36; i++) {
    const cx = rand() * size;
    const cy = 44 + rand() * 96;
    const rx = 18 + rand() * 48;
    const ry = 2.8 + rand() * 7;
    ctx.fillStyle = `rgba(255, 250, 238, ${0.045 + rand() * 0.085})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  skyTexCache.set(key, tex);
  return tex;
}

export function makeFlatMat(
  color: string | number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    depthWrite?: boolean;
    flatShading?: boolean;
    envMapIntensity?: number;
    pbrSet?: PbrTextureSet;
    bumpScale?: number;
  }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    map: opts?.pbrSet?.map ?? null,
    bumpMap: opts?.pbrSet?.bumpMap ?? null,
    bumpScale: opts?.bumpScale ?? (opts?.pbrSet ? 1.8 : 0),
    roughnessMap: opts?.pbrSet?.roughnessMap ?? null,
    flatShading: opts?.flatShading ?? false,
    roughness: opts?.roughness ?? 0.72,
    metalness: opts?.metalness ?? 0.1,
    envMapIntensity: opts?.envMapIntensity ?? 1.0,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: opts?.side ?? THREE.FrontSide,
    depthWrite: opts?.depthWrite ?? true,
  });
}

export function disposeMaterialCaches(): void {
  clearCityTextures();
  for (const s of pbrGroundCache.values()) {
    s.map.dispose();
    s.bumpMap.dispose();
    s.roughnessMap.dispose();
  }
  pbrGroundCache.clear();

  for (const s of pbrArchCache.values()) {
    s.map.dispose();
    s.bumpMap.dispose();
    s.roughnessMap.dispose();
  }
  pbrArchCache.clear();

  for (const t of skyTexCache.values()) {
    t.dispose();
  }
  skyTexCache.clear();

  if (cachedWaterBumpTex) {
    cachedWaterBumpTex.dispose();
    cachedWaterBumpTex = null;
  }
  if (cachedSoftGlowTex) {
    cachedSoftGlowTex.dispose();
    cachedSoftGlowTex = null;
  }
  if (cachedRuneCircleTex) {
    cachedRuneCircleTex.dispose();
    cachedRuneCircleTex = null;
  }
  if (cachedSelectionRingTex) {
    cachedSelectionRingTex.dispose();
    cachedSelectionRingTex = null;
  }
}
