import React, { useEffect, useState } from 'react';
import type { NumericEnemy } from '../../../shared/numericCombat';
import type { CharacterAvatar, ZoneId } from '../../../shared/types';
import { LandscapeScene, type LandscapeMode } from './Landscape';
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

function getLandscapeMode(zoneId: ZoneId): LandscapeMode {
  switch (zoneId) {
    case 'volcano':
      return 'volcano';
    case 'glacier':
      return 'glacier';
    case 'deep_ocean':
      return 'ocean';
    case 'heaven_realm':
    case 'sky_islands':
      return 'sky';
    case 'urban_ruins':
    case 'desert_waste':
      return 'ruins';
    case 'demon_realm':
    case 'ghost_nether':
    case 'chaos_abyss':
    case 'poison_swamp':
      return 'abyss';
    default:
      return 'mountain';
  }
}

const NARROW_QUERY = '(max-width: 639px)';
function useNarrowScreen(): boolean {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(NARROW_QUERY);
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return narrow;
}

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
          fill="#fffdf4"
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
  const narrow = useNarrowScreen();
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
  const fxColor = actionFx?.color ?? '#e0a21c';
  const heroStance = playerLunge ? 'attack' : actionFx?.kind === 'defend' ? 'defend' : enemyLunge && actionFx?.subLabel !== 'NÉ' ? 'hit' : 'idle';
  const projectileDx = Math.max(180, Math.round(targetPos.x - 214));

  return (
    <svg
      viewBox="0 0 1000 300"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 block h-full w-full select-none"
      role="img"
      aria-label={hasEnemies ? 'Cảnh giao tranh' : 'Cảnh khám phá'}
    >
      <LandscapeScene mode={getLandscapeMode(zoneId)} uid="stage" />
      {/* Nhân vật đứng trong vùng giữa để không bị cắt trên màn hình hẹp */}
      <g transform={narrow ? 'translate(147 91) scale(0.75)' : 'translate(118 62) scale(0.9)'}>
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
                    stroke="#c9362b"
                    strokeWidth="1.4"
                    opacity="0.8"
                  />
                </g>
              </g>
            )}

            {/* Rest / Support healing light pillar */}
            {(actionFx?.kind === 'rest' || (actionFx?.kind === 'skill' && actionFx.isSupport)) && (
              <g>
                <rect x="-34" y="-110" width="68" height="132" fill="#1a7d5c" fillOpacity="0.18" className="act-beam-fade" />
                <ellipse cx="0" cy="-22" rx="30" ry="12" fill="none" stroke="#1a7d5c" strokeWidth="2.4" className="act-shockwave" />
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
                <circle cx="0" cy="-30" r="24" fill="none" stroke="#e0a21c" strokeWidth="2.2" className="act-shockwave" />
                <circle cx="0" cy="-30" r="38" fill="none" stroke="#1a7d5c" strokeWidth="1.5" className="act-shockwave" />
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
                  stroke={actionFx.isCrit ? '#e0a21c' : '#7dd3fc'}
                  strokeWidth={actionFx.isCrit ? 13 : 8}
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
                <rect x={targetPos.x - 42} y="0" width="84" height="198" fill="#e0a21c" fillOpacity="0.24" className="act-beam-fade" />
                <rect x={targetPos.x - 16} y="0" width="32" height="198" fill="#fef3c7" fillOpacity="0.32" className="act-beam-fade" />
                <circle cx="420" cy="138" r="38" fill="none" stroke="#e0a21c" strokeWidth="3" className="act-shockwave" />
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
                    <circle cx="0" cy="0" r="10" fill="#1a7d5c" stroke="#ffffff" strokeWidth="2" />
                    <circle cx="0" cy="0" r="4" fill="#d1fae5" />
                  </g>
                </g>
                <circle
                  cx={targetPos.x}
                  cy={targetPos.y - 24}
                  r="26"
                  fill="none"
                  stroke={actionFx.success ? '#1a7d5c' : '#dc4c4c'}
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
                    ? '#1a7d5c'
                    : actionFx.isCrit
                      ? '#c9362b'
                      : actionFx.success === false
                        ? '#577279'
                        : '#12303a'
                }
              />
            )}

            {/* Secondary floating pill badge (enemy counter / dodge over player) */}
            {actionFx.subLabel && (
              <FloatingBadge
                x={186}
                y={46}
                text={actionFx.subLabel}
                color={actionFx.subLabel === 'NÉ' ? '#17608f' : '#c9362b'}
              />
            )}
          </g>
        )}
      </g>
    </svg>
  );
};
