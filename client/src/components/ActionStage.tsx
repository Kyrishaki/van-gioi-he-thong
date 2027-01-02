import React from 'react';
import type { NumericEnemy } from '../../../shared/numericCombat';
import type { CharacterAvatar, ZoneId } from '../../../shared/types';
import { useLayoutMode } from '../utils/useLayoutMode';
import { EnemySprite, ExploreWaystone, HeroSprite } from './BattleSprites';

export interface ActionVisualEvent {
  id: number;
  kind: 'attack' | 'skill' | 'system' | 'defend' | 'capture' | 'explore' | 'rest' | 'enemy_hit' | 'dodge';
  color?: string;
  label?: string;
  subLabel?: string;
  isCrit?: boolean;
  isSupport?: boolean;
  success?: boolean;
}

interface Props {
  zoneId: ZoneId;
  avatar: CharacterAvatar;
  activePetsCount: number;
  enemies: NumericEnemy[];
  selectedEnemyUid: string | null;
  depthLabel?: string;
  actionFx: ActionVisualEvent | null;
}

type BiomeMode = 'mountain' | 'ruins' | 'volcano' | 'glacier' | 'ocean' | 'sky' | 'abyss';

interface BiomePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  far: string;
  mid: string;
  near: string;
  groundTop: string;
  groundBot: string;
  orbColor: string;
  accent: string;
  mist: string;
  mode: BiomeMode;
}

/** Every land is painted with the same lacquer pigments; only the mix changes. */
function paint(mode: BiomeMode, skyTop: string, skyMid: string, skyHorizon: string, far: string, mid: string, accent: string): BiomePalette {
  return {
    mode, skyTop, skyMid, skyHorizon, far, mid, accent,
    near: '#1b0d0a', groundTop: '#2b1511', groundBot: '#140806', orbColor: '#f4ead6', mist: accent,
  };
}

function getBiomePalette(zoneId: ZoneId): BiomePalette {
  switch (zoneId) {
    case 'volcano':
      return paint('volcano', '#24110e', '#6a1f12', '#d0452a', 'url(#stageLeaf)', '#5a1a10', '#ef6a4c');
    case 'glacier':
      return paint('glacier', '#1b1a1f', '#2a4657', '#8ab6d4', 'url(#stageShell)', '#2f5266', '#c6dcea');
    case 'deep_ocean':
      return paint('ocean', '#14181c', '#1c2f3b', '#3c6e8c', 'url(#stageLeaf)', '#234152', '#8ab6d4');
    case 'heaven_realm':
    case 'sky_islands':
      return paint('sky', '#3a1611', '#8a3320', '#e3b04b', 'url(#stageShell)', '#7a3a22', '#f0cb78');
    case 'urban_ruins':
    case 'desert_waste':
      return paint('ruins', '#2b1511', '#70341c', '#c9963a', 'url(#stageLeaf)', '#4b2b22', '#f0cb78');
    case 'demon_realm':
    case 'ghost_nether':
    case 'chaos_abyss':
    case 'poison_swamp':
      return paint('abyss', '#140806', '#3b1210', '#8f2417', '#4a1a12', '#2b1511', '#ef6a4c');
    default:
      return paint('mountain', '#2b1511', '#7a2415', '#c9452b', 'url(#stageLeaf)', '#28493a', '#e3b04b');
  }
}

const BiomeBackdrop: React.FC<{ pal: BiomePalette }> = ({ pal }) => {
  const { mode, far, mid, near, accent } = pal;
  if (mode === 'volcano') {
    return (
      <g>
        <path d="M0 192 L120 88 L170 88 L268 192 L370 192 L462 66 L526 66 L630 192 L724 114 L840 182 L840 248 L0 248Z" fill={far} />
        {/* Caldera lava glow & veins */}
        <path d="M466 66 Q494 82 522 66" stroke={accent} strokeWidth="4" strokeOpacity="0.85" fill="none" />
        <path d="M484 72 L472 114 L490 144 M506 72 L520 112 L508 150" stroke="#f97316" strokeWidth="1.8" strokeOpacity="0.6" fill="none" />
        <path d="M0 194 L180 128 L310 194 L590 140 L840 192 L840 248 L0 248Z" fill={mid} stroke="#e3b04b" strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M0 194 Q210 176 420 194 T840 188 L840 248 L0 248Z" fill={near} />
      </g>
    );
  }
  if (mode === 'glacier') {
    return (
      <g>
        <path d="M0 192 L86 96 L138 148 L224 66 L300 174 L394 112 L464 156 L584 52 L652 152 L736 86 L840 176 L840 248 L0 248Z" fill={far} />
        {/* Lit ice facets */}
        <path d="M224 66 L248 134 L196 150 Z M584 52 L614 128 L552 146 Z" fill={accent} fillOpacity="0.1" />
        <path d="M0 194 L160 146 L270 186 L430 132 L540 184 L700 142 L840 192 L840 248 L0 248Z" fill={mid} stroke="#e3b04b" strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M0 196 L210 178 L420 192 L630 174 L840 192 L840 248 L0 248Z" fill={near} />
      </g>
    );
  }
  if (mode === 'ocean') {
    return (
      <g>
        <path d="M120 174 L148 112 L192 128 L236 92 L280 174 Z M540 178 L586 106 L628 130 L674 88 L718 178 Z" fill={far} />
        <path d="M0 162 Q105 144 210 162 T420 162 T630 162 T840 162 L840 248 L0 248Z" fill={mid} stroke="#e3b04b" strokeOpacity="0.45" strokeWidth="1.2" />
        <path d="M0 184 Q80 168 160 184 T320 184 T480 184 T640 184 T840 184 L840 248 L0 248Z" fill={near} />
        <path d="M40 168 Q90 162 140 168 M340 172 Q410 164 480 172 M620 168 Q680 162 740 168" stroke={accent} strokeOpacity="0.28" strokeWidth="1.5" fill="none" />
      </g>
    );
  }
  if (mode === 'ruins') {
    return (
      <g>
        <path d="M0 192 L36 192 L36 112 L72 112 L72 192 L126 192 L126 84 L166 84 L166 124 L196 124 L196 192 L316 192 L316 130 L368 102 L396 130 L396 192 L548 192 L548 76 L588 76 L588 192 L674 192 L674 114 L718 114 L718 192 L840 192 L840 248 L0 248Z" fill={far} />
        {/* Faint lit broken windows */}
        <g fill={accent} fillOpacity="0.22">
          <rect x="46" y="128" width="6" height="8" />
          <rect x="142" y="102" width="6" height="8" />
          <rect x="562" y="96" width="6" height="8" />
          <rect x="690" y="130" width="6" height="8" />
        </g>
        <path d="M0 194 Q210 178 420 194 T840 188 L840 248 L0 248Z" fill={near} />
      </g>
    );
  }
  if (mode === 'sky') {
    return (
      <g>
        <ellipse cx="210" cy="108" rx="76" ry="16" fill={far} />
        <path d="M152 110 L210 162 L268 110 Z" fill={mid} stroke="#e3b04b" strokeOpacity="0.45" strokeWidth="1.2" />
        <ellipse cx="628" cy="88" rx="88" ry="18" fill={far} />
        <path d="M558 90 L628 156 L698 90 Z" fill={mid} stroke="#e3b04b" strokeOpacity="0.45" strokeWidth="1.2" />
        {/* Distant pavilion silhouette on right island */}
        <path d="M604 72 L628 54 L652 72 L646 72 L646 84 L610 84 L610 72 Z" fill={near} stroke={accent} strokeOpacity="0.35" strokeWidth="1" />
        <path d="M0 194 Q210 172 420 192 T840 182 L840 248 L0 248Z" fill={near} />
      </g>
    );
  }
  if (mode === 'abyss') {
    return (
      <g>
        <path d="M0 192 L92 108 L184 166 L300 78 L420 176 L538 86 L632 152 L744 68 L840 160 L840 248 L0 248Z" fill={far} />
        {/* Dimensional tear crack in sky */}
        <path d="M420 18 L434 56 L414 94 L428 134" stroke={accent} strokeOpacity="0.52" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M420 18 L434 56 L414 94 L428 134" stroke="#f4ead6" strokeOpacity="0.35" strokeWidth="0.9" fill="none" strokeLinecap="round" />
        <path d="M0 194 Q210 172 420 194 T840 184 L840 248 L0 248Z" fill={near} />
      </g>
    );
  }
  // Mountain / Forest default with distant eastern pagoda
  return (
    <g>
      <path d="M0 192 L116 98 L218 164 L344 74 L478 168 L610 92 L724 156 L840 112 L840 248 L0 248Z" fill={far} />
      {/* Subtle pagoda silhouette on ridge */}
      <g transform="translate(610, 92)" fill={mid} stroke={accent} strokeOpacity="0.22" strokeWidth="0.8">
        <path d="M-16 0 L0 -12 L16 0 Z M-12 -10 L0 -22 L12 -10 Z M-8 -20 L0 -30 L8 -20 Z" />
        <rect x="-7" y="-20" width="14" height="20" />
      </g>
      {/* Mid pine ridge */}
      <path d="M0 194 Q160 154 320 182 T640 174 T840 188 L840 248 L0 248Z" fill={mid} stroke="#e3b04b" strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M0 196 Q210 176 420 194 T840 188 L840 248 L0 248Z" fill={near} />
    </g>
  );
};

/** Fixed scatter, denser near the moon: [x, y, radius, opacity]. */
const GOLD_DUST: Array<[number, number, number, number]> = Array.from({ length: 64 }, (_, i) => {
  const a = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  const b = Math.abs(Math.sin(i * 78.233) * 12543.123) % 1;
  return [Math.round(840 * Math.sqrt(a)), Math.round(4 + b * 104), 0.6 + ((i * 7) % 10) / 9, 0.25 + ((i * 3) % 7) / 12];
});

const FloatingBadge: React.FC<{ x: number; y: number; text: string; color: string; large?: boolean }> = ({
  x,
  y,
  text,
  color,
  large,
}) => {
  const fontSize = large ? 15 : 12.5;
  const width = Math.max(66, Math.round(text.length * (large ? 9.5 : 8) + 24));
  const height = large ? 27 : 23;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g className="act-float-pop">
        <rect
          x={-width / 2}
          y={-height / 2}
          width={width}
          height={height}
          rx={6}
          fill="rgba(27,13,10,0.92)"
          stroke={color}
          strokeWidth="1.2"
        />
        <text
          x="0"
          y={fontSize * 0.36}
          textAnchor="middle"
          fontSize={fontSize}
          fontWeight="700"
          fill={color}
        >
          {text}
        </text>
      </g>
    </g>
  );
};

export const ActionStage: React.FC<Props> = ({
  zoneId,
  avatar,
  activePetsCount,
  enemies,
  selectedEnemyUid,
  depthLabel,
  actionFx,
}) => {
  const pal = getBiomePalette(zoneId);
  // Phones crop the sides of the painting, so everyone stands closer together
  const narrow = useLayoutMode() === 'mobile';
  const heroX = narrow ? 232 : 186;
  const soloX = narrow ? 590 : 634;
  const pairX = narrow ? [500, 622] : [570, 716];
  const trioX = narrow ? [452, 542, 630] : [522, 646, 756];
  const moonX = narrow ? 612 : 672;
  const alive = enemies.filter((e) => e.hp > 0).slice(0, 3);
  const hasEnemies = alive.length > 0;
  const fxKey = actionFx?.id ?? 0;

  const enemyPositions: Array<{ enemy: NumericEnemy; x: number; y: number }> =
    alive.length === 1
      ? [{ enemy: alive[0], x: soloX, y: 174 }]
      : alive.length === 2
        ? [
            { enemy: alive[0], x: pairX[0], y: 178 },
            { enemy: alive[1], x: pairX[1], y: 162 },
          ]
        : alive.map((e, i) => ({
            enemy: e,
            x: trioX[i] ?? trioX[1],
            y: i === 1 ? 156 : 178,
          }));

  const targetPos =
    enemyPositions.find((p) => p.enemy.uid === selectedEnemyUid) ?? enemyPositions[0] ?? { x: soloX, y: 174 };
  const playerLunge = Boolean(actionFx && (actionFx.kind === 'attack' || (actionFx.kind === 'skill' && !actionFx.isSupport)));
  const enemyHit = Boolean(actionFx && (actionFx.kind === 'attack' || actionFx.kind === 'system' || (actionFx.kind === 'skill' && !actionFx.isSupport)));
  const enemyLunge = Boolean(actionFx?.subLabel && actionFx.kind !== 'dodge');
  const fxColor = actionFx?.color ?? '#e3b04b';
  const heroStance = playerLunge ? 'attack' : actionFx?.kind === 'defend' ? 'defend' : enemyLunge && actionFx?.subLabel !== 'NÉ' ? 'hit' : 'idle';
  const projectileDx = Math.max(180, Math.round(targetPos.x - heroX - 28));

  return (
    <div className="relative overflow-hidden rounded-[6px] border border-[#e3b04b]/35 bg-[#24110e]">
      <svg
        viewBox="0 0 840 248"
        preserveAspectRatio="xMidYMax slice"
        className="block h-[176px] w-full select-none sm:aspect-[840/248] sm:h-auto sm:max-h-[240px]"
        role="img"
        aria-label={hasEnemies ? 'Minh họa giao tranh' : 'Minh họa khám phá'}
      >
        <defs>
          <linearGradient id="stageSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.skyTop} />
            <stop offset="56%" stopColor={pal.skyMid} />
            <stop offset="100%" stopColor={pal.skyHorizon} />
          </linearGradient>
          <radialGradient id="stageOrbHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={pal.orbColor} stopOpacity="0.34" />
            <stop offset="55%" stopColor={pal.orbColor} stopOpacity="0.08" />
            <stop offset="100%" stopColor={pal.orbColor} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="stageLeaf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f0cb78" />
            <stop offset="42%" stopColor="#c9852f" />
            <stop offset="100%" stopColor="#6a2519" />
          </linearGradient>
          <linearGradient id="stageShell" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f4ead6" />
            <stop offset="55%" stopColor="#b79f80" />
            <stop offset="100%" stopColor="#5a4038" />
          </linearGradient>
          <linearGradient id="stageMist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.mist} stopOpacity="0" />
            <stop offset="55%" stopColor={pal.mist} stopOpacity="0.22" />
            <stop offset="100%" stopColor={pal.mist} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="stageGround" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.groundTop} />
            <stop offset="100%" stopColor={pal.groundBot} />
          </linearGradient>
        </defs>

        {/* Atmospheric sky + celestial moon/sun */}
        <rect width="840" height="248" fill="url(#stageSky)" />
        {/* Gold dust */}
        <g fill="#e3b04b">
          {GOLD_DUST.map(([x, y, r, o], i) => (
            <circle key={i} cx={x} cy={y} r={r} opacity={o} />
          ))}
        </g>
        {/* Eggshell moon: broken shell pressed into the lacquer */}
        <g transform={`translate(${moonX - 672}, 0)`}>
        <circle cx="672" cy="60" r="62" fill="url(#stageOrbHalo)" />
        <circle cx="672" cy="60" r="31" fill={pal.orbColor} />
        <path
          d="M641 58 L655 50 L660 31 M655 50 L672 57 L684 32 M672 57 L669 74 L648 79 M669 74 L684 82 L681 90 M672 57 L690 62 L702 54 M690 62 L684 82 M690 62 L701 72"
          fill="none"
          stroke="#8a5a3c"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
        </g>

        {/* Multi-layer parallax horizon scenery */}
        <BiomeBackdrop pal={pal} />

        {/* Soft atmospheric mist band along horizon */}
        <rect y="148" width="840" height="58" fill="url(#stageMist)" />

        {/* Ground combat plane + perspective runic duel circle */}
        <rect y="192" width="840" height="56" fill="url(#stageGround)" />
        <line x1="0" y1="192" x2="840" y2="192" stroke="rgba(244,242,238,0.1)" strokeWidth="1" />
        <ellipse cx="420" cy="204" rx="310" ry="26" fill="none" stroke={pal.accent} strokeOpacity="0.12" strokeWidth="1.2" strokeDasharray="8 6" />

        {/* Player Figure (outer group holds position; inner group animates locally) */}
        <g transform={`translate(${heroX}, 174)`}>
          <g
            key={`p_${fxKey}`}
            className={playerLunge ? 'act-lunge-right' : enemyLunge && actionFx?.subLabel !== 'NÉ' ? 'act-hit-shake' : ''}
          >
            <HeroSprite avatar={avatar} activePetsCount={activePetsCount} stance={heroStance} />

            {/* Layered Aegis guard barrier */}
            {actionFx?.kind === 'defend' && (
              <g transform="translate(42, -26)">
                <g className="act-shield-pulse">
                  <path
                    d="M-4 -42 L20 -26 L20 14 L-4 32 L-16 14 L-16 -26 Z"
                    fill="rgba(91,155,213,0.22)"
                    stroke="#a9cbe2"
                    strokeWidth="2.4"
                  />
                  <path
                    d="M-4 -30 L12 -18 L12 8 L-4 20"
                    fill="none"
                    stroke="#f0cb78"
                    strokeWidth="1.4"
                    opacity="0.8"
                  />
                </g>
              </g>
            )}

            {/* Rest / Support healing light pillar */}
            {(actionFx?.kind === 'rest' || (actionFx?.kind === 'skill' && actionFx.isSupport)) && (
              <g>
                <rect x="-34" y="-110" width="68" height="132" fill="#62b894" fillOpacity="0.18" className="act-beam-fade" />
                <ellipse cx="0" cy="-22" rx="30" ry="12" fill="none" stroke="#62b894" strokeWidth="2.4" className="act-shockwave" />
                <ellipse cx="0" cy="-42" rx="22" ry="9" fill="none" stroke="#9ef7c8" strokeWidth="1.8" className="act-shockwave" />
              </g>
            )}
          </g>
        </g>

        {/* Idle Explore Scene */}
        {!hasEnemies && (
          <g key={`exp_${fxKey}`} transform={`translate(${soloX}, 174)`}>
            <ExploreWaystone depthLabel={depthLabel} />
            {actionFx?.kind === 'explore' && (
              <>
                <circle cx="0" cy="-30" r="24" fill="none" stroke="#e3b04b" strokeWidth="2.2" className="act-shockwave" />
                <circle cx="0" cy="-30" r="38" fill="none" stroke="#62b894" strokeWidth="1.5" className="act-shockwave" />
              </>
            )}
          </g>
        )}

        {/* Active Enemy Figures (outer positioning <g>, inner animated <g>) */}
        {enemyPositions.map((p) => (
          <g key={`${p.enemy.uid}_${fxKey}`} transform={`translate(${p.x}, ${p.y})`}>
            <EnemySprite
              enemy={p.enemy}
              selected={p.enemy.uid === (selectedEnemyUid ?? alive[0]?.uid)}
              hitAnim={enemyHit && (actionFx?.kind === 'system' || p.enemy.uid === targetPos.enemy.uid)}
            />
          </g>
        ))}

        {/* Action VFX Overlay */}
        {actionFx && (
          <g key={`fx_${fxKey}`}>
            {actionFx.kind === 'attack' && (
              <g transform={`translate(${targetPos.x}, ${targetPos.y - 26})`}>
                <path
                  d="M-54 -48 Q10 -8 46 42"
                  fill="none"
                  stroke={actionFx.isCrit ? '#e3b04b' : '#a9cbe2'}
                  strokeWidth={actionFx.isCrit ? 11 : 7}
                  strokeLinecap="round"
                  opacity="0.45"
                  className="act-slash-draw"
                />
                <path
                  d="M-52 -46 Q10 -8 44 40"
                  fill="none"
                  stroke={actionFx.isCrit ? '#fef08a' : '#f4ead6'}
                  strokeWidth={actionFx.isCrit ? 4.5 : 3}
                  strokeLinecap="round"
                  className="act-slash-draw"
                />
                <path
                  d="M-26 16 L-44 26 M26 -24 L42 -36 M18 20 L34 32 M-18 -24 L-34 -36"
                  stroke={actionFx.isCrit ? '#f7e2a4' : '#ffffff'}
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="act-shockwave"
                />
              </g>
            )}

            {actionFx.kind === 'skill' && !actionFx.isSupport && (
              <>
                <circle cx={heroX + 26} cy="146" r="14" fill="none" stroke={fxColor} strokeWidth="2.2" className="act-shockwave" />
                <g transform={`translate(${heroX + 28}, 146)`}>
                  <g
                    className="act-projectile-fly"
                    style={{ '--fx-dx': `${projectileDx}px` } as React.CSSProperties}
                  >
                    <ellipse cx="-14" cy="0" rx="22" ry="6" fill={fxColor} fillOpacity="0.45" />
                    <circle cx="0" cy="0" r="10" fill={fxColor} stroke="#ffffff" strokeWidth="1.5" />
                  </g>
                </g>
                <circle cx={targetPos.x} cy={targetPos.y - 26} r="22" fill="none" stroke={fxColor} strokeWidth="3" className="act-shockwave" />
                <circle cx={targetPos.x} cy={targetPos.y - 26} r="36" fill="none" stroke="#ffffff" strokeWidth="1.4" className="act-shockwave" />
              </>
            )}

            {actionFx.kind === 'system' && (
              <>
                <rect x={targetPos.x - 42} y="0" width="84" height="198" fill="#e3b04b" fillOpacity="0.24" className="act-beam-fade" />
                <rect x={targetPos.x - 16} y="0" width="32" height="198" fill="#fef3c7" fillOpacity="0.32" className="act-beam-fade" />
                <circle cx="420" cy="138" r="38" fill="none" stroke="#e3b04b" strokeWidth="3" className="act-shockwave" />
                <circle cx={targetPos.x} cy={targetPos.y - 24} r="28" fill="none" stroke="#fef08a" strokeWidth="2.4" className="act-shockwave" />
              </>
            )}

            {actionFx.kind === 'capture' && (
              <>
                <g transform={`translate(${heroX + 28}, 146)`}>
                  <g
                    className="act-projectile-fly"
                    style={{ '--fx-dx': `${projectileDx}px` } as React.CSSProperties}
                  >
                    <circle cx="0" cy="0" r="10" fill="#62b894" stroke="#ffffff" strokeWidth="2" />
                    <circle cx="0" cy="0" r="4" fill="#d1fae5" />
                  </g>
                </g>
                <circle
                  cx={targetPos.x}
                  cy={targetPos.y - 24}
                  r="26"
                  fill="none"
                  stroke={actionFx.success ? '#62b894' : '#c53a24'}
                  strokeWidth="2.8"
                  className="act-shockwave"
                />
              </>
            )}

            {/* Primary floating pill badge */}
            {actionFx.label && (
              <FloatingBadge
                x={
                  actionFx.kind === 'defend' || actionFx.kind === 'rest' || actionFx.isSupport
                    ? heroX
                    : targetPos.x
                }
                y={
                  actionFx.kind === 'defend' || actionFx.kind === 'rest' || actionFx.isSupport
                    ? 104
                    : 64
                }
                text={actionFx.label}
                large={Boolean(actionFx.isCrit)}
                color={
                  actionFx.kind === 'rest' || actionFx.kind === 'defend' || actionFx.isSupport
                    ? '#62b894'
                    : actionFx.isCrit
                      ? '#f0cb78'
                      : actionFx.success === false
                        ? '#b5b0a6'
                        : '#f4ead6'
                }
              />
            )}

            {/* Secondary floating pill badge (enemy counter / dodge over player) */}
            {actionFx.subLabel && (
              <FloatingBadge
                x={heroX}
                y={88}
                text={actionFx.subLabel}
                color={actionFx.subLabel === 'NÉ' ? '#a9cbe2' : '#ff9a80'}
              />
            )}
          </g>
        )}
      </svg>
    </div>
  );
};
