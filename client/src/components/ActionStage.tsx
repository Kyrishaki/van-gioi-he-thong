import React from 'react';
import type { NumericEnemy } from '../../../shared/numericCombat';
import type { CharacterAvatar, ZoneId } from '../../../shared/types';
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

function getBiomePalette(zoneId: ZoneId): BiomePalette {
  switch (zoneId) {
    case 'volcano':
      return {
        skyTop: '#120a09', skyMid: '#24110f', skyHorizon: '#3c1b14',
        far: '#2a1412', mid: '#21100e', near: '#180c0b',
        groundTop: '#1c100d', groundBot: '#0f0807',
        orbColor: '#f59e42', accent: '#f97316', mist: '#5a2216', mode: 'volcano',
      };
    case 'glacier':
      return {
        skyTop: '#0b1118', skyMid: '#13202e', skyHorizon: '#1f3548',
        far: '#1b2c3d', mid: '#162432', near: '#111c27',
        groundTop: '#14212d', groundBot: '#0b1218',
        orbColor: '#dbeafe', accent: '#7dd3fc', mist: '#28455c', mode: 'glacier',
      };
    case 'deep_ocean':
      return {
        skyTop: '#081117', skyMid: '#0e202c', skyHorizon: '#153445',
        far: '#112938', mid: '#0d212d', near: '#0a1922',
        groundTop: '#0f222d', groundBot: '#08131a',
        orbColor: '#99f6e4', accent: '#38bdf8', mist: '#1d465a', mode: 'ocean',
      };
    case 'heaven_realm':
    case 'sky_islands':
      return {
        skyTop: '#0f1019', skyMid: '#1d1f30', skyHorizon: '#302f42',
        far: '#262739', mid: '#1e1f2d', near: '#151621',
        groundTop: '#191a24', groundBot: '#0e0f15',
        orbColor: '#f7e2a4', accent: '#d4a853', mist: '#3d3952', mode: 'sky',
      };
    case 'urban_ruins':
    case 'desert_waste':
      return {
        skyTop: '#12100d', skyMid: '#211c15', skyHorizon: '#342b1f',
        far: '#29221a', mid: '#201a14', near: '#17130f',
        groundTop: '#1b1611', groundBot: '#0f0c09',
        orbColor: '#f3d49b', accent: '#d4a853', mist: '#3f3425', mode: 'ruins',
      };
    case 'demon_realm':
    case 'ghost_nether':
    case 'chaos_abyss':
    case 'poison_swamp':
      return {
        skyTop: '#0e0a12', skyMid: '#1d1226', skyHorizon: '#311a34',
        far: '#241428', mid: '#1b0f1f', near: '#140b17',
        groundTop: '#180f1b', groundBot: '#0c080e',
        orbColor: '#f0abfc', accent: '#dc4c4c', mist: '#3a1a38', mode: 'abyss',
      };
    default:
      return {
        skyTop: '#0d1110', skyMid: '#151f1b', skyHorizon: '#23312a',
        far: '#1b2621', mid: '#151e1a', near: '#101714',
        groundTop: '#141a17', groundBot: '#0c0f0e',
        orbColor: '#f3e5bf', accent: '#d4a853', mist: '#2b3d33', mode: 'mountain',
      };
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
        <path d="M0 194 L180 128 L310 194 L590 140 L840 192 L840 248 L0 248Z" fill={mid} />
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
        <path d="M0 194 L160 146 L270 186 L430 132 L540 184 L700 142 L840 192 L840 248 L0 248Z" fill={mid} />
        <path d="M0 196 L210 178 L420 192 L630 174 L840 192 L840 248 L0 248Z" fill={near} />
      </g>
    );
  }
  if (mode === 'ocean') {
    return (
      <g>
        <path d="M120 174 L148 112 L192 128 L236 92 L280 174 Z M540 178 L586 106 L628 130 L674 88 L718 178 Z" fill={far} />
        <path d="M0 162 Q105 144 210 162 T420 162 T630 162 T840 162 L840 248 L0 248Z" fill={mid} />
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
        <path d="M152 110 L210 162 L268 110 Z" fill={mid} />
        <ellipse cx="628" cy="88" rx="88" ry="18" fill={far} />
        <path d="M558 90 L628 156 L698 90 Z" fill={mid} />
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
        <path d="M420 18 L434 56 L414 94 L428 134" stroke="#f4f2ee" strokeOpacity="0.35" strokeWidth="0.9" fill="none" strokeLinecap="round" />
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
      <path d="M0 194 Q160 154 320 182 T640 174 T840 188 L840 248 L0 248Z" fill={mid} />
      <path d="M0 196 Q210 176 420 194 T840 188 L840 248 L0 248Z" fill={near} />
    </g>
  );
};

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
          fill="rgba(14,14,17,0.9)"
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
  const alive = enemies.filter((e) => e.hp > 0).slice(0, 3);
  const hasEnemies = alive.length > 0;
  const fxKey = actionFx?.id ?? 0;

  const enemyPositions: Array<{ enemy: NumericEnemy; x: number; y: number }> =
    alive.length === 1
      ? [{ enemy: alive[0], x: 634, y: 174 }]
      : alive.length === 2
        ? [
            { enemy: alive[0], x: 570, y: 178 },
            { enemy: alive[1], x: 716, y: 162 },
          ]
        : alive.map((e, i) => ({
            enemy: e,
            x: [522, 646, 756][i] ?? 646,
            y: i === 1 ? 156 : 178,
          }));

  const targetPos =
    enemyPositions.find((p) => p.enemy.uid === selectedEnemyUid) ?? enemyPositions[0] ?? { x: 634, y: 174 };
  const playerLunge = Boolean(actionFx && (actionFx.kind === 'attack' || (actionFx.kind === 'skill' && !actionFx.isSupport)));
  const enemyHit = Boolean(actionFx && (actionFx.kind === 'attack' || actionFx.kind === 'system' || (actionFx.kind === 'skill' && !actionFx.isSupport)));
  const enemyLunge = Boolean(actionFx?.subLabel && actionFx.kind !== 'dodge');
  const fxColor = actionFx?.color ?? '#d4a853';
  const heroStance = playerLunge ? 'attack' : actionFx?.kind === 'defend' ? 'defend' : enemyLunge && actionFx?.subLabel !== 'NÉ' ? 'hit' : 'idle';
  const projectileDx = Math.max(180, Math.round(targetPos.x - 214));

  return (
    <div className="relative overflow-hidden rounded-[12px] border border-[rgba(244,242,238,0.1)] bg-[#101114] shadow-inner">
      <svg
        viewBox="0 0 840 248"
        preserveAspectRatio="xMidYMax slice"
        className="block h-[132px] w-full select-none sm:aspect-[840/248] sm:h-auto sm:max-h-[240px]"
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
          <linearGradient id="stageMist" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.mist} stopOpacity="0" />
            <stop offset="55%" stopColor={pal.mist} stopOpacity="0.32" />
            <stop offset="100%" stopColor={pal.mist} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="stageGround" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={pal.groundTop} />
            <stop offset="100%" stopColor={pal.groundBot} />
          </linearGradient>
        </defs>

        {/* Atmospheric sky + celestial moon/sun */}
        <rect width="840" height="248" fill="url(#stageSky)" />
        <g fill="#f4f2ee">
          <circle cx="104" cy="34" r="1.2" opacity="0.45" />
          <circle cx="212" cy="52" r="1" opacity="0.32" />
          <circle cx="342" cy="28" r="1.3" opacity="0.38" />
          <circle cx="484" cy="40" r="1.1" opacity="0.3" />
          <circle cx="776" cy="46" r="1.2" opacity="0.4" />
        </g>
        <circle cx="672" cy="54" r="56" fill="url(#stageOrbHalo)" />
        <circle cx="672" cy="54" r="20" fill={pal.orbColor} fillOpacity="0.24" />
        <circle cx="672" cy="54" r="13" fill={pal.orbColor} fillOpacity="0.72" />

        {/* Multi-layer parallax horizon scenery */}
        <BiomeBackdrop pal={pal} />

        {/* Soft atmospheric mist band along horizon */}
        <rect y="148" width="840" height="58" fill="url(#stageMist)" />

        {/* Ground combat plane + perspective runic duel circle */}
        <rect y="192" width="840" height="56" fill="url(#stageGround)" />
        <line x1="0" y1="192" x2="840" y2="192" stroke="rgba(244,242,238,0.1)" strokeWidth="1" />
        <ellipse cx="420" cy="204" rx="310" ry="26" fill="none" stroke={pal.accent} strokeOpacity="0.12" strokeWidth="1.2" strokeDasharray="8 6" />

        {/* Player Figure (outer group holds position; inner group animates locally) */}
        <g transform="translate(186, 174)">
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
                    stroke="#7dd3fc"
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
                <rect x="-34" y="-110" width="68" height="132" fill="#3ea875" fillOpacity="0.18" className="act-beam-fade" />
                <ellipse cx="0" cy="-22" rx="30" ry="12" fill="none" stroke="#3ea875" strokeWidth="2.4" className="act-shockwave" />
                <ellipse cx="0" cy="-42" rx="22" ry="9" fill="none" stroke="#9ef7c8" strokeWidth="1.8" className="act-shockwave" />
              </g>
            )}
          </g>
        </g>

        {/* Idle Explore Scene */}
        {!hasEnemies && (
          <g key={`exp_${fxKey}`} transform="translate(634, 174)">
            <ExploreWaystone depthLabel={depthLabel} />
            {actionFx?.kind === 'explore' && (
              <>
                <circle cx="0" cy="-30" r="24" fill="none" stroke="#d4a853" strokeWidth="2.2" className="act-shockwave" />
                <circle cx="0" cy="-30" r="38" fill="none" stroke="#3ea875" strokeWidth="1.5" className="act-shockwave" />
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
                  stroke={actionFx.isCrit ? '#d4a853' : '#7dd3fc'}
                  strokeWidth={actionFx.isCrit ? 11 : 7}
                  strokeLinecap="round"
                  opacity="0.45"
                  className="act-slash-draw"
                />
                <path
                  d="M-52 -46 Q10 -8 44 40"
                  fill="none"
                  stroke={actionFx.isCrit ? '#fef08a' : '#f4f2ee'}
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
                <circle cx="212" cy="146" r="14" fill="none" stroke={fxColor} strokeWidth="2.2" className="act-shockwave" />
                <g transform="translate(214, 146)">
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
                <rect x={targetPos.x - 42} y="0" width="84" height="198" fill="#d4a853" fillOpacity="0.24" className="act-beam-fade" />
                <rect x={targetPos.x - 16} y="0" width="32" height="198" fill="#fef3c7" fillOpacity="0.32" className="act-beam-fade" />
                <circle cx="420" cy="138" r="38" fill="none" stroke="#d4a853" strokeWidth="3" className="act-shockwave" />
                <circle cx={targetPos.x} cy={targetPos.y - 24} r="28" fill="none" stroke="#fef08a" strokeWidth="2.4" className="act-shockwave" />
              </>
            )}

            {actionFx.kind === 'capture' && (
              <>
                <g transform="translate(214, 146)">
                  <g
                    className="act-projectile-fly"
                    style={{ '--fx-dx': `${projectileDx}px` } as React.CSSProperties}
                  >
                    <circle cx="0" cy="0" r="10" fill="#3ea875" stroke="#ffffff" strokeWidth="2" />
                    <circle cx="0" cy="0" r="4" fill="#d1fae5" />
                  </g>
                </g>
                <circle
                  cx={targetPos.x}
                  cy={targetPos.y - 24}
                  r="26"
                  fill="none"
                  stroke={actionFx.success ? '#3ea875' : '#dc4c4c'}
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
                    ? 186
                    : targetPos.x
                }
                y={
                  actionFx.kind === 'defend' || actionFx.kind === 'rest' || actionFx.isSupport
                    ? 78
                    : 64
                }
                text={actionFx.label}
                large={Boolean(actionFx.isCrit)}
                color={
                  actionFx.kind === 'rest' || actionFx.kind === 'defend' || actionFx.isSupport
                    ? '#3ea875'
                    : actionFx.isCrit
                      ? '#f0cb78'
                      : actionFx.success === false
                        ? '#b5b0a6'
                        : '#f4f2ee'
                }
              />
            )}

            {/* Secondary floating pill badge (enemy counter / dodge over player) */}
            {actionFx.subLabel && (
              <FloatingBadge
                x={186}
                y={46}
                text={actionFx.subLabel}
                color={actionFx.subLabel === 'NÉ' ? '#7dd3fc' : '#f87171'}
              />
            )}
          </g>
        )}
      </svg>
    </div>
  );
};
