import React from 'react';
import type { NumericEnemy } from '../../../shared/numericCombat';
import type { CharacterAvatar, ZoneId } from '../../../shared/types';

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

function getBiomePalette(zoneId: ZoneId): { sky: string; far: string; near: string; ground: string; mode: 'mountain' | 'ruins' | 'volcano' | 'glacier' | 'ocean' | 'sky' | 'abyss' } {
  switch (zoneId) {
    case 'volcano':
      return { sky: '#18100f', far: '#2c1916', near: '#211311', ground: '#160d0c', mode: 'volcano' };
    case 'glacier':
      return { sky: '#10161d', far: '#1c2a38', near: '#16212c', ground: '#101820', mode: 'glacier' };
    case 'deep_ocean':
      return { sky: '#0e161c', far: '#152734', near: '#11202b', ground: '#0d1821', mode: 'ocean' };
    case 'heaven_realm':
    case 'sky_islands':
      return { sky: '#14151c', far: '#252635', near: '#1d1e29', ground: '#13141a', mode: 'sky' };
    case 'urban_ruins':
    case 'desert_waste':
      return { sky: '#161411', far: '#28231c', near: '#1e1a15', ground: '#14110e', mode: 'ruins' };
    case 'demon_realm':
    case 'ghost_nether':
    case 'chaos_abyss':
    case 'poison_swamp':
      return { sky: '#141016', far: '#241a28', near: '#1c141f', ground: '#120d14', mode: 'abyss' };
    default:
      return { sky: '#121413', far: '#1d2420', near: '#171d19', ground: '#111412', mode: 'mountain' };
  }
}

const BiomeBackdrop: React.FC<{ mode: ReturnType<typeof getBiomePalette>['mode']; far: string; near: string }> = ({
  mode,
  far,
  near,
}) => {
  if (mode === 'ruins') {
    return (
      <g>
        <path d="M0 112 L28 112 L28 66 L54 66 L54 112 L96 112 L96 50 L122 50 L122 72 L144 72 L144 112 L240 112 L240 78 L278 62 L302 78 L302 112 L420 112 L420 44 L448 44 L448 112 L512 112 L512 68 L546 68 L546 112 L640 112 L640 144 L0 144Z" fill={far} />
        <path d="M0 118 Q160 108 320 118 T640 116 L640 144 L0 144Z" fill={near} />
      </g>
    );
  }
  if (mode === 'volcano') {
    return (
      <g>
        <path d="M0 118 L108 60 L146 60 L218 118 L314 118 L384 42 L432 42 L514 118 L586 78 L640 112 L640 144 L0 144Z" fill={far} />
        <path d="M388 42 Q408 52 428 42" stroke="#d97736" strokeWidth="2.5" strokeOpacity="0.6" fill="none" />
        <path d="M0 118 Q180 106 360 118 T640 114 L640 144 L0 144Z" fill={near} />
      </g>
    );
  }
  if (mode === 'glacier') {
    return (
      <g>
        <path d="M0 118 L66 56 L104 92 L170 40 L226 112 L304 68 L350 98 L442 34 L496 98 L560 54 L640 110 L640 144 L0 144Z" fill={far} />
        <path d="M0 120 L160 108 L330 118 L490 106 L640 118 L640 144 L0 144Z" fill={near} />
      </g>
    );
  }
  if (mode === 'ocean') {
    return (
      <g>
        <path d="M0 98 Q80 86 160 98 T320 98 T480 98 T640 98 L640 144 L0 144Z" fill={far} />
        <path d="M0 114 Q60 104 120 114 T240 114 T360 114 T480 114 T640 114 L640 144 L0 144Z" fill={near} />
      </g>
    );
  }
  if (mode === 'sky') {
    return (
      <g>
        <ellipse cx="170" cy="64" rx="52" ry="12" fill={far} />
        <path d="M128 66 L170 96 L212 66Z" fill={near} />
        <ellipse cx="470" cy="54" rx="64" ry="14" fill={far} />
        <path d="M418 56 L470 94 L522 56Z" fill={near} />
        <path d="M0 118 Q180 106 360 118 T640 112 L640 144 L0 144Z" fill={near} />
      </g>
    );
  }
  return (
    <g>
      <path d="M0 118 L92 64 L168 98 L266 48 L368 104 L468 58 L560 96 L640 72 L640 144 L0 144Z" fill={far} />
      <path d="M0 118 Q160 102 320 118 T640 112 L640 144 L0 144Z" fill={near} />
    </g>
  );
};

const EnemySilhouette: React.FC<{ enemy: NumericEnemy; x: number; y: number; selected: boolean; hitAnim: boolean }> = ({
  enemy,
  x,
  y,
  selected,
  hitAnim,
}) => {
  const scale = enemy.isBoss ? 1.24 : enemy.isElite ? 1.04 : 0.88;
  const hpPct = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g className={hitAnim ? 'act-hit-shake' : ''}>
        {/* Ground selection ring */}
        <ellipse
          cx="0"
          cy="18"
          rx={28 * scale}
          ry={7 * scale}
          fill="rgba(0,0,0,0.45)"
          stroke={selected ? '#d4a853' : 'rgba(244,242,238,0.14)'}
          strokeWidth={selected ? 1.8 : 1}
        />
        <g transform={`scale(${scale})`}>
          {enemy.isBoss ? (
            <>
              {/* Horned boss silhouette */}
              <path d="M-22 -28 L-30 -44 L-12 -34 M22 -28 L30 -44 L12 -34" stroke={enemy.color} strokeWidth="4" strokeLinecap="round" fill="none" />
              <path d="M-24 12 L-28 -14 L-14 -32 L14 -32 L28 -14 L24 12 L12 18 L-12 18 Z" fill={enemy.color} fillOpacity="0.26" stroke={enemy.color} strokeWidth="2" />
              <circle cx="-8" cy="-14" r="3" fill="#f4f2ee" />
              <circle cx="8" cy="-14" r="3" fill="#f4f2ee" />
              <path d="M-10 -2 L10 -2" stroke="#f4f2ee" strokeWidth="1.6" strokeLinecap="round" />
            </>
          ) : enemy.isElite ? (
            <>
              {/* Spiked elite silhouette */}
              <path d="M0 -38 L9 -24 L24 -20 L20 12 L-20 12 L-24 -20 L-9 -24 Z" fill={enemy.color} fillOpacity="0.26" stroke={enemy.color} strokeWidth="2" />
              <circle cx="-7" cy="-10" r="2.6" fill="#f4f2ee" />
              <circle cx="7" cy="-10" r="2.6" fill="#f4f2ee" />
            </>
          ) : (
            <>
              {/* Standard creature silhouette */}
              <path d="M-18 12 Q-22 -18 0 -24 Q22 -18 18 12 Z" fill={enemy.color} fillOpacity="0.28" stroke={enemy.color} strokeWidth="1.8" />
              <circle cx="-6" cy="-5" r="2.2" fill="#f4f2ee" />
              <circle cx="6" cy="-5" r="2.2" fill="#f4f2ee" />
            </>
          )}
        </g>
        {/* Tiny crisp HP bar under feet */}
        <rect x={-26} y={26} width={52} height={4} rx={2} fill="#0f0f11" stroke="rgba(244,242,238,0.12)" strokeWidth="0.6" />
        <rect x={-26} y={26} width={52 * hpPct} height={4} rx={2} fill="#dc4c4c" />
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
      ? [{ enemy: alive[0], x: 472, y: 92 }]
      : alive.length === 2
        ? [
            { enemy: alive[0], x: 432, y: 96 },
            { enemy: alive[1], x: 528, y: 86 },
          ]
        : alive.map((e, i) => ({
            enemy: e,
            x: 396 + i * 78,
            y: i === 1 ? 82 : 98,
          }));

  const targetPos = enemyPositions.find((p) => p.enemy.uid === selectedEnemyUid) ?? enemyPositions[0] ?? { x: 472, y: 92 };
  const playerLunge = actionFx && (actionFx.kind === 'attack' || (actionFx.kind === 'skill' && !actionFx.isSupport));
  const enemyHit = Boolean(actionFx && (actionFx.kind === 'attack' || actionFx.kind === 'system' || (actionFx.kind === 'skill' && !actionFx.isSupport)));
  const enemyLunge = Boolean(actionFx?.subLabel && actionFx.kind !== 'dodge');
  const fxColor = actionFx?.color ?? '#d4a853';

  return (
    <div className="relative overflow-hidden rounded-[12px] border border-[rgba(244,242,238,0.08)] bg-[#121214]">
      <svg
        viewBox="0 0 640 144"
        className="block w-full h-[132px] sm:h-[148px]"
        role="img"
        aria-label={hasEnemies ? 'Minh họa giao tranh' : 'Minh họa khám phá'}
      >
        <rect width="640" height="144" fill={pal.sky} />
        <circle cx="520" cy="34" r="16" fill="rgba(212,168,83,0.14)" />
        <circle cx="520" cy="34" r="10" fill="rgba(244,242,238,0.2)" />
        <BiomeBackdrop mode={pal.mode} far={pal.far} near={pal.near} />
        <rect y="114" width="640" height="30" fill={pal.ground} />
        <line x1="0" y1="114" x2="640" y2="114" stroke="rgba(244,242,238,0.06)" strokeWidth="1" />

        {/* Player Figure (outer group holds position; inner animates locally) */}
        <g transform="translate(152, 92)">
          <g key={`p_${fxKey}`} className={playerLunge ? 'act-lunge-right' : enemyLunge && actionFx?.subLabel !== 'NÉ' ? 'act-hit-shake' : ''}>
          <ellipse cx="0" cy="18" rx="22" ry="6" fill="rgba(0,0,0,0.48)" stroke="rgba(212,168,83,0.35)" strokeWidth="1" />
          {/* Cloak & body */}
          <path d="M-14 14 L-10 -12 L0 -18 L10 -12 L14 14 Z" fill={avatar.cloakColor || '#3b82f6'} fillOpacity="0.88" stroke={avatar.trimColor || '#d4a853'} strokeWidth="1.2" />
          {/* Head / hood */}
          <circle cx="0" cy="-24" r="8" fill="#1e1e22" stroke={avatar.trimColor || '#d4a853'} strokeWidth="1.4" />
          {/* Weapon blade */}
          <line x1="12" y1="-4" x2="36" y2="-22" stroke="#f4f2ee" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="10" y1="-9" x2="18" y2="-1" stroke="#d4a853" strokeWidth="2.4" strokeLinecap="round" />

          {/* Orbiting active pet sparks */}
          {Array.from({ length: Math.min(3, activePetsCount) }).map((_, i) => (
            <circle
              key={i}
              cx={-34 + i * 10}
              cy={-28 + (i % 2) * 10}
              r="4"
              fill="#3ea875"
              fillOpacity="0.85"
              className="act-idle-float"
              style={{ animationDelay: `${i * 0.45}s` }}
            />
          ))}

          {/* Guard barrier */}
          {actionFx?.kind === 'defend' && (
            <path
              d="M24 -34 Q42 -6 24 20"
              fill="none"
              stroke="#5b9bd5"
              strokeWidth="3.5"
              strokeLinecap="round"
              className="act-shield-pulse"
            />
          )}

          {/* Support / Rest aura ring */}
          {(actionFx?.kind === 'rest' || (actionFx?.kind === 'skill' && actionFx.isSupport)) && (
            <circle
              cx="0"
              cy="-6"
              r="18"
              fill="none"
              stroke="#3ea875"
              strokeWidth="2.2"
              className="act-shockwave"
            />
          )}
          </g>
        </g>

        {/* Idle Explore Scene */}
        {!hasEnemies && (
          <g key={`exp_${fxKey}`} transform="translate(472, 92)">
            <ellipse cx="0" cy="18" rx="34" ry="8" fill="rgba(0,0,0,0.3)" stroke="rgba(212,168,83,0.28)" strokeWidth="1" strokeDasharray="4 4" />
            <path d="M-8 16 L-8 -24 M-8 -24 L18 -14 L-8 -4 Z" fill="rgba(212,168,83,0.35)" stroke="#d4a853" strokeWidth="1.5" strokeLinejoin="round" />
            {depthLabel && (
              <text x="0" y="34" textAnchor="middle" fill="#b5b0a6" fontSize="11" fontWeight="500">
                {depthLabel}
              </text>
            )}
            {actionFx?.kind === 'explore' && (
              <>
                <circle cx="0" cy="-6" r="14" fill="none" stroke="#d4a853" strokeWidth="2" className="act-shockwave" />
                <circle cx="0" cy="-6" r="24" fill="none" stroke="#3ea875" strokeWidth="1.4" className="act-shockwave" />
              </>
            )}
          </g>
        )}

        {/* Active Enemy Figures */}
        {enemyPositions.map((p) => (
          <EnemySilhouette
            key={`${p.enemy.uid}_${fxKey}`}
            enemy={p.enemy}
            x={p.x}
            y={p.y}
            selected={p.enemy.uid === (selectedEnemyUid ?? alive[0]?.uid)}
            hitAnim={enemyHit && (actionFx?.kind === 'system' || p.enemy.uid === targetPos.enemy.uid)}
          />
        ))}

        {/* Action VFX Overlay */}
        {actionFx && (
          <g key={`fx_${fxKey}`}>
            {actionFx.kind === 'attack' && (
              <path
                d={`M${targetPos.x - 28} ${targetPos.y - 32} Q${targetPos.x + 10} ${targetPos.y - 4} ${targetPos.x + 26} ${targetPos.y + 20}`}
                fill="none"
                stroke={actionFx.isCrit ? '#d4a853' : '#f4f2ee'}
                strokeWidth={actionFx.isCrit ? 4.5 : 3}
                strokeLinecap="round"
                className="act-slash-draw"
              />
            )}

            {actionFx.kind === 'skill' && !actionFx.isSupport && (
              <>
                <circle cx="176" cy="74" r="7" fill={fxColor} className="act-projectile-fly" />
                <circle cx={targetPos.x} cy={targetPos.y - 8} r="14" fill="none" stroke={fxColor} strokeWidth="2.6" className="act-shockwave" />
              </>
            )}

            {actionFx.kind === 'system' && (
              <>
                <circle cx="320" cy="76" r="28" fill="none" stroke="#d4a853" strokeWidth="2.8" className="act-shockwave" />
                <circle cx={targetPos.x} cy={targetPos.y - 6} r="18" fill="none" stroke="#f4f2ee" strokeWidth="2" className="act-shockwave" />
              </>
            )}

            {actionFx.kind === 'capture' && (
              <>
                <circle cx="176" cy="74" r="8" fill="#3ea875" stroke="#f4f2ee" strokeWidth="1.5" className="act-projectile-fly" />
                <circle cx={targetPos.x} cy={targetPos.y - 6} r="18" fill="none" stroke={actionFx.success ? '#3ea875' : '#dc4c4c'} strokeWidth="2.4" className="act-shockwave" />
              </>
            )}

            {/* Primary floating text */}
            {actionFx.label && (
              <text
                x={
                  actionFx.kind === 'defend' || actionFx.kind === 'rest' || actionFx.isSupport
                    ? 152
                    : targetPos.x
                }
                y={
                  actionFx.kind === 'defend' || actionFx.kind === 'rest' || actionFx.isSupport
                    ? 46
                    : 48
                }
                textAnchor="middle"
                fontSize={actionFx.isCrit ? '15' : '13'}
                fontWeight="700"
                fill={
                  actionFx.kind === 'rest' || actionFx.kind === 'defend' || actionFx.isSupport
                    ? '#3ea875'
                    : actionFx.isCrit
                      ? '#d4a853'
                      : actionFx.success === false
                        ? '#b5b0a6'
                        : '#f4f2ee'
                }
                className="act-float-pop"
              >
                {actionFx.label}
              </text>
            )}

            {/* Secondary floating text (enemy counter / dodge over player) */}
            {actionFx.subLabel && (
              <text
                x="152"
                y="34"
                textAnchor="middle"
                fontSize="12"
                fontWeight="600"
                fill={actionFx.subLabel === 'NÉ' ? '#7dd3fc' : '#dc4c4c'}
                className="act-float-pop"
              >
                {actionFx.subLabel}
              </text>
            )}
          </g>
        )}
      </svg>
    </div>
  );
};
