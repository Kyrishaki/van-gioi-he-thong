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
    skyColor: '#8db8d9',
    skyZenith: '#386291',
    fogColor: '#8aaec9',
    fogDensity: 0.00042,
    sunColor: '#ffe7c2',
    sunIntensity: 2.55,
    rimColor: '#8bb8e0',
    rimIntensity: 0.52,
    hemiSky: '#a8cbe8',
    hemiGround: '#4a3d2e',
    hemiIntensity: 0.78,
    hearthColor: '#ffb969',
    hearthIntensity: 1.25,
    particleColor: '#fff5d6',
    particleKind: 'dust',
    groundKind: 'cobble',
    groundBase: '#524d44',
    groundAccent: '#665f52',
    obstacleTheme: 'ruins',
  },
  open_world: {
    skyColor: '#98c4b8',
    skyZenith: '#3d6e7a',
    fogColor: '#83ab9f',
    fogDensity: 0.00044,
    sunColor: '#ffe9c4',
    sunIntensity: 2.55,
    rimColor: '#92c4d4',
    rimIntensity: 0.5,
    hemiSky: '#a8d4c8',
    hemiGround: '#3f3524',
    hemiIntensity: 0.8,
    hearthColor: '#ffc880',
    hearthIntensity: 0.85,
    particleColor: '#f6f0c4',
    particleKind: 'dust',
    groundKind: 'grass',
    groundBase: '#426633',
    groundAccent: '#2f4c24',
    obstacleTheme: 'forest',
  },
  forest: {
    skyColor: '#5c8572',
    skyZenith: '#254a45',
    fogColor: '#436656',
    fogDensity: 0.00054,
    sunColor: '#e2f2bd',
    sunIntensity: 2.35,
    rimColor: '#7cb8a5',
    rimIntensity: 0.48,
    hemiSky: '#7ab09b',
    hemiGround: '#242b1a',
    hemiIntensity: 0.78,
    hearthColor: '#d9f99d',
    hearthIntensity: 0.7,
    particleColor: '#bbf7d0',
    particleKind: 'spore',
    groundKind: 'grass',
    groundBase: '#355c2e',
    groundAccent: '#254220',
    obstacleTheme: 'forest',
  },
  urban_ruins: {
    skyColor: '#697585',
    skyZenith: '#323c4a',
    fogColor: '#545f6e',
    fogDensity: 0.00052,
    sunColor: '#f2d7ad',
    sunIntensity: 2.35,
    rimColor: '#86a2bd',
    rimIntensity: 0.48,
    hemiSky: '#8498ad',
    hemiGround: '#2e2b26',
    hemiIntensity: 0.76,
    hearthColor: '#f5d08a',
    hearthIntensity: 0.85,
    particleColor: '#e2e8f0',
    particleKind: 'dust',
    groundKind: 'cobble',
    groundBase: '#494e54',
    groundAccent: '#36393e',
    obstacleTheme: 'ruins',
  },
  desert_waste: {
    skyColor: '#d4a674',
    skyZenith: '#667a99',
    fogColor: '#c49664',
    fogDensity: 0.00048,
    sunColor: '#ffdda1',
    sunIntensity: 2.65,
    rimColor: '#f2c88d',
    rimIntensity: 0.5,
    hemiSky: '#ebcf9f',
    hemiGround: '#5e3d1e',
    hemiIntensity: 0.8,
    hearthColor: '#ffd485',
    hearthIntensity: 0.7,
    particleColor: '#fde68a',
    particleKind: 'dust',
    groundKind: 'sand',
    groundBase: '#a8814d',
    groundAccent: '#8c6638',
    obstacleTheme: 'desert',
  },
  poison_swamp: {
    skyColor: '#48634a',
    skyZenith: '#21362b',
    fogColor: '#374f39',
    fogDensity: 0.00062,
    sunColor: '#cfe89b',
    sunIntensity: 1.85,
    rimColor: '#77a885',
    rimIntensity: 0.5,
    hemiSky: '#7ea882',
    hemiGround: '#2c2e1f',
    hemiIntensity: 0.95,
    hearthColor: '#a3e635',
    hearthIntensity: 0.85,
    particleColor: '#bef264',
    particleKind: 'spore',
    groundKind: 'swamp',
    groundBase: '#334729',
    groundAccent: '#24331d',
    obstacleTheme: 'forest',
  },
  volcano: {
    skyColor: '#663426',
    skyZenith: '#291512',
    fogColor: '#4f241a',
    fogDensity: 0.00058,
    sunColor: '#ffba82',
    sunIntensity: 2.4,
    rimColor: '#ff7b47',
    rimIntensity: 0.62,
    hemiSky: '#c76c48',
    hemiGround: '#210d08',
    hemiIntensity: 0.72,
    hearthColor: '#fb923c',
    hearthIntensity: 1.45,
    particleColor: '#fb923c',
    particleKind: 'ember',
    groundKind: 'volcanic',
    groundBase: '#332320',
    groundAccent: '#592318',
    obstacleTheme: 'volcano',
  },
  glacier: {
    skyColor: '#8eb9d6',
    skyZenith: '#375c82',
    fogColor: '#7ca7c4',
    fogDensity: 0.00044,
    sunColor: '#f0f8ff',
    sunIntensity: 2.25,
    rimColor: '#b3e3ff',
    rimIntensity: 0.65,
    hemiSky: '#c7ecff',
    hemiGround: '#4a6070',
    hemiIntensity: 1.15,
    hearthColor: '#7dd3fc',
    hearthIntensity: 0.9,
    particleColor: '#ffffff',
    particleKind: 'snow',
    groundKind: 'snow',
    groundBase: '#91b2c7',
    groundAccent: '#7395ad',
    obstacleTheme: 'glacier',
  },
  deep_ocean: {
    skyColor: '#36758f',
    skyZenith: '#133a4f',
    fogColor: '#275c73',
    fogDensity: 0.0005,
    sunColor: '#bff0ff',
    sunIntensity: 2.05,
    rimColor: '#56c8e8',
    rimIntensity: 0.62,
    hemiSky: '#75cae0',
    hemiGround: '#1a3847',
    hemiIntensity: 1.08,
    hearthColor: '#38bdf8',
    hearthIntensity: 1.05,
    particleColor: '#bae6fd',
    particleKind: 'spore',
    groundKind: 'ocean',
    groundBase: '#1d4f63',
    groundAccent: '#163c4d',
    obstacleTheme: 'ocean',
  },
  thunder_plains: {
    skyColor: '#484f7d',
    skyZenith: '#1e2240',
    fogColor: '#363b61',
    fogDensity: 0.0005,
    sunColor: '#d9d6ff',
    sunIntensity: 2.0,
    rimColor: '#818cf8',
    rimIntensity: 0.6,
    hemiSky: '#8a94e0',
    hemiGround: '#2f2d42',
    hemiIntensity: 1.0,
    hearthColor: '#a5b4fc',
    hearthIntensity: 1.0,
    particleColor: '#c7d2fe',
    particleKind: 'ember',
    groundKind: 'arcane',
    groundBase: '#383d59',
    groundAccent: '#2b2f47',
    obstacleTheme: 'ruins',
  },
  sword_grave: {
    skyColor: '#5e3848',
    skyZenith: '#291720',
    fogColor: '#472935',
    fogDensity: 0.00052,
    sunColor: '#ffd4c7',
    sunIntensity: 2.05,
    rimColor: '#fb7185',
    rimIntensity: 0.55,
    hemiSky: '#b07a89',
    hemiGround: '#332127',
    hemiIntensity: 1.0,
    hearthColor: '#fda4af',
    hearthIntensity: 0.9,
    particleColor: '#fecdd3',
    particleKind: 'ember',
    groundKind: 'cobble',
    groundBase: '#45353c',
    groundAccent: '#2e2227',
    obstacleTheme: 'ruins',
  },
  ghost_nether: {
    skyColor: '#3a2b59',
    skyZenith: '#171126',
    fogColor: '#2c2045',
    fogDensity: 0.00058,
    sunColor: '#cbb5ff',
    sunIntensity: 1.85,
    rimColor: '#a855f7',
    rimIntensity: 0.62,
    hemiSky: '#7d68ad',
    hemiGround: '#20182b',
    hemiIntensity: 1.0,
    hearthColor: '#c084fc',
    hearthIntensity: 1.15,
    particleColor: '#d8b4fe',
    particleKind: 'spore',
    groundKind: 'nether',
    groundBase: '#2d2440',
    groundAccent: '#1f182e',
    obstacleTheme: 'nether',
  },
  demon_realm: {
    skyColor: '#591e23',
    skyZenith: '#210b0e',
    fogColor: '#421519',
    fogDensity: 0.00056,
    sunColor: '#ff9c8a',
    sunIntensity: 2.1,
    rimColor: '#ef4444',
    rimIntensity: 0.65,
    hemiSky: '#c75858',
    hemiGround: '#240c0f',
    hemiIntensity: 0.95,
    hearthColor: '#f87171',
    hearthIntensity: 1.35,
    particleColor: '#fca5a5',
    particleKind: 'ember',
    groundKind: 'volcanic',
    groundBase: '#3b1c1f',
    groundAccent: '#5c1e20',
    obstacleTheme: 'nether',
  },
  heaven_realm: {
    skyColor: '#d4c392',
    skyZenith: '#635c3f',
    fogColor: '#bfb084',
    fogDensity: 0.00038,
    sunColor: '#fff5cf',
    sunIntensity: 2.35,
    rimColor: '#fde68a',
    rimIntensity: 0.6,
    hemiSky: '#f5e6ad',
    hemiGround: '#6e6447',
    hemiIntensity: 1.12,
    hearthColor: '#fef08a',
    hearthIntensity: 1.0,
    particleColor: '#fef9c3',
    particleKind: 'dust',
    groundKind: 'cobble',
    groundBase: '#877f62',
    groundAccent: '#9e9574',
    obstacleTheme: 'heaven',
  },
  sky_islands: {
    skyColor: '#7eb2e8',
    skyZenith: '#27528a',
    fogColor: '#6b9cd1',
    fogDensity: 0.0004,
    sunColor: '#fff4de',
    sunIntensity: 2.25,
    rimColor: '#bae6fd',
    rimIntensity: 0.62,
    hemiSky: '#a8d3ff',
    hemiGround: '#435e82',
    hemiIntensity: 1.12,
    hearthColor: '#e0f2fe',
    hearthIntensity: 0.95,
    particleColor: '#e0f2fe',
    particleKind: 'dust',
    groundKind: 'arcane',
    groundBase: '#49688f',
    groundAccent: '#5f83ad',
    obstacleTheme: 'heaven',
  },
  chaos_abyss: {
    skyColor: '#482361',
    skyZenith: '#1a0c24',
    fogColor: '#37194a',
    fogDensity: 0.00055,
    sunColor: '#f5b8ff',
    sunIntensity: 2.0,
    rimColor: '#e879f9',
    rimIntensity: 0.65,
    hemiSky: '#a864c9',
    hemiGround: '#21102b',
    hemiIntensity: 1.0,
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
    skyColor: '#3f2963',
    skyZenith: '#170f29',
    fogColor: '#2e1d4a',
    fogDensity: 0.00054,
    sunColor: '#d9bdff',
    sunIntensity: 2.0,
    rimColor: '#a78bfa',
    rimIntensity: 0.6,
    hemiSky: '#8c69bd',
    hemiGround: '#201833',
    hemiIntensity: 1.0,
    hearthColor: '#c4b5fd',
    hearthIntensity: 1.15,
    particleColor: '#ddd6fe',
    particleKind: 'spore',
    groundKind: 'arcane',
    groundBase: '#31264a',
    groundAccent: '#231a38',
    obstacleTheme: 'nether',
  },
  dungeon: {
    skyColor: '#2d3142',
    skyZenith: '#151721',
    fogColor: '#222533',
    fogDensity: 0.0006,
    sunColor: '#ffe3bd',
    sunIntensity: 1.95,
    rimColor: '#8ea2cc',
    rimIntensity: 0.52,
    hemiSky: '#7a88a8',
    hemiGround: '#252630',
    hemiIntensity: 0.96,
    hearthColor: '#fbbf24',
    hearthIntensity: 1.35,
    particleColor: '#fde68a',
    particleKind: 'dust',
    groundKind: 'cobble',
    groundBase: '#383b45',
    groundAccent: '#282a33',
    obstacleTheme: 'ruins',
  },
  pvp_arena: {
    skyColor: '#6e403d',
    skyZenith: '#2b1817',
    fogColor: '#54302d',
    fogDensity: 0.00046,
    sunColor: '#ffe0ba',
    sunIntensity: 2.2,
    rimColor: '#fda4af',
    rimIntensity: 0.56,
    hemiSky: '#c78c7d',
    hemiGround: '#402a25',
    hemiIntensity: 1.0,
    hearthColor: '#fb923c',
    hearthIntensity: 1.2,
    particleColor: '#fed7aa',
    particleKind: 'ember',
    groundKind: 'cobble',
    groundBase: '#5c453e',
    groundAccent: '#42312c',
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

  // Multi-scale organic soil / stone noise
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 18 + rand() * 58;
    const ry = 14 + rand() * 44;
    const angle = rand() * Math.PI;
    const shift = (rand() - 0.5) * 26;
    const useAccent = rand() > 0.45;
    colCtx.fillStyle = useAccent
      ? rgbaStr(accRgb, 0.28 + rand() * 0.24, shift)
      : rgbaStr(baseRgb, 0.25, shift);
    colCtx.beginPath();
    colCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    colCtx.fill();

    const bVal = Math.round(110 + rand() * 45);
    bmpCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.35)`;
    bmpCtx.beginPath();
    bmpCtx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    bmpCtx.fill();
  }

  if (kind === 'cobble') {
    // Deep recessed mortar base
    colCtx.fillStyle = rgbaStr(accRgb, 0.9, -28);
    colCtx.fillRect(0, 0, size, size);
    bmpCtx.fillStyle = '#242424';
    bmpCtx.fillRect(0, 0, size, size);
    rghCtx.fillStyle = '#f2f2f2';
    rghCtx.fillRect(0, 0, size, size);

    const rows = 8;
    const cellH = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 6;
      const cellW = size / cols;
      const offset = (r % 2) * (cellW * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cellW + offset + 4;
        const by = r * cellH + 4;
        const bw = cellW - 8;
        const bh = cellH - 8;
        const shade = (rand() - 0.5) * 28;
        colCtx.fillStyle = rgbaStr(baseRgb, 0.95, shade);
        colCtx.strokeStyle = rgbaStr(accRgb, 0.75, -34);
        colCtx.lineWidth = 2;
        colCtx.beginPath();
        colCtx.roundRect(bx, by, bw, bh, 8);
        colCtx.fill();
        colCtx.stroke();

        // Top stone highlight bevel
        colCtx.strokeStyle = rgbaStr(baseRgb, 0.45, 34);
        colCtx.lineWidth = 1.5;
        colCtx.beginPath();
        colCtx.roundRect(bx + 2, by + 2, bw - 4, bh - 5, 6);
        colCtx.stroke();

        const stoneBump = Math.round(175 + rand() * 55);
        bmpCtx.fillStyle = `rgb(${stoneBump},${stoneBump},${stoneBump})`;
        bmpCtx.beginPath();
        bmpCtx.roundRect(bx, by, bw, bh, 8);
        bmpCtx.fill();

        const stoneRgh = Math.round(145 + rand() * 55);
        rghCtx.fillStyle = `rgb(${stoneRgh},${stoneRgh},${stoneRgh})`;
        rghCtx.beginPath();
        rghCtx.roundRect(bx, by, bw, bh, 8);
        rghCtx.fill();
      }
    }
  } else if (kind === 'grass' || kind === 'swamp') {
    for (let i = 0; i < 420; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      const len = 7 + rand() * 10;
      colCtx.strokeStyle =
        rand() > 0.35 ? rgbaStr(baseRgb, 0.58, 26) : rgbaStr(accRgb, 0.55, -14);
      colCtx.lineWidth = 1.6;
      colCtx.beginPath();
      colCtx.moveTo(gx, gy);
      colCtx.lineTo(gx - 3 + rand() * 6, gy - len);
      colCtx.stroke();

      bmpCtx.strokeStyle = 'rgba(210,210,210,0.42)';
      bmpCtx.lineWidth = 1.5;
      bmpCtx.beginPath();
      bmpCtx.moveTo(gx, gy);
      bmpCtx.lineTo(gx - 2 + rand() * 4, gy - len);
      bmpCtx.stroke();
    }
    if (kind === 'grass') {
      // Subtle tiny wildflowers
      for (let i = 0; i < 24; i++) {
        colCtx.fillStyle = rand() > 0.5 ? 'rgba(253, 224, 71, 0.65)' : 'rgba(255, 255, 255, 0.65)';
        colCtx.beginPath();
        colCtx.arc(rand() * size, rand() * size, 1.8, 0, Math.PI * 2);
        colCtx.fill();
      }
    }
  } else if (kind === 'sand') {
    for (let i = 0; i < 24; i++) {
      const y = (i / 24) * size + rand() * 12;
      colCtx.strokeStyle = rgbaStr(accRgb, 0.34, (rand() - 0.5) * 20);
      colCtx.lineWidth = 5;
      colCtx.beginPath();
      colCtx.moveTo(0, y);
      colCtx.bezierCurveTo(size * 0.33, y - 14, size * 0.66, y + 14, size, y);
      colCtx.stroke();

      bmpCtx.strokeStyle = 'rgba(205,205,205,0.45)';
      bmpCtx.lineWidth = 6;
      bmpCtx.beginPath();
      bmpCtx.moveTo(0, y);
      bmpCtx.bezierCurveTo(size * 0.33, y - 14, size * 0.66, y + 14, size, y);
      bmpCtx.stroke();
    }
  } else if (kind === 'volcanic' || kind === 'nether') {
    for (let i = 0; i < 34; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      colCtx.strokeStyle =
        kind === 'volcanic' ? 'rgba(251, 146, 60, 0.42)' : 'rgba(192, 132, 252, 0.36)';
      colCtx.lineWidth = 2.4;
      colCtx.beginPath();
      colCtx.moveTo(cx, cy);
      bmpCtx.strokeStyle = 'rgba(30,30,30,0.85)';
      bmpCtx.lineWidth = 3;
      bmpCtx.beginPath();
      bmpCtx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rand() - 0.5) * 68;
        cy += (rand() - 0.5) * 68;
        colCtx.lineTo(cx, cy);
        bmpCtx.lineTo(cx, cy);
      }
      colCtx.stroke();
      bmpCtx.stroke();
    }
  } else if (kind === 'snow') {
    rghCtx.fillStyle = '#999999';
    rghCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 65; i++) {
      const x = rand() * size;
      const y = rand() * size;
      colCtx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      colCtx.beginPath();
      colCtx.ellipse(x, y, 22 + rand() * 44, 10 + rand() * 20, rand() * Math.PI, 0, Math.PI * 2);
      colCtx.fill();
    }
  } else if (kind === 'ocean' || kind === 'arcane') {
    rghCtx.fillStyle = '#707070';
    rghCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 42; i++) {
      const x = rand() * size;
      const y = rand() * size;
      colCtx.strokeStyle =
        kind === 'ocean' ? 'rgba(103, 232, 249, 0.25)' : 'rgba(192, 132, 252, 0.26)';
      colCtx.lineWidth = 2;
      colCtx.beginPath();
      colCtx.arc(x, y, 14 + rand() * 28, 0, Math.PI * 1.4);
      colCtx.stroke();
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
    colCtx.fillStyle = '#4f4c46';
    colCtx.fillRect(0, 0, size, size);
    bmpCtx.fillStyle = '#282828';
    bmpCtx.fillRect(0, 0, size, size);
    const rows = 6;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const cw = size / cols;
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + off + 3;
        const by = r * ch + 3;
        const v = Math.round(115 + (rand() - 0.5) * 32);
        colCtx.fillStyle = `rgb(${v + 8},${v + 4},${v - 4})`;
        colCtx.fillRect(bx, by, cw - 6, ch - 6);
        const bv = Math.round(170 + rand() * 55);
        bmpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bmpCtx.fillRect(bx, by, cw - 6, ch - 6);
      }
    }
    rghCtx.fillStyle = '#dadada';
    rghCtx.fillRect(0, 0, size, size);
  } else if (kind === 'timberWall') {
    colCtx.fillStyle = '#dfd4be';
    colCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 60; i++) {
      colCtx.fillStyle = `rgba(180,165,140,${0.12 + rand() * 0.14})`;
      colCtx.beginPath();
      colCtx.arc(rand() * size, rand() * size, 10 + rand() * 20, 0, Math.PI * 2);
      colCtx.fill();
    }
    // Dark oak timber frame beams
    colCtx.fillStyle = '#4e331e';
    colCtx.fillRect(0, 0, size, 18);
    colCtx.fillRect(0, size - 18, size, 18);
    colCtx.fillRect(0, 0, 18, size);
    colCtx.fillRect(size - 18, 0, 18, size);
    colCtx.fillRect(size / 2 - 7, 0, 14, size);
    bmpCtx.fillStyle = '#909090';
    bmpCtx.fillRect(0, 0, size, size);
    bmpCtx.fillStyle = '#e5e5e5';
    bmpCtx.fillRect(0, 0, size, 18);
    bmpCtx.fillRect(0, size - 18, size, 18);
    bmpCtx.fillRect(0, 0, 18, size);
    bmpCtx.fillRect(size - 18, 0, 18, size);
  } else if (kind === 'roofTiles') {
    colCtx.fillStyle = '#b05638';
    colCtx.fillRect(0, 0, size, size);
    const rows = 8;
    const ch = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 8;
      const cw = size / cols;
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const bx = c * cw + off + 1;
        const by = r * ch + 1;
        const tone = Math.round((rand() - 0.5) * 32);
        colCtx.fillStyle = `rgb(${Math.min(255, 195 + tone)},${Math.min(255, 110 + tone)},${Math.min(255, 80 + tone)})`;
        colCtx.beginPath();
        colCtx.roundRect(bx, by, cw - 2, ch - 2, 4);
        colCtx.fill();
        bmpCtx.fillStyle = `rgb(${155 + r * 8},${155 + r * 8},${155 + r * 8})`;
        bmpCtx.beginPath();
        bmpCtx.roundRect(bx, by, cw - 2, ch - 2, 4);
        bmpCtx.fill();
      }
    }
    rghCtx.fillStyle = '#b8b8b8';
    rghCtx.fillRect(0, 0, size, size);
  } else {
    // bark
    colCtx.fillStyle = '#5c3c24';
    colCtx.fillRect(0, 0, size, size);
    for (let i = 0; i < 42; i++) {
      const x = rand() * size;
      colCtx.strokeStyle = rand() > 0.5 ? '#3d2514' : '#785032';
      colCtx.lineWidth = 2 + rand() * 3;
      colCtx.beginPath();
      colCtx.moveTo(x, 0);
      colCtx.lineTo(x + (rand() - 0.5) * 14, size);
      colCtx.stroke();

      bmpCtx.strokeStyle = rand() > 0.5 ? '#404040' : '#d8d8d8';
      bmpCtx.lineWidth = 3;
      bmpCtx.beginPath();
      bmpCtx.moveTo(x, 0);
      bmpCtx.lineTo(x + (rand() - 0.5) * 14, size);
      bmpCtx.stroke();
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
  grad.addColorStop(0.36, rgbaStr([(zRgb[0] + hRgb[0]) * 0.5, (zRgb[1] + hRgb[1]) * 0.5, (zRgb[2] + hRgb[2]) * 0.5], 1));
  grad.addColorStop(0.58, horizonHex);
  grad.addColorStop(0.75, rgbaStr(hRgb, 1, 14));
  grad.addColorStop(1, horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle wispy high-altitude cloud streaks
  let seed = (zenithHex.charCodeAt(1) || 65) * 197 + (horizonHex.charCodeAt(1) || 70) * 53;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 28; i++) {
    const cx = rand() * size;
    const cy = 52 + rand() * 88;
    const rx = 20 + rand() * 44;
    const ry = 3 + rand() * 6;
    ctx.fillStyle = `rgba(255, 250, 240, ${0.04 + rand() * 0.08})`;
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
