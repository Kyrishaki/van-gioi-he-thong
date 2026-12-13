import { memo } from 'react';

const ridge = 'M0 320L90 252L147 353L181 455L222 420L247 445L280 390L307 421L365 570L510 610L619 525L664 434L702 408L727 430L782 330L808 365L878 502L950 360L987 356L1014 282L1128 440L1278 398L1420 254L1600 390V1100H0Z';

function Tower({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`} fill="#0c2332">
    <path d="M0 -52L4 -8H-4Z"/>
    {[0, 22, 47, 75, 106].map((h, i) => (
      <g key={h} transform={`translate(0 ${h}) scale(${.65 + i * .1})`}>
        <rect x="-32" width="64" height="36"/>
        {[-24,-12,0,12,24].map(dx => <rect key={dx} x={dx-3} y="12" width="6" height="12" fill="#ffc775"/>)}
        <path d="M-58 -4Q-40 7 0 -24Q40 7 58 -4L44 8H-44Z" stroke="#fed493"/>
      </g>
    ))}
  </g>;
}

export const MoonGate = memo(function MoonGate() {
  return <svg className="moon-gate" viewBox="0 0 1600 1000" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x2="0" y2="1">
        <stop stopColor="#071327"/><stop offset=".36" stopColor="#215770"/>
        <stop offset=".68" stopColor="#93d9cc"/><stop offset="1" stopColor="#071725"/>
      </linearGradient>
      <radialGradient id="halo">
        <stop stopColor="#fff3b4"/><stop offset=".4" stopColor="#ffe299" stopOpacity=".55"/>
        <stop offset="1" stopColor="#74efed" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id="mist" x2="0" y2="1">
        <stop stopColor="#a8e3de" stopOpacity="0"/><stop offset="1" stopColor="#a8e3de"/>
      </linearGradient>
      <linearGradient id="moon" x2="0" y2="1">
        <stop stopColor="#fffce5"/><stop offset="1" stopColor="#ffbb65"/>
      </linearGradient>
      <path id="pine" d="M0 0L-13 39L-6 35L-19 61L-9 58L-26 85L-3 80V99H3V80L26 85L9 58L19 61L6 35L13 39Z"/>
    </defs>
    <rect width="1600" height="1000" fill="url(#sky)"/>
    {Array.from({length: 140}, (_, i) => <circle key={i} cx={i*137%1600} cy={i*i*7%463} r={i%4*.38+.45} fill="#fff3ce" opacity=".78"/>)}
    <g transform="translate(480 380)">
      <circle r="440" fill="url(#halo)"/>
      <circle r="146" fill="url(#moon)"/>
      <g fill="none" stroke="#ffe39e">
        <circle r="170" strokeDasharray="1 8" strokeWidth="5"/>
        <circle r="185"/><circle r="194" strokeDasharray="86 16"/>
        <circle r="236" opacity=".5"/>
        <path d="M0 -290V-154M-265 0H-160M160 0H265"/>
        {[0,90,270].map(angle => <path key={angle} transform={`rotate(${angle})`} d="M0 -254L11 -236L0 -218L-11 -236Z" fill="#ffdc90"/>)}
      </g>
    </g>
    <path d={ridge} fill="#51858e" transform="translate(0 55)"/>
    <rect y="408" width="1600" height="269" fill="url(#mist)"/>
    <path d={ridge} fill="#295468" transform="translate(1600 130) scale(-1 1)"/>
    <rect y="520" width="1600" height="240" fill="url(#mist)"/>
    <path fill="#e6fff7" opacity=".44" d="M0 380L387 441L158 428L475 476L0 435ZM930 474L538 507L726 509L480 540L905 515Z"/>
    <Tower x={480} y={363}/><Tower x={402} y={450} scale={.45}/><Tower x={550} y={438} scale={.52}/>
    <g fill="#102e3c">
      <use href="#pine" transform="translate(359 465) scale(.7)"/>
      <use href="#pine" transform="translate(595 460) scale(.7)"/>
      <path d="M288 760L329 650L316 614L350 588L337 537L394 506L443 499L456 490H512L524 503L611 510L632 539L610 581L645 616L655 691L736 760Z"/>
    </g>
    <path fill="#295467" d="M354 539L434 509L389 553L367 605L372 555ZM598 520L623 539L605 575L604 548L551 520Z"/>
    <rect y="540" width="1600" height="320" fill="url(#mist)"/>
    <path fill="#0d293b" d="M0 397L95 481L149 510L185 594L220 602L244 689L320 702L485 835L711 690L752 624L808 603L832 552L885 537L1032 354L1600 350V1000H0Z"/>
    <path fill="#071725" d="M0 523L104 663L181 678L230 732L358 778L489 881L631 767L753 715L835 644L1600 410V1000H0Z"/>
    {[[35,630,2.8],[142,565,1.5],[211,701,1],[796,700,1.6],[865,620,1.9],[931,550,2.4]].map(([x,y,s]) =>
      <g key={x} transform={`translate(${x} ${y}) scale(${s})`} fill={y>625?'#071725':'#0d293b'}>
        <use href="#pine" y="-92"/><use href="#pine" transform="translate(24 -59) scale(.78)"/>
        <use href="#pine" transform="translate(-22 -56) scale(.68)"/>
      </g>)}
    <path fill="#122c39" d="M276 331Q295 327 305 339Q309 324 327 320Q310 330 306 347Z M321 307Q332 303 342 311Q348 298 360 299L343 316Z M647 360Q659 352 668 359Q676 346 691 348L668 364Z"/>
  </svg>;
});
