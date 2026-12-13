import { memo, useState } from 'react';
import { OPEN_WORLD_ZONE_IDS, ZONES } from '../../../shared/zones';
import type { ZoneId } from '../../../shared/types';

const sites: Partial<Record<ZoneId,[number,number,string]>> = {
  open_world:[244,289,'Vạn Giới'], forest:[179,199,'Thanh Mộc'], urban_ruins:[394,321,'Mạt Thế'],
  desert_waste:[294,414,'Hoang Mạc'], poison_swamp:[144,382,'Vạn Độc'], volcano:[432,464,'Hỏa Diệm'],
  glacier:[386,105,'Băng Tinh'], deep_ocean:[563,229,'Long Cung'], thunder_plains:[709,352,'Lôi Đình'],
  sword_grave:[344,202,'Cổ Kiếm'], ghost_nether:[660,507,'U Minh'], demon_realm:[827,450,'Huyết Ma'],
  heaven_realm:[751,101,'Thiên Giới'], sky_islands:[870,182,'Đảo Bay'], chaos_abyss:[837,276,'Hồng Mông'],
};
const lands = [
  'M52 174L97 139 127 148 167 97 232 113 270 76 313 91 384 45 480 54 481 97 441 126 447 167 392 182 408 233 349 255 382 280 456 273 485 319 440 352 376 360 393 402 448 413 487 474 458 496 413 489 357 446 309 465 235 430 224 363 180 338 186 305 128 272 113 225 64 211Z',
  'M56 381L99 356 126 318 152 352 156 391 196 428 195 461 257 495 307 508 249 535 139 512 97 465 47 447Z',
  'M584 475L610 430 652 408 687 380 646 345 686 295 721 305 742 240 801 205 833 237 920 235 950 288 925 356 886 372 858 460 785 492 761 469 731 524 639 546Z',
  'M659 83L722 50 822 72 848 100 792 126 754 169 707 128 673 119Z',
  'M815 161L862 139 923 157 952 193 888 203 839 196Z',
  'M536 206L571 179 604 223 573 256 524 243Z',
];
const AtlasArt = memo(function AtlasArt() {
  return <>
    <defs>
      <radialGradient id="atlasOcean"><stop stopColor="#22687a"/><stop offset="1" stopColor="#082637"/></radialGradient>
      <linearGradient id="atlasLand" x2="0" y2="1">
        <stop stopColor="#f4edda"/><stop offset=".28" stopColor="#9ea979"/><stop offset=".56" stopColor="#708855"/>
        <stop offset=".8" stopColor="#ceaa64"/><stop offset="1" stopColor="#945637"/>
      </linearGradient>
      <pattern id="atlasGrid" width="42" height="42" patternUnits="userSpaceOnUse">
        <path d="M42 0H0V42" stroke="#a1d1cc" strokeOpacity=".19" fill="none"/>
      </pattern>
      <filter id="coast" x="-12%" y="-12%" width="124%" height="124%">
        <feTurbulence type="fractalNoise" baseFrequency=".074" numOctaves="4" seed="42" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="28" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <pattern id="atlasHills" width="76" height="64" patternUnits="userSpaceOnUse">
        <path d="M3 38L12 22L17 29L22 17L34 38M16 35L22 17L25 32" stroke="#473a2c" fill="#75654a" strokeWidth="1.3"/>
        <path d="M47 55l5 -13 5 13zm10 -6 6 -16 6 16z" fill="#263f32"/>
      </pattern>
    </defs>
    <rect width="1000" height="580" fill="url(#atlasOcean)"/>
    {/* Subtle nautical trade routes & sea swells */}
    <g stroke="#3d8394" strokeOpacity=".28" strokeWidth="1.6" strokeDasharray="6 6" fill="none">
      <path d="M244 289 Q 410 210 563 229"/>
      <path d="M563 229 Q 635 360 660 507"/>
      <path d="M386 105 Q 560 72 751 101"/>
    </g>
    <g filter="url(#coast)">
      {lands.map((d,i)=><g key={d}>
        <path d={d} fill="none" stroke="#57b6ae" strokeOpacity=".35" strokeWidth="19"/>
        <path d={d} stroke="#202e30" strokeWidth="9" fill="url(#atlasLand)"/>
        <path d={d} stroke="#f4d69d" strokeWidth="3" fill="url(#atlasHills)" fillOpacity={i===2?.6:.35}/>
      </g>)}
      <path d="M325 111Q263 154 302 197T308 282L346 322M737 321Q819 312 789 410L798 487" fill="none" stroke="#417987" strokeWidth="6"/>
    </g>
    {/* Distinct biome climate landmarks (Frost peaks, Volcano crater, Desert dunes, Floating sky aura) */}
    <g opacity=".72">
      <path d="M362 92 L378 66 L392 92 M386 92 L404 62 L420 92" stroke="#e2f2ff" strokeWidth="2.5" fill="#cfe8ff" fillOpacity=".45"/>
      <circle cx="432" cy="464" r="22" fill="#f97316" fillOpacity=".24" stroke="#fb923c" strokeWidth="1.2" strokeDasharray="3 3"/>
      <path d="M266 426 Q284 416 302 426 M278 438 Q298 428 318 438" stroke="#f0d399" strokeWidth="2" fill="none"/>
      <ellipse cx="870" cy="182" rx="44" ry="18" fill="none" stroke="#fde68a" strokeOpacity=".42" strokeDasharray="4 4"/>
    </g>
    <rect width="1000" height="580" fill="url(#atlasGrid)"/>
    <g transform="translate(558 376)" fill="none" stroke="#d6be84">
      <circle r="47"/><circle r="39" strokeDasharray="1 4" strokeWidth="5"/>
      {[0,90,180,270].map(a=><path key={a} transform={`rotate(${a})`} d="M0 -62L9 0L0 12L-9 0Z M0 -62V0H9Z" fill="#f6d793" fillRule="evenodd"/>)}
      <text textAnchor="middle" y="-69" fill="#f9e5bd" fontSize="16">B</text>
    </g>
    <rect x="9" y="9" width="982" height="562" fill="none" stroke="#c6ad7b" strokeWidth="2"/>
    <rect x="15" y="15" width="970" height="550" fill="none" stroke="#bc995c"/>
  </>;
});

export const WorldAtlas = memo(function WorldAtlas({ current }: { current: ZoneId }) {
  const [selected, select] = useState<ZoneId>(sites[current] ? current : 'open_world');
  const zone = ZONES[selected];
  const [x,y] = sites[selected]!;
  return <section className="mb-4 overflow-hidden rounded-xl border border-[#ac8855]/60 bg-[#0c202a]">
    <div className="overflow-x-auto">
      <svg viewBox="0 0 1000 580" className="block w-full min-w-[690px]" aria-label="Hải đồ 15 vùng và các cổng liên thông">
        <AtlasArt/>
        {zone.neighbors?.map(id=>{
          const [tx,ty] = sites[id]!;
          return <path key={id} d={`M${x} ${y} Q${(x+tx)/2} ${(y+ty)/2-46} ${tx} ${ty}`} stroke="#fff3ad" strokeWidth="3" strokeDasharray="7 5" fill="none"/>;
        })}
        {OPEN_WORLD_ZONE_IDS.map(id=>{
          const [px,py,name] = sites[id]!;
          const active = selected===id;
          return <g key={id} transform={`translate(${px} ${py})`} role="button" tabIndex={0}
            aria-label={ZONES[id].name} aria-pressed={active} className="cursor-pointer hover:brightness-125"
            onClick={()=>select(id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(id);}}}>
            <circle r={active?15:9} fill="#162b35" stroke={id===current?'#60ffbe':'#ffe3a0'} strokeWidth="3"/>
            {id===current && <circle r="19" fill="none" stroke="#60ffbe" strokeOpacity=".55" strokeWidth="2" strokeDasharray="4 3"/>}
            <path d="M0 -7L5 0L0 7L-5 0Z" fill={id===current?'#60ffbe':'#ffe3a0'}/>
            <rect x="-58" y="14" width="116" height="28" rx="4" fill={active?'#ffe3a0':'#112431'} stroke="#dbc28b"/>
            <text textAnchor="middle" y="34" fontSize="16" fontWeight="600" fill={active?'#251b14':'#ffefce'}>{name}</text>
          </g>;
        })}
      </svg>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-[#d5e6e6]">
      <div><strong className="text-sm text-[#ffda92]">{zone.name}</strong> · {zone.width} × {zone.height}
        {selected===current && ' · Bạn đang ở đây'}
        <p className="mt-1">Cổng nối đến {zone.neighbors?.map(id=>sites[id]![2]).join(', ')}.</p>
      </div>
      <button className="lg-btn-primary cursor-pointer rounded-lg px-3 py-2" onClick={()=>
        document.getElementById('atlas-'+selected)?.scrollIntoView({block:'center'})}>Xem điều kiện di chuyển</button>
    </div>
  </section>;
});
