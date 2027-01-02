import React from 'react';

/**
 * Cảnh nền "kim bích sơn thủy": núi chồng lớp tô lam đồng và lục đồng,
 * đường nếp kim nhũ, chân núi tan vào sương. Mọi cảnh trong game dùng chung bộ này.
 */
export type LandscapeMode = 'mountain' | 'ruins' | 'volcano' | 'glacier' | 'ocean' | 'sky' | 'abyss';

export interface LandscapePalette {
  skyTop: string;
  skyLow: string;
  sun: string;
  peakTop: string;
  peakMid: string;
  peakFoot: string;
  farTop: string;
  farFoot: string;
  ground: string;
  groundLow: string;
  line: string;
  leaf: string;
}

export const LANDSCAPES: Record<LandscapeMode, LandscapePalette> = {
  mountain: {
    skyTop: '#a9d3d6', skyLow: '#f2ecd2', sun: '#d8452f',
    peakTop: '#12588a', peakMid: '#2f9179', peakFoot: '#cfe3c4',
    farTop: '#6fa9bd', farFoot: '#dfe9d2',
    ground: '#8cbf8c', groundLow: '#5d9f7d', line: '#f0cf7a', leaf: '#1c6b58',
  },
  volcano: {
    skyTop: '#e9a583', skyLow: '#fbe3b8', sun: '#fff3cf',
    peakTop: '#8e2a25', peakMid: '#cf6239', peakFoot: '#f6cf9c',
    farTop: '#c9806a', farFoot: '#f9dfb9',
    ground: '#d99a63', groundLow: '#b56b45', line: '#ffd879', leaf: '#7d3a2c',
  },
  glacier: {
    skyTop: '#9cc7e6', skyLow: '#eef7fa', sun: '#fffdf2',
    peakTop: '#3c7fb5', peakMid: '#9fcde3', peakFoot: '#f3fafb',
    farTop: '#9fc4de', farFoot: '#f0f8fa',
    ground: '#dcecf2', groundLow: '#b2d2e1', line: '#ffffff', leaf: '#3d7796',
  },
  ocean: {
    skyTop: '#86c6d4', skyLow: '#e4f4e6', sun: '#e2603f',
    peakTop: '#0f5d78', peakMid: '#3aa39a', peakFoot: '#c8ead9',
    farTop: '#66abba', farFoot: '#d9f0e2',
    ground: '#4fb0b0', groundLow: '#1f7f93', line: '#f4e0a0', leaf: '#16606b',
  },
  sky: {
    skyTop: '#9fb9e6', skyLow: '#fbe5d8', sun: '#f2b63c',
    peakTop: '#4a5fa8', peakMid: '#5fb0a0', peakFoot: '#fbeee0',
    farTop: '#a3b3dd', farFoot: '#fbe9de',
    ground: '#cfe0c6', groundLow: '#8fbfa8', line: '#f7d98a', leaf: '#3a7a72',
  },
  ruins: {
    skyTop: '#a8cdd0', skyLow: '#f9e6b9', sun: '#dd5a36',
    peakTop: '#9a6a3c', peakMid: '#d3a25c', peakFoot: '#f5e2b4',
    farTop: '#c5a97c', farFoot: '#f5e5be',
    ground: '#e2c07e', groundLow: '#bd9353', line: '#fff0bf', leaf: '#6c7a46',
  },
  abyss: {
    skyTop: '#a68cc2', skyLow: '#f1d3cf', sun: '#b3263a',
    peakTop: '#45296b', peakMid: '#8a5796', peakFoot: '#e6c8cf',
    farTop: '#9478b0', farFoot: '#ead0d2',
    ground: '#a881a8', groundLow: '#74517f', line: '#f4cf94', leaf: '#4a2f63',
  },
};

interface PeakSpec {
  x: number;
  w: number;
  h: number;
  lean?: number;
}

export const Peak: React.FC<PeakSpec & { base: number; fill: string; line: string; detail?: boolean }> = ({
  x, w, h, lean = 0, base, fill, line, detail = true,
}) => {
  const l = x - w / 2;
  const r = x + w / 2;
  const t = base - h;
  const s = x + lean * w;
  const d =
    `M${l} ${base} C${l + w * 0.06} ${base - h * 0.2} ${l + w * 0.1} ${base - h * 0.4} ${l + w * 0.19} ${base - h * 0.42}` +
    ` C${l + w * 0.22} ${base - h * 0.62} ${s - w * 0.2} ${base - h * 0.74} ${s - w * 0.14} ${base - h * 0.78}` +
    ` C${s - w * 0.1} ${t + h * 0.04} ${s - w * 0.03} ${t} ${s} ${t}` +
    ` C${s + w * 0.07} ${t} ${s + w * 0.1} ${base - h * 0.86} ${s + w * 0.13} ${base - h * 0.7}` +
    ` C${s + w * 0.2} ${base - h * 0.68} ${r - w * 0.22} ${base - h * 0.52} ${r - w * 0.18} ${base - h * 0.36}` +
    ` C${r - w * 0.08} ${base - h * 0.32} ${r - w * 0.03} ${base - h * 0.16} ${r} ${base} Z`;
  return (
    <g>
      <path d={d} fill={fill} />
      {detail && (
        <g fill="none" stroke={line} strokeWidth="1.3" strokeLinecap="round">
          <path d={d.replace(' Z', '')} strokeOpacity="0.85" />
          <path d={`M${s} ${t + h * 0.1} C${s - w * 0.05} ${t + h * 0.26} ${s + w * 0.03} ${t + h * 0.36} ${s - w * 0.03} ${t + h * 0.56}`} strokeOpacity="0.6" />
          <path d={`M${s - w * 0.12} ${base - h * 0.68} C${s - w * 0.16} ${base - h * 0.54} ${s - w * 0.1} ${base - h * 0.46} ${s - w * 0.15} ${base - h * 0.28}`} strokeOpacity="0.45" />
          <path d={`M${s + w * 0.12} ${base - h * 0.6} C${s + w * 0.09} ${base - h * 0.48} ${s + w * 0.16} ${base - h * 0.4} ${s + w * 0.12} ${base - h * 0.24}`} strokeOpacity="0.45" />
        </g>
      )}
    </g>
  );
};

/** Dải mây dài bo tròn, kiểu mây trong tranh cuộn */
const Cloud: React.FC<{ x: number; y: number; s?: number; o?: number }> = ({ x, y, s = 1, o = 0.9 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fffdf4" fillOpacity={o}>
    <rect x="0" y="0" width="150" height="9" rx="4.5" />
    <rect x="34" y="-10" width="84" height="12" rx="6" />
    <rect x="-38" y="9" width="120" height="7" rx="3.5" />
    <rect x="92" y="8" width="104" height="6" rx="3" />
  </g>
);

export const Pine: React.FC<{ x: number; y: number; s?: number; leaf: string }> = ({ x, y, s = 1, leaf }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M0 0 C2 -14 -5 -22 1 -38 C4 -46 9 -50 12 -56" stroke="#5b4636" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    <g fill={leaf}>
      <ellipse cx="14" cy="-58" rx="17" ry="5.5" />
      <ellipse cx="-6" cy="-45" rx="18" ry="5.5" />
      <ellipse cx="16" cy="-38" rx="15" ry="4.8" />
      <ellipse cx="-8" cy="-27" rx="13" ry="4.4" />
    </g>
  </g>
);

export const Pavilion: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-34" y="-6" width="68" height="8" fill="#e9dfc4" />
    <rect x="-24" y="-28" width="48" height="22" fill="#fbf4de" />
    <path d="M-22 -28V-6M-8 -28V-6M8 -28V-6M22 -28V-6" stroke="#b93528" strokeWidth="3.4" />
    <path d="M-42 -25 C-30 -29 -20 -33 -14 -42 H14 C20 -33 30 -29 42 -25 C26 -27 -26 -27 -42 -25Z" fill="#173f5c" />
    <rect x="-13" y="-54" width="26" height="12" fill="#fbf4de" />
    <path d="M-11 -54V-42M0 -54V-42M11 -54V-42" stroke="#b93528" strokeWidth="2.6" />
    <path d="M-29 -51 C-18 -55 -8 -61 0 -74 C8 -61 18 -55 29 -51 C16 -53 -16 -53 -29 -51Z" fill="#173f5c" />
    <circle cx="0" cy="-76" r="2.6" fill="#f0b429" />
  </g>
);

const FAR: PeakSpec[] = [
  { x: 70, w: 240, h: 78 }, { x: 300, w: 220, h: 92, lean: 0.05 }, { x: 505, w: 250, h: 122, lean: -0.04 },
  { x: 735, w: 230, h: 96 }, { x: 930, w: 260, h: 130, lean: 0.03 },
];
const NEAR: PeakSpec[] = [
  { x: 20, w: 260, h: 92, lean: 0.06 }, { x: 176, w: 170, h: 96, lean: -0.05 }, { x: 402, w: 190, h: 78 },
  { x: 560, w: 150, h: 60, lean: 0.05 }, { x: 812, w: 210, h: 112, lean: -0.06 }, { x: 968, w: 260, h: 184, lean: -0.03 },
];

/** Khung chuẩn 1000 x 300, mặt đất bắt đầu ở y = 222 */
export const LandscapeScene: React.FC<{ mode: LandscapeMode; uid: string; figures?: boolean }> = ({ mode, uid, figures = true }) => {
  const p = LANDSCAPES[mode];
  const peak = `url(#${uid}-peak)`;
  const far = `url(#${uid}-far)`;
  return (
    <g>
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.skyTop} />
          <stop offset="0.72" stopColor={p.skyLow} />
        </linearGradient>
        <linearGradient id={`${uid}-peak`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.peakTop} />
          <stop offset="0.5" stopColor={p.peakMid} />
          <stop offset="1" stopColor={p.peakFoot} />
        </linearGradient>
        <linearGradient id={`${uid}-far`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.farTop} />
          <stop offset="1" stopColor={p.farFoot} />
        </linearGradient>
        <linearGradient id={`${uid}-ground`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.ground} />
          <stop offset="1" stopColor={p.groundLow} />
        </linearGradient>
      </defs>
      <rect x="-400" y="-300" width="1800" height="700" fill={p.skyTop} />
      <rect x="-400" width="1800" height="300" fill={`url(#${uid}-sky)`} />
      <circle cx="648" cy="108" r="27" fill={p.sun} />

      {mode === 'sky' ? (
        <g>
          {[[170, 118, 1.15], [470, 92, 0.72], [838, 128, 1.3]].map(([x, y, s], i) => (
            <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
              <path d="M-86 0 C-60 34 -34 40 -10 84 C10 52 52 44 86 0Z" fill={p.farTop} />
              <path d="M-86 0 C-40 12 40 12 86 0 C60 -12 -60 -12 -86 0Z" fill={p.ground} />
              <Peak x={-28} w={74} h={46} base={2} fill={peak} line={p.line} />
              {i !== 1 && <Pavilion x={34} y={0} s={0.5} />}
            </g>
          ))}
        </g>
      ) : mode === 'ruins' ? (
        <g>
          {FAR.map((f, i) => <Peak key={i} {...f} h={f.h * 0.6} base={226} fill={far} line={p.line} detail={false} />)}
          <g fill={peak} stroke={p.line} strokeWidth="1.2">
            <path d="M40 226V96h46v22h20v-36h30v144Z M178 226v-92l38-26 30 26v92Z M742 226V104h34V70h32v156Z M842 226V128h26v-20h34v40h28v78Z M930 226V90l34-20v156Z" />
          </g>
          <g fill={p.skyLow} fillOpacity="0.85">
            <path d="M54 120h9v14h-9zM54 150h9v14h-9zM116 104h9v14h-9zM116 138h9v14h-9zM204 142h11v16h-11zM788 92h9v14h-9zM788 124h9v14h-9zM788 156h9v14h-9zM876 128h9v14h-9z" />
          </g>
        </g>
      ) : (
        <g>
          {FAR.map((f, i) => <Peak key={i} {...f} base={228} fill={far} line={p.line} detail={false} />)}
          <Cloud x={392} y={112} s={0.95} />
          <Cloud x={690} y={142} s={0.8} o={0.8} />
          {NEAR.map((f, i) => <Peak key={i} {...f} base={232} fill={peak} line={p.line} />)}
          {mode === 'volcano' && (
            <g fill="none" stroke="#ffe08a" strokeLinecap="round">
              <path d="M36 146 C30 166 46 176 36 190 C32 200 40 206 38 214" strokeWidth="5" />
              <path d="M958 56 C968 90 950 112 964 146 C970 170 956 190 962 216" strokeWidth="5" />
            </g>
          )}
          {mode === 'mountain' && figures && <Pavilion x={800} y={134} s={0.62} />}
        </g>
      )}

      <Cloud x={118} y={186} s={1.1} o={0.8} />
      <Cloud x={560} y={196} s={1.2} o={0.75} />

      <path d="M-400 226 C-120 210 120 232 330 220 S760 212 1000 226 S1240 214 1400 224 V620 H-400Z" fill={`url(#${uid}-ground)`} />
      {mode === 'ocean' ? (
        <g fill="none" stroke="#f3fbf1" strokeOpacity="0.7" strokeWidth="1.8" strokeLinecap="round">
          <path d="M20 246q22-10 44 0t44 0 44 0M420 240q22-10 44 0t44 0 44 0M700 256q22-10 44 0t44 0 44 0M250 276q22-10 44 0t44 0M560 284q22-10 44 0t44 0 44 0" />
        </g>
      ) : (
        <g>
          <path d="M-400 256 C-60 240 220 264 480 250 S880 246 1400 258" fill="none" stroke={p.line} strokeOpacity="0.55" strokeWidth="1.3" />
          {mode !== 'ruins' && mode !== 'volcano' && (
            <g>
              <Pine x={112} y={232} s={1.05} leaf={p.leaf} />
              <Pine x={152} y={236} s={0.72} leaf={p.leaf} />
              <Pine x={896} y={232} s={0.95} leaf={p.leaf} />
            </g>
          )}
        </g>
      )}
    </g>
  );
};

/** Cảnh lớn phủ toàn màn hình, dùng cho đăng nhập và chọn nhân vật */
export const LandscapeBackdrop: React.FC<{ mode?: LandscapeMode; className?: string; viewBox?: string; foreground?: React.ReactNode }> = ({
  mode = 'mountain', className, viewBox = '0 0 1000 300', foreground,
}) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg viewBox={viewBox} preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <LandscapeScene mode={mode} uid={uid} />
      {foreground}
    </svg>
  );
};
