import React from 'react';
import type { NumericEnemy } from '../../../shared/numericCombat';
import type { CharacterAvatar } from '../../../shared/types';

export type EnemyArchetype =
  | 'dragon'
  | 'treant_colossus'
  | 'beast_wolf'
  | 'knight_golem'
  | 'demon_wraith'
  | 'spirit_slime'
  | 'pvp_duelist';

export function classifyEnemyArchetype(enemy: NumericEnemy): EnemyArchetype {
  if (enemy.isPvp) return 'pvp_duelist';
  const hay = `${enemy.speciesId ?? ''} ${enemy.name ?? ''}`.toLowerCase();
  if (/(long|rong|rồng|dragon|wyrm|phượng|phuong|hỏa điểu|hoa dieu|giao)/.test(hay)) {
    return 'dragon';
  }
  if (/(cổ thụ|co_thu|thụ|golem|khổng lồ|cự nhân|thạch|stone|titan|đại thụ|moc_thu)/.test(hay)) {
    return 'treant_colossus';
  }
  if (/(lang|sói|soi|hổ|ho_|báo|bao|sư tử|su tu|gấu|gau|thú|beast|wolf|tiger|xa|xà|rắn|ran|bò cạp|bo cap|yêu thú)/.test(hay)) {
    return 'beast_wolf';
  }
  if (/(kiếm|kiem|kỵ sĩ|ky si|chiến binh|chien binh|giáp|giap|khôi lỗi|khoi loi|tướng|tuong|vệ binh|ve binh|knight|guard|mech|cơ giới|co gioi)/.test(hay)) {
    return 'knight_golem';
  }
  if (/(ma|quỷ|quy|u linh|hồn|hon|ác|tử thần|tu than|huyết|huyet|độc|doc|wraith|demon|ghost|shadow|thiên ma|dạ xoa|âm)/.test(hay)) {
    return 'demon_wraith';
  }
  return enemy.isBoss ? 'demon_wraith' : 'spirit_slime';
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function shadeHex(hex: string, factor: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((n >> 16) & 255) * factor);
  const g = clamp(((n >> 8) & 255) * factor);
  const b = clamp((n & 255) * factor);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export const HeroSprite: React.FC<{
  avatar: CharacterAvatar;
  activePetsCount: number;
  stance?: 'idle' | 'attack' | 'defend' | 'hit';
  uid?: string;
}> = ({ avatar, activePetsCount, stance = 'idle', uid = '' }) => {
  const gid = sanitizeId(uid);
  const cloak = avatar.cloakColor || '#3b82f6';
  const cloakDark = shadeHex(cloak, 0.45);
  const cloakLight = shadeHex(cloak, 1.28);
  const trim = avatar.trimColor || '#d4a853';
  const trimDark = shadeHex(trim, 0.62);
  const weaponAngle = stance === 'attack' ? -14 : stance === 'defend' ? -52 : -30;

  return (
    <g>
      <defs>
        <linearGradient id={`heroCloakGrad${gid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={cloakLight} />
          <stop offset="55%" stopColor={cloak} />
          <stop offset="100%" stopColor={cloakDark} />
        </linearGradient>
        <linearGradient id={`heroArmorGrad${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f4efe0" />
          <stop offset="55%" stopColor="#dfe3d6" />
          <stop offset="100%" stopColor="#a9bdb8" />
        </linearGradient>
        <linearGradient id={`heroBladeGrad${gid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#a7b3c4" />
          <stop offset="50%" stopColor="#f4f7fb" />
          <stop offset="100%" stopColor="#dce7f5" />
        </linearGradient>
        <linearGradient id={`heroTrimGrad${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0cb78" />
          <stop offset="60%" stopColor={trim} />
          <stop offset="100%" stopColor={trimDark} />
        </linearGradient>
        <radialGradient id={`heroAuraGrad${gid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={trim} stopOpacity="0.26" />
          <stop offset="70%" stopColor={cloak} stopOpacity="0.08" />
          <stop offset="100%" stopColor={cloak} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ambient ground shadow + golden qi circle */}
      <ellipse cx="0" cy="22" rx="44" ry="11" fill={`url(#heroAuraGrad${gid})`} />
      <ellipse cx="0" cy="22" rx="30" ry="7.5" fill="rgba(18,48,58,0.28)" stroke={trim} strokeOpacity="0.4" strokeWidth="1" />
      <ellipse cx="0" cy="22" rx="22" ry="4.8" fill="none" stroke={trim} strokeOpacity="0.22" strokeWidth="0.8" strokeDasharray="4 4" />

      {/* Rear flowing cape layer (windswept left) */}
      <path
        d="M-8 -44 C-26 -38 -42 -16 -52 10 C-39 8 -30 12 -22 18 C-16 8 -10 2 -4 14 L8 -38 Z"
        fill={cloakDark}
        stroke={trimDark}
        strokeWidth="0.9"
      />
      <path
        d="M-7 -42 C-22 -34 -34 -14 -41 6 C-31 4 -24 7 -17 12 C-12 2 -6 -4 -1 -40 Z"
        fill={`url(#heroCloakGrad${gid})`}
        stroke={trim}
        strokeOpacity="0.7"
        strokeWidth="1"
      />

      {/* Legs & armored greaves */}
      <path d="M-11 -6 L-15 18 L-6 18 L-2 -5 Z" fill="#2b4450" stroke="#18303a" strokeWidth="0.9" />
      <path d="M3 -5 L8 18 L18 18 L12 -6 Z" fill="#36525e" stroke="#18303a" strokeWidth="0.9" />
      {/* Boots & brass shin plates */}
      <path d="M-16 14 L-6 14 L-4 20 L-18 20 Z" fill="#3a2c25" stroke={trimDark} strokeWidth="0.8" />
      <path d="M7 14 L18 14 L21 20 L8 20 Z" fill="#3a2c25" stroke={trim} strokeWidth="0.8" />
      <line x1="10" y1="0" x2="13" y2="12" stroke={trim} strokeOpacity="0.65" strokeWidth="1.4" strokeLinecap="round" />

      {/* Layered waist tassets */}
      <path d="M-15 -14 L-20 8 L-6 6 L-3 -13 Z" fill={`url(#heroCloakGrad${gid})`} stroke={trim} strokeWidth="0.85" />
      <path d="M4 -13 L7 6 L20 4 L15 -14 Z" fill={`url(#heroCloakGrad${gid})`} stroke={trim} strokeWidth="0.85" />

      {/* Torso / lamellar armor tunic */}
      <path d="M-14 -44 L14 -44 L16 -14 L-15 -14 Z" fill={`url(#heroArmorGrad${gid})`} stroke="#6c8286" strokeWidth="1" />
      {/* Inner cross-lapel robe */}
      <path d="M-8 -44 L6 -20 L12 -44 Z" fill={cloak} fillOpacity="0.82" />
      <path d="M-8 -44 L6 -20" stroke={trim} strokeWidth="1.5" strokeLinecap="round" />
      {/* Chest lamellar bands */}
      <path d="M-11 -31 L11 -31 M-12 -24 L12 -24" stroke="#8ba0a0" strokeWidth="1" strokeOpacity="0.7" />

      {/* Waist belt & jade medallion */}
      <rect x="-15" y="-17" width="31" height="6" rx="2" fill="#231c15" stroke={trim} strokeWidth="1" />
      <circle cx="4" cy="-14" r="3.4" fill="#3ea875" stroke="#f0cb78" strokeWidth="1" />
      <line x1="4" y1="-10" x2="3" y2="1" stroke={trim} strokeWidth="1.1" strokeLinecap="round" />

      {/* Shoulder pauldrons */}
      <path d="M-18 -42 Q-12 -52 -3 -43 L-5 -34 Q-15 -34 -20 -38 Z" fill={`url(#heroArmorGrad${gid})`} stroke={`url(#heroTrimGrad${gid})`} strokeWidth="1.2" />
      <path d="M5 -44 Q15 -53 22 -41 L19 -32 Q10 -32 4 -36 Z" fill={`url(#heroArmorGrad${gid})`} stroke={`url(#heroTrimGrad${gid})`} strokeWidth="1.2" />

      {/* Rear scarf ribbon */}
      <path d="M-8 -54 C-22 -52 -34 -44 -46 -46 C-38 -39 -26 -38 -12 -46 Z" fill={trim} fillOpacity="0.9" />
      <path d="M-10 -56 C-25 -60 -36 -54 -48 -58 C-40 -50 -28 -48 -11 -52 Z" fill={cloakLight} fillOpacity="0.85" />

      {/* Head & shadowed cultivator face */}
      <path d="M-10 -66 C-10 -76 10 -76 11 -64 L10 -50 C6 -45 -6 -45 -9 -51 Z" fill="#e9cdb0" stroke="#b58f6e" strokeWidth="0.9" />
      {/* Exposed jawline / face profile */}
      <path d="M1 -62 L10 -61 C11 -55 9 -49 3 -48 L-2 -52 Z" fill="#f6dfc6" />
      {/* Glowing cultivator eye */}
      <ellipse cx="6.5" cy="-57.5" rx="2.1" ry="1.15" fill="#f7d57e" />
      <circle cx="7" cy="-57.5" r="0.65" fill="#ffffff" />

      {/* Hair crown + windswept spikes + brass hairpin */}
      <path
        d="M-13 -62 C-15 -78 -3 -84 9 -77 C14 -74 15 -68 12 -62 C6 -67 -2 -67 -8 -61 C-11 -55 -14 -50 -19 -44 C-16 -52 -15 -57 -13 -62 Z"
        fill="#1b2a35"
        stroke="#0e1b24"
        strokeWidth="0.8"
      />
      <rect x="-11" y="-68" width="23" height="3.2" rx="1.5" fill={`url(#heroTrimGrad${gid})`} />
      <line x1="-14" y1="-77" x2="5" y2="-70" stroke={trim} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="-14" cy="-77" r="2" fill="#f0cb78" />

      {/* Weapon arm + ornate spirit katana (rotates by stance around shoulder) */}
      <g transform="translate(12, -32)">
        <g transform={`rotate(${weaponAngle})`}>
          {/* Sword qi outer edge glow */}
          <path d="M14 -2 Q44 -5 69 -2 L14 2 Z" fill={trim} fillOpacity="0.22" />
          {/* Metallic katana blade */}
          <path d="M14 -1.2 L68 -2.8 L74 0 L66 1.8 L14 2.4 Z" fill={`url(#heroBladeGrad${gid})`} stroke="#6f7c8e" strokeWidth="0.65" />
          {/* Blade fuller shine */}
          <line x1="18" y1="0" x2="62" y2="-1.1" stroke="#ffffff" strokeWidth="0.85" strokeOpacity="0.85" />
          {/* Ornate brass tsuba crossguard */}
          <rect x="11" y="-7.5" width="3.6" height="15" rx="1.2" fill={`url(#heroTrimGrad${gid})`} stroke="#4c3718" strokeWidth="0.7" />
          {/* Hilt & pommel */}
          <rect x="-4" y="-2.2" width="15" height="4.4" rx="1" fill="#1e1b1b" stroke={trimDark} strokeWidth="0.7" />
          <path d="M0 -2 L2 2 M4 -2 L6 2 M8 -2 L10 2" stroke={trim} strokeWidth="0.7" />
          <circle cx="-5.5" cy="0" r="2.2" fill={trim} />
          {/* Tassel */}
          <path d="M-6 2 Q-12 8 -14 14" stroke={cloakLight} strokeWidth="1.5" strokeLinecap="round" fill="none" />
          {/* Gauntlet hand */}
          <ellipse cx="6" cy="0.5" rx="6.5" ry="4.8" fill="#23242b" stroke={trim} strokeWidth="0.9" />
        </g>
      </g>

      {/* Up to 3 floating spirit pets (positioned via outer <g>, floated via inner <g>) */}
      {Array.from({ length: Math.min(3, activePetsCount) }).map((_, i) => {
        const px = -46 + i * 12;
        const py = -58 - (i % 2) * 18;
        const petColors = ['#3ea875', '#7dd3fc', '#f0cb78'];
        const pc = petColors[i % petColors.length];
        return (
          <g key={i} transform={`translate(${px}, ${py})`}>
            <g className="act-idle-float" style={{ animationDelay: `${i * 0.5}s` }}>
              <circle r="10" fill={pc} fillOpacity="0.16" />
              <path d="M-4 3 Q-10 8 -12 2 Q-7 0 -4 1 Z" fill={pc} fillOpacity="0.72" />
              <circle r="5" fill="#16181c" stroke={pc} strokeWidth="1.4" />
              <path d="M-3.5 -3.5 L-2 -8 L0 -4 M1 -4 L3.5 -8 L4.2 -3" fill={pc} />
              <circle cx="1.6" cy="-0.6" r="1.1" fill="#ffffff" />
            </g>
          </g>
        );
      })}
    </g>
  );
};

export const EnemySprite: React.FC<{
  enemy: NumericEnemy;
  selected: boolean;
  hitAnim: boolean;
}> = ({ enemy, selected, hitAnim }) => {
  const archetype = classifyEnemyArchetype(enemy);
  const gid = sanitizeId(enemy.uid);
  const baseColor = enemy.color || '#dc4c4c';
  const lightColor = shadeHex(baseColor, 1.32);
  const darkColor = shadeHex(baseColor, 0.36);
  const midDark = shadeHex(baseColor, 0.62);
  const scale = enemy.isBoss ? 1.24 : enemy.isElite ? 1.06 : 0.94;
  const hpPct = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));
  const shortName = enemy.name.length > 22 ? `${enemy.name.slice(0, 21)}…` : enemy.name;

  return (
    <g className={hitAnim ? 'act-hit-shake' : ''}>
      <defs>
        <linearGradient id={`enBody_${gid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={lightColor} />
          <stop offset="50%" stopColor={baseColor} />
          <stop offset="100%" stopColor={darkColor} />
        </linearGradient>
        <linearGradient id={`enDark_${gid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={midDark} />
          <stop offset="100%" stopColor={darkColor} />
        </linearGradient>
        <radialGradient id={`enAura_${gid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={baseColor} stopOpacity={enemy.isBoss ? 0.36 : 0.2} />
          <stop offset="100%" stopColor={baseColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ground contact shadow + targeting reticle */}
      <ellipse cx="0" cy="22" rx={48 * scale} ry={12 * scale} fill={`url(#enAura_${gid})`} />
      <ellipse
        cx="0"
        cy="22"
        rx={34 * scale}
        ry={8.5 * scale}
        fill="rgba(18,48,58,0.28)"
        stroke={selected ? '#c9362b' : 'rgba(18,48,58,0.2)'}
        strokeWidth={selected ? 2 : 1}
        strokeDasharray={selected ? undefined : '4 3'}
      />
      {selected && (
        <g stroke="#c9362b" strokeWidth="2.2" strokeLinecap="round" fill="none" opacity="0.9">
          <path d={`M${-36 * scale} ${-76 * scale} L${-42 * scale} ${-76 * scale} L${-42 * scale} ${-66 * scale}`} />
          <path d={`M${36 * scale} ${-76 * scale} L${42 * scale} ${-76 * scale} L${42 * scale} ${-66 * scale}`} />
        </g>
      )}

      {/* Boss floating crown halo */}
      {enemy.isBoss && (
        <g transform="translate(0, -104)" className="act-idle-float">
          <path d="M-20 4 L-12 -8 L0 0 L12 -8 L20 4 L14 8 L-14 8 Z" fill="#d4a853" fillOpacity="0.28" stroke="#f0cb78" strokeWidth="1.2" />
          <circle cx="0" cy="-6" r="2.2" fill="#f7e2a4" />
        </g>
      )}

      {/* Archetype Detailed Illustration (facing LEFT toward hero) */}
      <g transform={`scale(${scale})`}>
        {archetype === 'dragon' && (
          <g>
            {/* Far wing */}
            <path d="M4 -34 L42 -78 L58 -52 L34 -42 L48 -24 L18 -20 Z" fill={darkColor} stroke={lightColor} strokeWidth="0.9" opacity="0.9" />
            {/* Sweeping coiled tail */}
            <path d="M18 4 C42 10 56 -2 48 -18 C54 -14 62 -2 50 12 C38 22 18 18 8 10 Z" fill={`url(#enDark_${gid})`} stroke={baseColor} strokeWidth="1.1" />
            {/* Near muscular wing */}
            <path d="M6 -32 L32 -70 L46 -40 L26 -30 L34 -12 L10 -14 Z" fill={`url(#enBody_${gid})`} fillOpacity="0.82" stroke={lightColor} strokeWidth="1.2" />
            <path d="M12 -32 L34 -56 M16 -24 L38 -36" stroke={darkColor} strokeWidth="1.4" opacity="0.7" />
            {/* Torso & chest scales */}
            <path d="M-18 -18 C-16 -46 16 -48 22 -14 L18 14 L-16 14 Z" fill={`url(#enDark_${gid})`} stroke={baseColor} strokeWidth="1.3" />
            <path d="M-12 -22 L-4 -18 L-12 -10 L-4 -4 L-12 4 L-4 10" stroke="#f0cb78" strokeWidth="1.2" fill="none" opacity="0.7" />
            {/* Claws */}
            <path d="M-12 10 L-22 20 L-12 20 L-8 12 Z M6 12 L2 21 L16 21 L14 12 Z" fill={darkColor} stroke={lightColor} strokeWidth="0.9" />
            {/* Horned dragon head & snout */}
            <path d="M-12 -40 L-28 -58 L-8 -48 L6 -60 L2 -44 L-18 -30 L-36 -26 L-30 -16 L-12 -18 Z" fill={`url(#enBody_${gid})`} stroke={lightColor} strokeWidth="1.2" />
            {/* Lower jaw & fangs */}
            <path d="M-32 -15 L-18 -12 L-14 -18" stroke="#f4f2ee" strokeWidth="1" fill="none" />
            <path d="M-28 -16 L-26 -11 M-22 -15 L-21 -11" stroke="#ffffff" strokeWidth="1.2" />
            {/* Glowing fierce eye */}
            <ellipse cx="-18" cy="-32" rx="3.4" ry="2" fill="#f7e2a4" transform="rotate(-18 -18 -32)" />
            <circle cx="-19" cy="-32" r="1.1" fill="#1a0909" />
          </g>
        )}

        {archetype === 'treant_colossus' && (
          <g>
            {/* Twisted back branches */}
            <path d="M-18 -48 L-34 -74 L-24 -64 L-38 -56 M18 -50 L36 -76 L26 -62 L40 -54" stroke={darkColor} strokeWidth="5" strokeLinecap="round" fill="none" />
            <path d="M-34 -74 L-38 -82 M36 -76 L42 -80" stroke="#3ea875" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
            {/* Leaf crown clusters */}
            <circle cx="-26" cy="-64" r="14" fill="#1d4d35" stroke={lightColor} strokeWidth="1" />
            <circle cx="0" cy="-70" r="17" fill="#235c3f" stroke={lightColor} strokeWidth="1" />
            <circle cx="24" cy="-62" r="13" fill="#1b4732" stroke={lightColor} strokeWidth="1" />
            {/* Massive bark torso */}
            <path d="M-24 -52 L24 -52 L28 -8 L20 18 L-20 18 L-28 -8 Z" fill={`url(#enDark_${gid})`} stroke={baseColor} strokeWidth="1.4" />
            {/* Glowing spirit core in chest */}
            <path d="M-6 -26 L0 -36 L6 -26 L0 -14 Z" fill={lightColor} stroke="#f0cb78" strokeWidth="1" />
            {/* Heavy bark arms */}
            <path d="M-26 -42 L-40 -14 L-34 10 L-22 8 L-22 -24 Z" fill={`url(#enBody_${gid})`} stroke={darkColor} strokeWidth="1.1" />
            <path d="M26 -42 L40 -14 L34 10 L22 8 L22 -24 Z" fill={`url(#enBody_${gid})`} stroke={darkColor} strokeWidth="1.1" />
            {/* Rooted feet */}
            <path d="M-22 14 L-30 22 L-10 21 L-8 14 Z M8 14 L10 21 L30 22 L22 14 Z" fill={darkColor} stroke={baseColor} strokeWidth="0.9" />
            {/* Carving eyes & rune maw */}
            <ellipse cx="-9" cy="-42" rx="3.4" ry="2.2" fill="#9ef7c8" />
            <ellipse cx="9" cy="-42" rx="3.4" ry="2.2" fill="#9ef7c8" />
            <path d="M-8 -30 L-3 -27 L3 -30 L8 -27" stroke="#9ef7c8" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          </g>
        )}

        {archetype === 'beast_wolf' && (
          <g>
            {/* Bushy spiked tail */}
            <path d="M24 -8 C42 -16 50 -30 42 -40 C38 -28 28 -22 18 -18 Z" fill={`url(#enBody_${gid})`} stroke={darkColor} strokeWidth="1" />
            {/* Back legs */}
            <path d="M12 -6 L22 18 L12 18 L6 -2 Z" fill={darkColor} stroke={baseColor} strokeWidth="0.9" />
            {/* Muscular crouched body */}
            <path d="M-22 -14 C-14 -38 20 -36 30 -10 C22 4 -12 6 -22 -14 Z" fill={`url(#enDark_${gid})`} stroke={baseColor} strokeWidth="1.2" />
            {/* Thick neck mane fur */}
            <path d="M-26 -28 L-14 -44 L0 -36 L-4 -48 L12 -32 L-4 -10 L-22 -12 Z" fill={`url(#enBody_${gid})`} stroke={lightColor} strokeWidth="1" />
            {/* Front legs & claws */}
            <path d="M-16 -6 L-22 18 L-12 18 L-6 -4 Z M-4 -4 L-6 19 L4 19 L4 -2 Z" fill={`url(#enDark_${gid})`} stroke={lightColor} strokeWidth="0.9" />
            {/* Snarling wolf head */}
            <path d="M-20 -44 L-26 -58 L-12 -46 L-2 -56 L-2 -38 L-16 -24 L-38 -20 L-32 -12 L-14 -14 Z" fill={`url(#enBody_${gid})`} stroke={lightColor} strokeWidth="1.2" />
            {/* Sharp fangs */}
            <path d="M-34 -14 L-31 -10 M-27 -13 L-25 -9" stroke="#f4f2ee" strokeWidth="1.2" />
            {/* Glowing predator eye */}
            <ellipse cx="-21" cy="-31" rx="3" ry="1.8" fill="#f7e2a4" transform="rotate(-14 -21 -31)" />
            <circle cx="-22" cy="-31" r="0.9" fill="#18120c" />
          </g>
        )}

        {archetype === 'knight_golem' && (
          <g>
            {/* Armored cape */}
            <path d="M-6 -50 L28 -44 L36 16 L8 14 Z" fill={darkColor} stroke={baseColor} strokeWidth="1" />
            {/* Greaves */}
            <path d="M-14 -6 L-18 19 L-6 19 L-2 -6 Z M4 -6 L8 19 L20 19 L14 -6 Z" fill="#1d1e24" stroke={lightColor} strokeWidth="1" />
            {/* Massive angular chestplate */}
            <path d="M-20 -48 L20 -48 L16 -8 L-16 -8 Z" fill={`url(#enDark_${gid})`} stroke={lightColor} strokeWidth="1.4" />
            <path d="M-12 -36 L12 -36 M-10 -24 L10 -24" stroke={baseColor} strokeWidth="1.5" opacity="0.8" />
            <circle cx="0" cy="-30" r="4.5" fill={lightColor} stroke="#141418" strokeWidth="1.2" />
            {/* Spiked pauldrons */}
            <path d="M-22 -48 L-34 -42 L-28 -26 L-14 -30 Z" fill={`url(#enBody_${gid})`} stroke={lightColor} strokeWidth="1.2" />
            <path d="M22 -48 L34 -42 L28 -26 L14 -30 Z" fill={`url(#enBody_${gid})`} stroke={lightColor} strokeWidth="1.2" />
            {/* Greatshield / heavy greatsword on left side */}
            <path d="M-28 -28 L-48 -68 L-38 -72 L-20 -30 Z" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
            <rect x="-32" y="-32" width="14" height="4" rx="1" fill="#d4a853" transform="rotate(-24 -25 -30)" />
            {/* Crested helmet */}
            <path d="M-12 -66 L0 -76 L12 -66 L10 -48 L-10 -48 Z" fill={`url(#enDark_${gid})`} stroke={lightColor} strokeWidth="1.3" />
            <rect x="-8" y="-60" width="16" height="4" rx="1" fill="#0d0d10" />
            <rect x="-6" y="-59" width="4.5" height="2" rx="0.6" fill={lightColor} />
            <rect x="1.5" y="-59" width="4.5" height="2" rx="0.6" fill={lightColor} />
          </g>
        )}

        {archetype === 'demon_wraith' && (
          <g>
            {/* Dark tattered aura wings */}
            <path d="M-6 -46 L-36 -74 L-26 -42 L-40 -26 L-12 -22 Z" fill={darkColor} stroke={baseColor} strokeWidth="1" opacity="0.88" />
            <path d="M8 -46 L38 -74 L28 -42 L42 -26 L14 -22 Z" fill={darkColor} stroke={baseColor} strokeWidth="1" opacity="0.88" />
            {/* Floating tattered spectral robes */}
            <path d="M-18 -46 C-18 -64 18 -64 18 -46 L26 6 L14 0 L6 16 L-4 2 L-14 14 L-26 2 Z" fill={`url(#enDark_${gid})`} stroke={baseColor} strokeWidth="1.3" />
            <path d="M-12 -32 Q0 -20 12 -32" stroke={lightColor} strokeWidth="1.4" fill="none" opacity="0.7" />
            {/* Curved demon horns */}
            <path d="M-10 -62 C-24 -70 -26 -84 -14 -90 C-18 -80 -14 -72 -6 -66 Z" fill={`url(#enBody_${gid})`} stroke={lightColor} strokeWidth="0.9" />
            <path d="M10 -62 C24 -70 26 -84 14 -90 C18 -80 14 -72 6 -66 Z" fill={`url(#enBody_${gid})`} stroke={lightColor} strokeWidth="0.9" />
            {/* Deep shadow cowl */}
            <path d="M-14 -48 C-14 -68 14 -68 14 -48 C10 -40 -10 -40 -14 -48 Z" fill="#0d0b10" stroke={baseColor} strokeWidth="1.1" />
            {/* Piercing crimson/spectral eyes */}
            <path d="M-8 -53 L-2 -51 L-7 -49 Z" fill="#fde68a" />
            <path d="M8 -53 L2 -51 L7 -49 Z" fill="#fde68a" />
            {/* Floating scythe/blade */}
            <path d="M-26 2 L-38 -56" stroke={lightColor} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M-38 -56 Q-58 -48 -54 -28 Q-44 -42 -36 -46 Z" fill={`url(#enBody_${gid})`} stroke="#f4f2ee" strokeWidth="0.9" />
          </g>
        )}

        {archetype === 'pvp_duelist' && (
          <g>
            {/* Mirror dark cultivator rival facing left */}
            <path d="M8 -44 C26 -38 40 -16 48 10 C35 8 26 12 18 18 L-6 -38 Z" fill={darkColor} stroke={baseColor} strokeWidth="1" />
            <path d="M-14 18 L-10 -6 L-2 -6 L-6 18 Z M6 -6 L14 -6 L18 18 L8 18 Z" fill="#17171c" stroke={baseColor} strokeWidth="0.9" />
            <path d="M-14 -44 L14 -44 L15 -12 L-15 -12 Z" fill={`url(#enDark_${gid})`} stroke={lightColor} strokeWidth="1.2" />
            <rect x="-15" y="-17" width="30" height="5" rx="2" fill="#231c18" stroke="#d4a853" strokeWidth="0.9" />
            <path d="M-10 -64 C-10 -76 10 -76 10 -64 L10 -50 C6 -45 -6 -45 -10 -50 Z" fill="#16161b" stroke={lightColor} strokeWidth="1" />
            <path d="M-1 -62 L-9 -61 C-10 -55 -8 -49 -2 -48 L2 -52 Z" fill="#d8c3ad" />
            <ellipse cx="-6" cy="-57.5" rx="2.1" ry="1.1" fill={lightColor} />
            <g transform="translate(-12, -32) rotate(30)">
              <path d="M-14 -1.2 L-68 -2.8 L-74 0 L-66 1.8 L-14 2.4 Z" fill="#e2e8f0" stroke={baseColor} strokeWidth="0.7" />
              <rect x="-14" y="-7" width="3.4" height="14" rx="1" fill="#d4a853" />
              <rect x="-2" y="-2" width="14" height="4" rx="1" fill="#1d1b1a" />
            </g>
          </g>
        )}

        {archetype === 'spirit_slime' && (
          <g>
            {/* Floating outer mana wisps */}
            <circle cx="-24" cy="-22" r="4" fill={lightColor} fillOpacity="0.65" className="act-idle-float" />
            <circle cx="24" cy="-28" r="3" fill={lightColor} fillOpacity="0.55" className="act-idle-float" style={{ animationDelay: '0.6s' }} />
            {/* Translucent layered spirit jelly body */}
            <path
              d="M-28 10 C-32 -14 -20 -40 0 -42 C20 -40 32 -14 28 10 C22 18 -22 18 -28 10 Z"
              fill={`url(#enBody_${gid})`}
              fillOpacity="0.88"
              stroke={lightColor}
              strokeWidth="1.6"
            />
            {/* Inner glowing spirit core */}
            <ellipse cx="0" cy="-12" rx="12" ry="10" fill={lightColor} fillOpacity="0.32" />
            <ellipse cx="-10" cy="-26" rx="7" ry="4" fill="#ffffff" fillOpacity="0.45" transform="rotate(-24 -10 -26)" />
            {/* Cute-fierce glowing eyes */}
            <ellipse cx="-9" cy="-12" rx="3.2" ry="4.4" fill="#0f1216" />
            <ellipse cx="7" cy="-12" rx="3.2" ry="4.4" fill="#0f1216" />
            <circle cx="-10" cy="-13.5" r="1.4" fill="#ffffff" />
            <circle cx="6" cy="-13.5" r="1.4" fill="#ffffff" />
            <path d="M-4 -3 Q-1 0 2 -3" stroke="#0f1216" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </g>
        )}
      </g>

      {/* Crisp HP bar + nameplate under enemy */}
      <g transform="translate(0, 32)">
        <rect x="-40" y="0" width="80" height="6" rx="3" fill="#fffdf4" stroke="#12303a" strokeWidth="0.8" />
        <rect x="-39" y="1" width={78 * hpPct} height="4" rx="2" fill={'#c9362b'} />
        <rect
          x={-Math.max(54, Math.min(90, Math.round(shortName.length * 3.5 + 10)))}
          y="9"
          width={Math.max(108, Math.min(180, Math.round(shortName.length * 7 + 20)))}
          height="18"
          rx="4"
          fill="#fffdf4"
          stroke={selected ? '#c9362b' : '#c9dcd4'}
          strokeWidth="0.8"
        />
        <text
          x="0"
          y="21.5"
          textAnchor="middle"
          fontSize="12"
          fontWeight={selected ? '600' : '500'}
          fill={selected ? '#12303a' : '#3e5b63'}
        >
          {shortName}
        </text>
      </g>
    </g>
  );
};

export const ExploreWaystone: React.FC<{ depthLabel?: string }> = ({ depthLabel }) => (
  <g>
    <defs>
      <linearGradient id="wsStoneGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#8fb4b0" />
        <stop offset="55%" stopColor="#4f8482" />
        <stop offset="100%" stopColor="#2c5f66" />
      </linearGradient>
      <radialGradient id="wsGlowGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#d4a853" stopOpacity="0.34" />
        <stop offset="100%" stopColor="#d4a853" stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* Pedestal halo & shadow */}
    <ellipse cx="0" cy="22" rx="52" ry="12" fill="url(#wsGlowGrad)" />
    <ellipse cx="0" cy="22" rx="40" ry="9" fill="rgba(18,48,58,0.25)" stroke="rgba(212,168,83,0.38)" strokeWidth="1" strokeDasharray="5 4" />

    {/* Pedestal rocks */}
    <path d="M-28 22 L-22 8 L22 8 L28 22 Z" fill="#6d9a92" stroke="#e9dfc4" strokeWidth="1" />
    <path d="M-36 22 L-28 12 L-16 22 Z M16 22 L28 12 L36 22 Z" fill="#588a83" stroke="#e9dfc4" strokeWidth="0.9" />

    {/* Floating monolith + astrolabe ring */}
    <g className="act-idle-float">
      <ellipse cx="0" cy="-34" rx="28" ry="10" fill="none" stroke="#d4a853" strokeOpacity="0.45" strokeWidth="1.2" transform="rotate(-14 0 -34)" />
      <path d="M0 -72 L15 -42 L13 2 L-13 2 L-15 -42 Z" fill="url(#wsStoneGrad)" stroke="#d4a853" strokeOpacity="0.55" strokeWidth="1.2" />
      {/* Glowing rune carvings */}
      <path d="M0 -56 L5 -44 L0 -32 L-5 -44 Z" fill="#d4a853" fillOpacity="0.8" />
      <path d="M0 -28 L0 -6 M-6 -18 L6 -18" stroke="#f0cb78" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
      <circle cx="0" cy="-44" r="2.6" fill="#ffffff" />
      <ellipse cx="0" cy="-34" rx="28" ry="10" fill="none" stroke="#f0cb78" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 4" transform="rotate(14 0 -34)" />
    </g>

    {depthLabel && (
      <g transform="translate(0, 36)">
        <rect x="-48" y="0" width="96" height="19" rx="5" fill="#fffdf4" stroke="rgba(212,168,83,0.45)" strokeWidth="0.9" />
        <text x="0" y="13" textAnchor="middle" fill="#12303a" fontSize="12" fontWeight="600">
          {depthLabel}
        </text>
      </g>
    )}
  </g>
);
