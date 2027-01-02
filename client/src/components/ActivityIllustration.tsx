import React from 'react';
import { LandscapeScene, Pavilion, Pine, type LandscapeMode } from './Landscape';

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
  const uid = React.useId().replace(/:/g, '');
  const mode: LandscapeMode = kind === 'fishing' ? 'ocean' : kind === 'pets' ? 'sky' : 'mountain';

  return (
    <div className="relative h-32 w-full sm:h-44 overflow-hidden rounded-md bg-azure-wash">
      <svg viewBox="0 0 600 120" className="h-full w-full" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {kind === 'crafting' ? (
          <g>
            {/* Xưởng rèn: tường gỗ, lò lửa, đe và đỉnh luyện đan */}
            <rect x="-300" width="1200" height="92" fill="#f3dca9" />
            <path d="M-300 22H900M-300 52H900" stroke="#dcb874" strokeWidth="2" />
            <rect x="-300" y="88" width="1200" height="60" fill="#b98551" />
            <path d="M36 92V44c0-22 16-32 38-32s38 10 38 32v48Z" fill="#8a4a35" />
            <path d="M50 92V54c0-14 10-22 24-22s24 8 24 22v38Z" fill="#3a1f1a" />
            <path d="M74 90c-20 0-22-20-10-32 2 8 7 8 7 0 0-8 4-12 8-16 0 12 17 18 15 34-1 9-8 14-20 14Z" fill={active ? '#f0662f' : '#d8452f'} />
            <path d="M75 90c-10 0-11-10-4-17 2 5 6 2 6-4 7 6 9 21-2 21Z" fill="#ffd45e" />
            <g transform="translate(196 50)">
              <path d="M8 20h86l12-11H68L58 0H26L15 10H0Z" fill="#35535c" />
              <path d="M30 20h32v14H30zM18 34h56v10H18z" fill="#12303a" />
              <path d="M70 2 116-20" stroke="#8a5a33" strokeWidth="5" strokeLinecap="round" />
              <rect x="58" y="-10" width="24" height="13" rx="2" fill="#4f6b73" transform="rotate(-26 70 -4)" />
            </g>
            <g transform="translate(400 30)">
              <path d="M6 20C2 46 16 58 40 58s38-12 34-38Z" fill="#1a7d5c" />
              <ellipse cx="40" cy="20" rx="36" ry="8" fill="#11694b" />
              <ellipse cx="40" cy="20" rx="27" ry="5" fill="#8fe0b4" />
              <path d="M14 52 8 68M40 58v10M66 52l6 16" stroke="#11694b" strokeWidth="6" strokeLinecap="round" />
              <path d="M8 30h64" stroke="#f0b429" strokeWidth="3" />
              <path d="M28 8q6-8 0-16M42 6q6-9 0-18M56 8q5-7 0-14" stroke="#fffdf4" strokeWidth="3" fill="none" strokeLinecap="round" />
            </g>
            <g fill="#c9362b"><rect x="512" y="66" width="22" height="24" rx="4" /><rect x="542" y="58" width="18" height="32" rx="4" fill="#17608f" /></g>
            <rect x="502" y="88" width="72" height="5" fill="#7d522f" />
          </g>
        ) : (
          <g transform="translate(0 -70) scale(0.6)">
            <LandscapeScene mode={mode} uid={uid} figures={false} />
          </g>
        )}

        {kind === 'farming' &&
          [0, 1, 2, 3, 4, 5].map((i) => {
            const owned = i < ownedCount;
            const ready = i < readyCount;
            return (
              <g key={i} transform={`translate(${74 + i * 80} 84)`}>
                <path d="M8 0h56l8 22H0Z" fill={owned ? '#8a5a33' : '#b7d6a8'} stroke={owned ? '#5d3a1f' : '#6fa578'} strokeWidth="1.4" strokeDasharray={owned ? undefined : '5 4'} />
                {owned && (
                  <g stroke={ready ? '#d79a12' : '#11694b'} strokeWidth="2.6" fill="none" strokeLinecap="round">
                    <path d="M20 12q0-12-8-15M20 12q0-12 8-15M50 12q0-12-8-15M50 12q0-12 8-15" />
                    {ready && <path d="M12-4h.1M28-4h.1M42-4h.1M58-4h.1" strokeWidth="7" stroke="#f0b429" />}
                  </g>
                )}
              </g>
            );
          })}

        {kind === 'fishing' && (
          <g>
            <path d="M-300 76H150v8H-300Z" fill="#a9733f" />
            <path d="M40 84v40M118 84v40" stroke="#7d522f" strokeWidth="7" />
            <path d="M128 76 262 22" stroke="#5d3a1f" strokeWidth="3.4" strokeLinecap="round" />
            <path d={`M262 22 Q292 50 300 ${phase === 'reeling' ? 84 : 90}`} stroke="#fffdf4" strokeWidth="1.4" fill="none" />
            <g fill="none" stroke="#fffdf4" strokeWidth="2">
              <ellipse cx="300" cy="94" rx={phase === 'reeling' ? 26 : 16} ry="4" />
              <ellipse cx="300" cy="94" rx={phase === 'reeling' ? 42 : 27} ry="7" strokeOpacity="0.55" />
            </g>
            <circle cx="300" cy={phase === 'reeling' ? 88 : 91} r="5.5" fill="#c9362b" />
            <path d="M294 91h12" stroke="#fffdf4" strokeWidth="2" />
            <path d="M388 106q14-9 28 0-14 9-28 0Zm28 0 10-6v12Z" fill="#0f5d78" fillOpacity="0.6" />
          </g>
        )}

        {kind === 'citadel' && (
          <g>
            <Pavilion x={300} y={62} s={0.72} />
            <Pavilion x={196} y={74} s={0.42} />
            <Pavilion x={404} y={74} s={0.42} />
            <path d="M96 112V76h10v-7h12v7h12v-7h12v7h12v-7h12v7h92v-9h12v-7h12v7h12v-7h12v7h12v-7h12v7h12v9h92v-7h12v7h12v-7h12v7h12v-7h12v7h10v36Z" fill="#f4e6c1" stroke="#c6a870" strokeWidth="1.4" />
            <path d="M278 112V92a22 22 0 0 1 44 0v20Z" fill="#a92a20" />
            <path d="M300 71v41M288 92h.1M312 92h.1" stroke="#f0b429" strokeWidth="2.4" strokeLinecap="round" />
            {[150, 232, 368, 450].map((x) => (
              <g key={x}><path d={`M${x} 82v6`} stroke="#7d522f" strokeWidth="1.6" /><ellipse cx={x} cy="93" rx="5" ry="6" fill="#d8452f" /></g>
            ))}
            {Array.from({ length: Math.min(7, Math.max(1, onlineCount)) }).map((_, i) => (
              <g key={i} transform={`translate(${222 + i * 26} 112)`}>
                <circle cy="-13" r="3.6" fill="#f6dfc6" />
                <path d="M-5 3V-5a5 5 0 0 1 10 0v8Z" fill={i === 0 ? '#c9362b' : '#17608f'} />
              </g>
            ))}
            <Pine x={66} y={112} s={0.7} leaf="#1c6b58" />
            <Pine x={520} y={112} s={0.8} leaf="#1c6b58" />
          </g>
        )}

        {kind === 'pets' && (
          <g>
            {/* Hồ ly nằm canh và linh tước */}
            <g transform="translate(286 74)">
              <path d="M44 24C78 26 84 2 66-10c2 14-10 16-24 18Z" fill="#e2703a" />
              <path d="M66-10c8 6 10 16 4 24 0-10-2-16-4-24Z" fill="#fffdf4" />
              <path d="M-4 30C-4 8 14 0 32 6c14 4 20 14 18 24Z" fill="#e2703a" />
              <path d="M-16-10-14-26-4-16h10l10-10 2 16c2 12-8 20-17 20s-18-8-17-20Z" fill="#e2703a" />
              <path d="M-12-2c4 0 8 2 11 6 3-4 7-6 11-6-2 8-6 12-11 12S-11 6-12-2Z" fill="#fffdf4" />
              <path d="M-9-6h.1M7-6h.1" stroke="#12303a" strokeWidth="4" strokeLinecap="round" />
              <circle cx="-1" cy="5" r="2" fill="#12303a" />
            </g>
            <g transform="translate(408 52)">
              <path d="M0 0C10-16 30-14 34 0c8 2 12 0 18-6-2 14-14 20-28 18C12 14 2 10 0 0Z" fill="#17608f" />
              <path d="M10 0c8-4 16 0 20 8-10 4-18 0-20-8Z" fill="#57b3e6" />
              <path d="M0 0-9 3l10 3Z" fill="#f0b429" /><circle cx="7" cy="-3" r="1.8" fill="#fffdf4" />
            </g>
          </g>
        )}
      </svg>

      {label && (
        <div className="pointer-events-none absolute left-3 top-3 max-w-[calc(100%-1.5rem)] truncate rounded-sm bg-panel px-2.5 py-1 text-xs font-semibold text-ink">
          {label}
        </div>
      )}
    </div>
  );
};
