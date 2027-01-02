import React from 'react';

interface ActivityIllustrationProps {
  kind: 'farming' | 'crafting' | 'fishing' | 'citadel' | 'pets';
  active?: boolean;
  phase?: 'idle' | 'waiting' | 'reeling';
  ownedCount?: number;
  readyCount?: number;
  onlineCount?: number;
  label?: string;
}

export const ActivityIllustration: React.FC<ActivityIllustrationProps> = ({
  kind,
  active = false,
  phase = 'idle',
  ownedCount = 0,
  readyCount = 0,
  onlineCount = 1,
  label,
}) => {
  return (
    <div className="relative h-20 w-full overflow-hidden rounded-[10px] border border-[rgba(244,242,238,0.08)] bg-[#101114]">
      {kind === 'farming' && (
        <svg viewBox="0 0 600 96" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="farmSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#121c18" />
              <stop offset="100%" stopColor="#0f1512" />
            </linearGradient>
          </defs>
          <rect width="600" height="96" fill="url(#farmSky)" />
          <circle cx="520" cy="24" r="14" fill="#d4a853" opacity="0.22" />
          <circle cx="520" cy="24" r="7" fill="#d4a853" opacity="0.55" />
          <path d="M0 58 Q150 42 300 54 T600 48 L600 96 L0 96 Z" fill="#18221c" />
          <path d="M0 68 Q180 58 360 66 T600 62 L600 96 L0 96 Z" fill="#1e2920" />
          {/* Terraced soil rows reflecting owned plots */}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const owned = i < ownedCount;
            const ready = i < readyCount;
            const x = 44 + i * 86;
            return (
              <g key={i} transform={`translate(${x}, 54)`}>
                <rect
                  x="0"
                  y="14"
                  width="68"
                  height="16"
                  rx="4"
                  fill={owned ? '#362a1d' : '#1b1d20'}
                  stroke={owned ? '#7a5a35' : 'rgba(244,242,238,0.1)'}
                  strokeWidth="1"
                  strokeDasharray={owned ? undefined : '4 3'}
                />
                {owned && (
                  <>
                    <path d="M18 14 Q18 2 10 0 M18 14 Q18 2 26 0" stroke={ready ? '#d4a853' : '#3ea875'} strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path d="M46 14 Q46 0 38 -2 M46 14 Q46 0 54 -2" stroke={ready ? '#f0cb78' : '#4ade80'} strokeWidth="2" fill="none" strokeLinecap="round" />
                    {ready && <circle cx="18" cy="-1" r="3" fill="#f0cb78" />}
                    {ready && <circle cx="46" cy="-3" r="3" fill="#f0cb78" />}
                  </>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {kind === 'crafting' && (
        <svg viewBox="0 0 600 96" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="600" height="96" fill="#14110f" />
          <ellipse cx="195" cy="78" rx="110" ry="18" fill="#d97736" opacity={active ? '0.26' : '0.12'} />
          <ellipse cx="420" cy="78" rx="95" ry="18" fill="#3ea875" opacity={active ? '0.26' : '0.12'} />
          {/* Anvil */}
          <g transform="translate(150, 42)">
            <path d="M8 22 H86 L96 14 H62 L52 4 H24 L14 14 H0 Z" fill="#2c2d33" stroke="#d4a853" strokeWidth="1.2" />
            <rect x="28" y="22" width="32" height="14" rx="2" fill="#222328" />
            <rect x="18" y="34" width="52" height="6" rx="2" fill="#191a1e" />
            <circle cx="44" cy="2" r="2.5" fill="#f59e0b" opacity="0.85" className={active ? 'animate-ping' : ''} />
            <circle cx="60" cy="-4" r="1.8" fill="#fde047" opacity="0.7" />
          </g>
          {/* Cauldron */}
          <g transform="translate(382, 34)">
            <path d="M10 18 C8 40 20 48 38 48 C56 48 68 40 66 18 Z" fill="#1e2420" stroke="#3ea875" strokeWidth="1.3" />
            <ellipse cx="38" cy="18" rx="28" ry="6" fill="#12211a" stroke="#3ea875" strokeWidth="1.2" />
            <ellipse cx="38" cy="18" rx="20" ry="3.5" fill="#3ea875" opacity="0.55" />
            <path d="M28 8 Q32 0 28 -4 M40 6 Q44 -2 40 -6 M50 10 Q53 2 50 -2" stroke="#7dd3fc" strokeWidth="1.4" fill="none" opacity="0.55" />
          </g>
        </svg>
      )}

      {kind === 'fishing' && (
        <svg viewBox="0 0 600 96" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="fishSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f1722" />
              <stop offset="100%" stopColor="#0c131c" />
            </linearGradient>
            <linearGradient id="fishWater" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#122b3e" />
              <stop offset="100%" stopColor="#0a1622" />
            </linearGradient>
          </defs>
          <rect width="600" height="50" fill="url(#fishSky)" />
          <rect y="50" width="600" height="46" fill="url(#fishWater)" />
          <circle cx="485" cy="24" r="14" fill="#7dd3fc" opacity="0.2" />
          <circle cx="485" cy="24" r="7" fill="#bae6fd" opacity="0.55" />
          {/* Fishing pier & rod */}
          <rect x="0" y="42" width="110" height="8" rx="2" fill="#4a3726" />
          <rect x="24" y="50" width="8" height="24" fill="#362719" />
          <rect x="86" y="50" width="8" height="26" fill="#362719" />
          <path d="M98 42 Q185 6 290 22" stroke="#d4a853" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <line x1="290" y1="22" x2="310" y2={phase === 'reeling' ? '48' : '58'} stroke="#cbd5e1" strokeWidth="1" opacity="0.7" />
          {/* Bobber & ripples */}
          <ellipse cx="310" cy="60" rx={phase === 'reeling' ? 28 : 18} ry="4" fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.6" className={phase !== 'idle' ? 'animate-pulse' : ''} />
          <ellipse cx="310" cy="60" rx={phase === 'reeling' ? 44 : 28} ry="6" fill="none" stroke="#38bdf8" strokeWidth="0.8" opacity="0.32" />
          <circle cx="310" cy={phase === 'reeling' ? '56' : '59'} r="4.5" fill={phase === 'reeling' ? '#f87171' : '#d4a853'} />
          <path d="M360 76 Q372 70 384 76 M384 76 L392 71 V81 Z" fill="#38bdf8" opacity="0.4" />
        </svg>
      )}

      {kind === 'citadel' && (
        <svg viewBox="0 0 600 96" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="600" height="96" fill="#121114" />
          <ellipse cx="300" cy="64" rx="190" ry="34" fill="#d4a853" opacity="0.1" />
          {/* Fortified walls & towers */}
          <path d="M0 96 V58 H115 V40 H155 V58 H225 V32 H255 V20 H345 V32 H375 V58 H445 V40 H485 V58 H600 V96 Z" fill="#1c1d22" stroke="rgba(212,168,83,0.28)" strokeWidth="1.2" />
          <path d="M276 96 V64 A24 24 0 0 1 324 64 V96 Z" fill="#0e0e11" stroke="#d4a853" strokeWidth="1.2" />
          {/* Warm lanterns */}
          {[140, 240, 360, 460].map((lx) => (
            <g key={lx}>
              <circle cx={lx} cy="56" r="6" fill="#d4a853" opacity="0.24" />
              <circle cx={lx} cy="56" r="2.2" fill="#f0cb78" />
            </g>
          ))}
          {/* Live player silhouettes in plaza */}
          {Array.from({ length: Math.min(7, Math.max(1, onlineCount)) }).map((_, idx) => {
            const px = 210 + idx * 30;
            return (
              <g key={idx} transform={`translate(${px}, 76)`}>
                <circle cx="0" cy="-10" r="3.5" fill={idx === 0 ? '#d4a853' : '#3ea875'} />
                <path d="M-5 8 V-4 A5 5 0 0 1 5 -4 V8 Z" fill={idx === 0 ? '#d4a853' : '#3ea875'} opacity="0.8" />
              </g>
            );
          })}
        </svg>
      )}

      {kind === 'pets' && (
        <svg viewBox="0 0 600 96" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="600" height="96" fill="#11141a" />
          <ellipse cx="300" cy="70" rx="180" ry="26" fill="#38bdf8" opacity="0.1" />
          <path d="M0 72 Q200 58 400 70 T600 66 V96 H0 Z" fill="#182028" />
        </svg>
      )}

      {label && (
        <div className="pointer-events-none absolute left-3 top-2.5 rounded-[6px] border border-[rgba(244,242,238,0.1)] bg-[#0f0f11]/80 px-2 py-0.5 text-[11px] font-medium text-[#e0dbd2] backdrop-blur-sm">
          {label}
        </div>
      )}
    </div>
  );
};
