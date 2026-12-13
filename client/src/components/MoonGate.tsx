import { memo } from 'react';

const STARS = Array.from({ length: 120 }, (_, i) => {
  const cx = ((i * 173 + 41) % 1580) + 10;
  const cy = ((i * i * 19 + i * 37) % 440) + 12;
  const r = i % 7 === 0 ? 1.35 : i % 3 === 0 ? 0.95 : 0.6;
  const gold = i % 9 === 0;
  const opacity = 0.25 + ((i * 29) % 55) / 100;
  return { cx, cy, r, gold, opacity };
});

const ASTROLABE_RUNES = [45, 135, 225, 315];

const PETALS: Array<[number, number, number, number, boolean]> = [
  [210, 420, -24, 0.9, false],
  [284, 368, 18, 0.75, true],
  [355, 462, -12, 1.05, false],
  [412, 318, 34, 0.7, false],
  [478, 514, -36, 0.85, true],
  [642, 346, 22, 0.8, false],
  [694, 438, -18, 1.0, true],
  [758, 294, 42, 0.75, false],
  [820, 488, -28, 0.95, false],
  [892, 382, 15, 0.7, true],
  [954, 540, -14, 0.85, false],
  [1048, 430, 26, 0.7, false],
];

const RIDGE_FAR =
  'M0 440L110 385L210 420L325 352L430 412L540 368L650 422L775 344L895 408L1025 362L1160 418L1300 356L1445 404L1600 350V1000H0Z';

const RIDGE_MID =
  'M0 530L95 478L195 524L310 456L415 512L495 554L635 558L740 486L870 534L1010 468L1145 526L1285 480L1435 538L1600 476V1000H0Z';

const RIDGE_NEAR_LEFT =
  'M0 580L120 628L230 668L360 726L475 796L565 868L635 1000H0Z';

const RIDGE_NEAR_RIGHT =
  'M1600 540L1440 604L1290 658L1140 724L980 792L855 882L760 1000H1600Z';

function SpireTower({
  x,
  y,
  scale = 1,
}: {
  x: number;
  y: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* Roof finial & spire */}
      <path d="M0 -68L3.5 -24H-3.5Z" fill="#181411" stroke="#d4a853" strokeWidth="0.7" strokeOpacity="0.65" />
      <circle cx="0" cy="-71" r="2.2" fill="#d4a853" opacity="0.8" />
      {/* Upper bellfry */}
      <path d="M-24 -24Q0 -38 24 -24L18 -14H-18Z" fill="#1a1612" stroke="#d4a853" strokeWidth="0.8" strokeOpacity="0.55" />
      <rect x="-14" y="-14" width="28" height="30" fill="#15120f" />
      <rect x="-6" y="-8" width="4" height="12" rx="2" fill="#e5b968" opacity="0.82" />
      <rect x="2" y="-8" width="4" height="12" rx="2" fill="#e5b968" opacity="0.82" />
      {/* Main eave & body */}
      <path d="M-34 16Q0 -2 34 16L25 26H-25Z" fill="#1c1814" stroke="#d4a853" strokeWidth="0.9" strokeOpacity="0.55" />
      <rect x="-21" y="26" width="42" height="44" fill="#14110e" />
      {[-12, 0, 12].map((dx) => (
        <rect
          key={dx}
          x={dx - 2.5}
          y="36"
          width="5"
          height="13"
          rx="2.5"
          fill="#e5b968"
          opacity={dx === 0 ? 0.88 : 0.65}
        />
      ))}
    </g>
  );
}

export const MoonGate = memo(function MoonGate() {
  return (
    <svg
      className="moon-gate"
      viewBox="0 0 1600 1000"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="grimoire-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0a090b" />
          <stop offset="42%" stopColor="#141216" />
          <stop offset="72%" stopColor="#211b17" />
          <stop offset="100%" stopColor="#12100e" />
        </linearGradient>

        <radialGradient id="moon-aura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#efe9de" stopOpacity="0.22" />
          <stop offset="38%" stopColor="#d4a853" stopOpacity="0.1" />
          <stop offset="72%" stopColor="#d4a853" stopOpacity="0.03" />
          <stop offset="100%" stopColor="#12100e" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="moon-disc" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stopColor="#f5efe2" />
          <stop offset="60%" stopColor="#e4d6bb" />
          <stop offset="100%" stopColor="#c9ae7d" />
        </linearGradient>

        <linearGradient id="valley-mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2c241d" stopOpacity="0" />
          <stop offset="45%" stopColor="#2c241d" stopOpacity="0.46" />
          <stop offset="100%" stopColor="#161310" stopOpacity="0.86" />
        </linearGradient>

        <linearGradient id="horizon-haze" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d4a853" stopOpacity="0" />
          <stop offset="55%" stopColor="#d4a853" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#12100e" stopOpacity="0" />
        </linearGradient>

        <linearGradient id="river-bed" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a2420" />
          <stop offset="45%" stopColor="#1f1b19" />
          <stop offset="100%" stopColor="#12100e" />
        </linearGradient>

        <linearGradient id="river-gleam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#efe9de" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#d4a853" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#d4a853" stopOpacity="0.05" />
        </linearGradient>

        <path
          id="pine-silhouette"
          d="M0 0L-12 34L-5 31L-18 57L-8 54L-24 82L-3 78V98H3V78L24 82L8 54L18 57L5 31L12 34Z"
        />

        <path
          id="blossom-petal"
          d="M0 -5C3.2 -3 4 1.5 0 5C-4 1.5 -3.2 -3 0 -5Z"
        />
      </defs>

      {/* Twilight Sky */}
      <rect width="1600" height="1000" fill="url(#grimoire-sky)" />

      {/* Quiet Starfield */}
      <g>
        {STARS.map((s, idx) => (
          <circle
            key={idx}
            cx={s.cx}
            cy={s.cy}
            r={s.r}
            fill={s.gold ? '#d4a853' : '#efe9de'}
            opacity={s.opacity}
          />
        ))}
      </g>

      {/* Grand Moon & Engraved Astrolabe */}
      <g transform="translate(560 286)">
        <circle r="360" fill="url(#moon-aura)" />
        <circle r="126" fill="url(#moon-disc)" />
        {/* Subtle lunar crescent shadow */}
        <path
          d="M-38 -118A126 126 0 0 0 -38 118A104 126 0 0 1 -38 -118Z"
          fill="#a9926d"
          opacity="0.22"
        />

        {/* Astrolabe astronomical rings */}
        <g fill="none" stroke="#d4a853">
          <circle r="144" strokeWidth="0.9" strokeOpacity="0.48" />
          <circle r="158" strokeDasharray="1.5 9" strokeWidth="4" strokeOpacity="0.4" />
          <circle r="174" strokeWidth="1" strokeDasharray="96 22 28 22" strokeOpacity="0.62" />
          <circle r="194" strokeWidth="0.7" strokeDasharray="6 14" strokeOpacity="0.34" />
          <circle r="216" strokeWidth="0.8" strokeOpacity="0.26" />

          {/* Cardinal astronomical crosshairs */}
          <path d="M0 -248V-144M-244 0H-144M144 0H244" strokeWidth="0.9" strokeOpacity="0.45" />
          {[0, 90, 270].map((angle) => (
            <path
              key={angle}
              transform={`rotate(${angle})`}
              d="M0 -228L7 -216L0 -204L-7 -216Z"
              fill="#d4a853"
              fillOpacity="0.72"
              stroke="none"
            />
          ))}

          {/* Intercardinal engraved arcane rune seals */}
          {ASTROLABE_RUNES.map((angle) => (
            <g key={angle} transform={`rotate(${angle}) translate(0 -194)`}>
              <path d="M0 -8L6 0L0 8L-6 0Z" strokeWidth="0.9" strokeOpacity="0.6" />
              <path d="M-9 0H9M0 -11V11" strokeWidth="0.7" strokeOpacity="0.45" />
            </g>
          ))}
        </g>
      </g>

      {/* Far Mountain Ridge & Dusk Horizon */}
      <path d={RIDGE_FAR} fill="#231d19" />
      <rect y="330" width="1600" height="220" fill="url(#horizon-haze)" />

      {/* Midground Mountain Ridge & Mist */}
      <path d={RIDGE_MID} fill="#1b1714" />
      <rect y="420" width="1600" height="240" fill="url(#valley-mist)" />

      {/* Subtle Cloud Ribbons */}
      <path
        d="M80 420Q280 404 460 426Q310 434 110 432ZM760 448Q980 432 1190 454Q990 462 790 458Z"
        fill="#d8cbb8"
        opacity="0.12"
      />

      {/* Floating Royal Citadel amidst Mountain Mist */}
      <g transform="translate(560 412)">
        {/* Floating crag island base */}
        <path
          d="M-164 46L-112 78L-72 108L-28 158L0 198L34 152L76 112L122 80L166 46L134 26H-134Z"
          fill="#14110f"
        />
        <path
          d="M-134 26L-58 46L0 198L-72 108L-164 46Z"
          fill="#1d1814"
          opacity="0.65"
        />
        <path
          d="M0 198L58 54L134 26L166 46L76 112Z"
          fill="#0e0c0a"
          opacity="0.7"
        />

        {/* Subtle arcane ring beneath floating sanctuary */}
        <ellipse
          cx="0"
          cy="168"
          rx="58"
          ry="11"
          fill="none"
          stroke="#d4a853"
          strokeWidth="0.9"
          strokeOpacity="0.42"
          strokeDasharray="10 6"
        />

        {/* Viaduct arches & battlements */}
        <path
          d="M-140 26V-8H-82V26M82 26V-8H140V26"
          fill="#161310"
          stroke="#d4a853"
          strokeWidth="0.6"
          strokeOpacity="0.35"
        />
        <path
          d="M-92 10H92V28H-92Z"
          fill="#15120f"
        />

        {/* Flanking Spires & Central Keep */}
        <SpireTower x={-96} y={-24} scale={0.58} />
        <SpireTower x={96} y={-20} scale={0.62} />
        <SpireTower x={0} y={-44} scale={1.04} />

        {/* Central Cathedral Rose Window & Lanterns */}
        <circle cx="0" cy="-10" r="10" fill="#231c15" stroke="#d4a853" strokeWidth="0.9" strokeOpacity="0.75" />
        <circle cx="0" cy="-10" r="5" fill="#e5b968" opacity="0.78" />
        {[-124, -76, -42, 42, 76, 124].map((lx) => (
          <circle key={lx} cx={lx} cy="12" r="1.8" fill="#e5b968" opacity="0.82" />
        ))}

        {/* Flanking citadel pines */}
        <use href="#pine-silhouette" transform="translate(-142 4) scale(0.45)" fill="#12100e" />
        <use href="#pine-silhouette" transform="translate(142 6) scale(0.42)" fill="#12100e" />
      </g>

      {/* Secondary Distant Gatehouse on Left Spur */}
      <g transform="translate(274 510)" fill="#161310">
        <rect x="-28" y="-18" width="56" height="32" />
        <path d="M-36 -18L0 -36L36 -18Z" stroke="#d4a853" strokeWidth="0.7" strokeOpacity="0.4" />
        <rect x="-10" y="-8" width="4" height="8" fill="#e5b968" opacity="0.65" />
        <rect x="6" y="-8" width="4" height="8" fill="#e5b968" opacity="0.65" />
      </g>

      {/* Valley Mist Layer */}
      <rect y="540" width="1600" height="300" fill="url(#valley-mist)" />

      {/* Luminous Valley River */}
      <path
        d="M500 572C470 618 425 654 452 706C486 768 662 798 692 868C712 914 676 962 630 1000H805C838 946 842 886 798 832C738 758 552 742 520 682C498 640 530 604 554 572Z"
        fill="url(#river-bed)"
      />
      <path
        d="M524 584C498 624 468 656 492 700C522 756 692 786 728 858C750 904 734 956 704 1000"
        fill="none"
        stroke="url(#river-gleam)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M538 614C516 646 502 674 530 712C566 762 710 794 748 872"
        fill="none"
        stroke="#efe9de"
        strokeWidth="1"
        strokeOpacity="0.28"
        strokeDasharray="24 18 10 22"
      />

      {/* Foreground Framing Mountain Slopes */}
      <path d={RIDGE_NEAR_LEFT} fill="#14110f" />
      <path d={RIDGE_NEAR_RIGHT} fill="#12100e" />

      {/* Layered Pine Forests */}
      {[
        [44, 620, 2.3, '#12100e'],
        [136, 594, 1.55, '#161310'],
        [232, 686, 1.35, '#12100e'],
        [334, 742, 1.15, '#14110f'],
        [894, 790, 1.25, '#12100e'],
        [988, 720, 1.5, '#14110f'],
        [1110, 668, 1.35, '#12100e'],
      ].map(([x, y, s, color]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${s})`} fill={String(color)}>
          <use href="#pine-silhouette" y="-94" />
          <use href="#pine-silhouette" transform="translate(22 -58) scale(0.76)" />
          <use href="#pine-silhouette" transform="translate(-20 -54) scale(0.66)" />
        </g>
      ))}

      {/* Subtle Drifting Blossom Petals */}
      <g>
        {PETALS.map(([x, y, rot, scale, gold], idx) => (
          <use
            key={idx}
            href="#blossom-petal"
            transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`}
            fill={gold ? '#d4a853' : '#efe9de'}
            opacity={gold ? 0.42 : 0.32}
          />
        ))}
      </g>
    </svg>
  );
});
