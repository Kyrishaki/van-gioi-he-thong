import type {
  CharacterState,
  DerivedStats,
  ItemInstance,
  Rarity,
  SkillDef,
  StatKey,
  SystemDef,
  TalentDef,
} from '../../../shared/types';
import type { OriginDef } from '../../../shared/story';
import type { RaceDef } from '../../../shared/races';
import type { SkillTreeNodeDef } from '../../../shared/skillTree';
import type { BackgroundDef } from '../../../shared/bio';
import {
  getEffectiveSkillCooldown,
  getEffectiveSkillMpCost,
  getEffectiveSystemActiveCooldown,
} from '../../../shared/alchemy';
import { STATIC_ITEMS } from '../../../shared/items';
import { SKILL_MAP } from '../../../shared/skills';
import { RARITY_COLOR, RARITY_LABEL, STAT_KEYS, STAT_META } from '../../../shared/stats';
import { RANK_META, toRankTier } from '../../../shared/ranks';
import { SYSTEM_GENRE_META } from '../../../shared/systems';
import { getTalentRank } from '../../../shared/talents';
import { ZONES } from '../../../shared/zones';
import type { SystemTooltipBullet, SystemTooltipData } from '../components/SystemTooltip';

const AILMENT_LABELS: Record<string, string> = {
  poison: 'Độc Tố',
  bleed: 'Chảy Máu',
  burn: 'Bỏng / Say Nắng',
  chill: 'Tê Cóng',
  miasma: 'Ma Khí',
};

function formatSignedPct(val: number, suffix: string): string {
  const rounded = Math.round(val);
  return `${rounded > 0 ? '+' : ''}${rounded}% ${suffix}`;
}

function formatStatMap(stats?: Partial<Record<StatKey, number>>): string {
  if (!stats) return '';
  return STAT_KEYS.filter((k) => stats[k])
    .map((k) => `${(stats[k] ?? 0) > 0 ? '+' : ''}${stats[k]} ${STAT_META[k].short}`)
    .join(', ');
}

export function buildRaceTooltip(race: RaceDef): SystemTooltipData {
  const rankMeta = RANK_META[race.rank];
  const sigSkill = SKILL_MAP[race.signatureSkillId];
  const bullets: SystemTooltipBullet[] = [];

  const flatStr = formatStatMap(race.statBonuses);
  if (flatStr) {
    bullets.push({ label: 'Chỉ số gốc', value: flatStr, color: race.rank === 'F' ? '#fda4af' : '#4ade80' });
  }

  const pctParts: string[] = [];
  const p = race.pctBonuses;
  if (p.hpPct) pctParts.push(formatSignedPct(p.hpPct, 'HP'));
  if (p.mpPct) pctParts.push(formatSignedPct(p.mpPct, 'MP'));
  if (p.atkPct) pctParts.push(formatSignedPct(p.atkPct, 'Công'));
  if (p.defPct) pctParts.push(formatSignedPct(p.defPct, 'DEF'));
  if (p.speedPct) pctParts.push(formatSignedPct(p.speedPct, 'Tốc'));
  if (p.critPct) pctParts.push(formatSignedPct(p.critPct, 'Bạo'));
  if (p.dodgePct) pctParts.push(formatSignedPct(p.dodgePct, 'Né'));
  if (p.lifestealPct) pctParts.push(formatSignedPct(p.lifestealPct, 'Hút Máu'));
  if (p.mpRegenFlat) pctParts.push(`${p.mpRegenFlat > 0 ? '+' : ''}${p.mpRegenFlat} MP/s`);
  if (pctParts.length > 0) {
    bullets.push({ label: 'Nội tại %', value: pctParts.join(' • '), color: '#38bdf8' });
  }

  const survParts: string[] = [];
  if (race.survivalBonuses.hungerDrainMult && race.survivalBonuses.hungerDrainMult !== 1) {
    const delta = Math.round((race.survivalBonuses.hungerDrainMult - 1) * 100);
    survParts.push(`${delta > 0 ? '+' : ''}${delta}% Đói`);
  }
  if (race.survivalBonuses.thirstDrainMult && race.survivalBonuses.thirstDrainMult !== 1) {
    const delta = Math.round((race.survivalBonuses.thirstDrainMult - 1) * 100);
    survParts.push(`${delta > 0 ? '+' : ''}${delta}% Khát`);
  }
  if (race.survivalBonuses.immuneAilments?.length) {
    survParts.push(
      `Miễn: ${race.survivalBonuses.immuneAilments.map((a) => AILMENT_LABELS[a] ?? a).join(', ')}`
    );
  }
  if (survParts.length > 0) {
    bullets.push({ label: 'Sinh tồn', value: survParts.join(' • '), color: '#fbbf24' });
  }

  if (sigSkill) {
    bullets.push({
      label: 'Tuyệt kỹ bản mệnh',
      value: `${sigSkill.name} (${sigSkill.description})`,
      color: sigSkill.color,
    });
  }

  const homeLabel =
    race.homeZones.length >= 16
      ? `Tất cả ${race.homeZones.length} khu vực (Miễn nhập cảnh toàn Vạn Giới)`
      : race.homeZones.map((z) => ZONES[z]?.name ?? z).join(', ');
  bullets.push({ label: 'Lãnh địa miễn nhập cảnh', value: homeLabel, color: '#a78bfa' });

  return {
    category: 'CHỦNG TỘC',
    title: `${race.icon} ${race.name}`,
    subtitle: race.title,
    badge: race.isSupreme ? '👑 CHÍ TÔN SSS' : race.rank === 'F' ? '💀 PHẾ VẬT F' : `Cấp ${race.rank}`,
    badgeColor: rankMeta.color,
    accentColor: race.color,
    description: race.shortDesc,
    bullets,
    lore: race.lore,
    hint: race.isSupreme
      ? 'Chủng tộc siêu hiếm bậc SSS Chí Tôn — thống trị mọi địa hình & chỉ số vượt trội!'
      : race.rank === 'F'
        ? 'Chủng tộc hạ đẳng bậc F — khởi đầu đầy bất lợi, phải dựa vào kỹ năng và đan dược để sinh tồn.'
        : 'Thành viên bản tộc tự do đi vào lãnh địa của mình không cần phù chú.',
  };
}

export function buildOriginTooltip(origin: OriginDef): SystemTooltipData {
  const rankMeta = RANK_META[origin.rank];
  const bullets: SystemTooltipBullet[] = [
    { label: 'Linh Thạch khởi đầu', value: `+${origin.starterGoldBonus.toLocaleString()} LT`, color: '#facc15' },
  ];

  const flatStr = formatStatMap(origin.permStatBonus);
  if (flatStr) {
    bullets.push({ label: 'Chỉ số vĩnh viễn', value: flatStr, color: origin.rank === 'F' ? '#fda4af' : '#4ade80' });
  }

  if (origin.pctBonus) {
    const op = origin.pctBonus;
    const pctStr = [
      op.hpPct ? formatSignedPct(op.hpPct, 'HP') : '',
      op.mpPct ? formatSignedPct(op.mpPct, 'MP') : '',
      op.atkPct ? formatSignedPct(op.atkPct, 'Công') : '',
      op.critPct ? formatSignedPct(op.critPct, 'Bạo') : '',
      op.expPct ? formatSignedPct(op.expPct, 'EXP') : '',
      op.goldPct ? formatSignedPct(op.goldPct, 'Vàng') : '',
    ]
      .filter(Boolean)
      .join(' • ');
    if (pctStr) bullets.push({ label: 'Thiên bẩm %', value: pctStr, color: '#38bdf8' });
  }

  const starterNames: string[] = [];
  const mainItem = STATIC_ITEMS[origin.starterItemId];
  if (mainItem) starterNames.push(`${mainItem.icon} ${mainItem.name} x1`);
  for (const ex of origin.extraStarterItems ?? []) {
    const it = STATIC_ITEMS[ex.id];
    if (it) starterNames.push(`${it.icon} ${it.name} x${ex.count}`);
  }
  if (starterNames.length > 0) {
    bullets.push({ label: 'Vật phẩm kèm theo', value: starterNames.join(', '), color: '#c084fc' });
  }

  return {
    category: 'XUẤT THÂN',
    title: `${origin.icon} ${origin.name}`,
    subtitle: origin.shortTag,
    badge: origin.isSupreme ? '👑 CHÍ TÔN SSS' : origin.rank === 'F' ? '💀 PHẾ VẬT F' : `Cấp ${origin.rank}`,
    badgeColor: rankMeta.color,
    accentColor: origin.color,
    description: origin.bonusSummary,
    bullets,
    lore: origin.lore,
    hint: 'Quyết định tuyến cốt truyện riêng 5 chương và phần thưởng mở đầu.',
  };
}

export function buildBackgroundTooltip(bg: BackgroundDef): SystemTooltipData {
  const rankMeta = RANK_META[bg.rank];
  const bullets: SystemTooltipBullet[] = [
    { label: 'Nơi xuất thân', value: bg.birthplace, color: '#38bdf8' },
  ];
  const flatStr = formatStatMap(bg.bonusStat);
  if (flatStr) {
    bullets.push({ label: 'Ảnh hưởng chỉ số', value: flatStr, color: bg.rank === 'F' ? '#fda4af' : '#4ade80' });
  }
  if (bg.pctBonus) {
    const bp = bg.pctBonus;
    const pctStr = [
      bp.hpPct ? formatSignedPct(bp.hpPct, 'HP') : '',
      bp.mpPct ? formatSignedPct(bp.mpPct, 'MP') : '',
      bp.atkPct ? formatSignedPct(bp.atkPct, 'Công') : '',
      bp.expPct ? formatSignedPct(bp.expPct, 'EXP') : '',
      bp.goldPct ? formatSignedPct(bp.goldPct, 'Vàng') : '',
      bp.critPct ? formatSignedPct(bp.critPct, 'Bạo') : '',
    ]
      .filter(Boolean)
      .join(' • ');
    if (pctStr) bullets.push({ label: 'Ảnh hưởng %', value: pctStr, color: '#fbbf24' });
  }

  return {
    category: 'BỐI CẢNH',
    title: bg.title,
    subtitle: `Xuất xứ: ${bg.birthplace}`,
    badge: bg.isSupreme ? '👑 CHÍ TÔN SSS' : bg.rank === 'F' ? '💀 PHẾ VẬT F' : `Cấp ${bg.rank}`,
    badgeColor: rankMeta.color,
    accentColor: rankMeta.color,
    description: bg.traitNote,
    bullets,
    lore: bg.storyHook,
    hint: 'Kết hợp với Độ Tuổi & Giới Tính để tạo nên nền tảng thể chất ban đầu.',
  };
}

export function buildTalentTooltip(talent: TalentDef): SystemTooltipData {
  const rank = getTalentRank(talent);
  const rankMeta = RANK_META[rank];
  const col = talent.isSupreme || rank === 'F' ? rankMeta.color : RARITY_COLOR[talent.rarity];
  const bullets: SystemTooltipBullet[] = [];
  const ef = talent.effects;

  const flat = formatStatMap(ef.statFlat);
  if (flat) bullets.push({ label: 'Chỉ số phẳng', value: flat, color: rank === 'F' ? '#fda4af' : '#4ade80' });

  if (ef.statPct) {
    const pct = STAT_KEYS.filter((k) => ef.statPct?.[k])
      .map((k) => formatSignedPct((ef.statPct?.[k] ?? 0) * 100, STAT_META[k].short))
      .join(', ');
    if (pct) bullets.push({ label: 'Thay đổi % chỉ số', value: pct, color: '#38bdf8' });
  }

  const combatEffects = [
    ef.hpPct ? formatSignedPct(ef.hpPct * 100, 'HP') : '',
    ef.mpPct ? formatSignedPct(ef.mpPct * 100, 'MP') : '',
    ef.critRate ? formatSignedPct(ef.critRate * 100, 'Bạo') : '',
    ef.critMult ? formatSignedPct(ef.critMult * 100, 'ST Bạo') : '',
    ef.dodgeRate ? formatSignedPct(ef.dodgeRate * 100, 'Né') : '',
    ef.lifesteal ? formatSignedPct(ef.lifesteal * 100, 'Hút Máu') : '',
    ef.reflectPct ? formatSignedPct(ef.reflectPct * 100, 'Phản Đòn') : '',
    ef.cooldownReduction
      ? `${ef.cooldownReduction > 0 ? '-' : '+'}${Math.abs(Math.round(ef.cooldownReduction * 100))}% Hồi Chiêu`
      : '',
    ef.expMult ? formatSignedPct(ef.expMult * 100, 'EXP') : '',
    ef.goldMult ? formatSignedPct(ef.goldMult * 100, 'Vàng') : '',
    ef.maxActivePets ? `${ef.maxActivePets > 0 ? '+' : ''}${ef.maxActivePets} Ô Pet` : '',
    ef.petPowerMult ? formatSignedPct(ef.petPowerMult * 100, 'Sức mạnh Pet') : '',
    ef.farmSpeedMult ? formatSignedPct(ef.farmSpeedMult * 100, 'Trồng Trọt') : '',
    ef.tradeSellMult ? formatSignedPct(ef.tradeSellMult * 100, 'Giá Bán') : '',
    ef.tradeBuyMult ? formatSignedPct(ef.tradeBuyMult * 100, 'Giá Mua') : '',
    ef.craftTierBonus ? `+${ef.craftTierBonus} Bậc Rèn/Đan` : '',
  ]
    .filter(Boolean)
    .join(' • ');
  if (combatEffects) {
    bullets.push({ label: 'Hiệu ứng đặc biệt', value: combatEffects, color: '#fbbf24' });
  }

  return {
    category: 'THIÊN PHÚ',
    title: talent.name,
    subtitle: `Hạng ${rank} • ${RARITY_LABEL[talent.rarity]} • Nhóm ${talent.category.toUpperCase()}`,
    badge: talent.isSupreme ? '👑 CHÍ TÔN SSS' : rank === 'F' ? '💀 PHẾ VẬT F' : `Hạng ${rank}`,
    badgeColor: rankMeta.color,
    accentColor: col,
    description: talent.description,
    bullets,
    hint: talent.isSupreme
      ? 'Thiên phú Chí Tôn cực hiếm — mang sức mạnh vượt giới hạn thông thường!'
      : rank === 'F'
        ? 'Thiên phú Phế Vật (F) — mang dị tật hoặc thói quen xấu gây cản trở tu luyện.'
        : 'Nội tại kích hoạt vĩnh viễn theo nhân vật.',
  };
}

export function buildSystemTooltip(sys: SystemDef): SystemTooltipData {
  const rankMeta = RANK_META[sys.rank];
  const genreMeta = SYSTEM_GENRE_META[sys.genre];
  const sigSkill = SKILL_MAP[sys.signatureSkillId];

  const bullets: SystemTooltipBullet[] = [
    { label: 'Thể loại', value: `${genreMeta.icon} ${genreMeta.label}`, color: genreMeta.color },
    { label: 'Nội tại', value: sys.passiveDesc, color: '#4ade80' },
    {
      label: `Tuyệt kỹ Hệ Thống [T] (${getEffectiveSystemActiveCooldown(sys.activeCooldown)}s)`,
      value: `${sys.activeSkillName}: ${sys.activeSkillDesc}`,
      color: '#fbbf24',
    },
  ];

  if (sigSkill) {
    bullets.push({
      label: 'Chiêu thức kèm theo',
      value: `${sigSkill.name} — ${sigSkill.description}`,
      color: sigSkill.color,
    });
  }

  if (sys.debuffs.length > 0) {
    bullets.push({
      label: 'Tác dụng phụ (Hóa giải khi nâng cấp)',
      value: sys.debuffs.map((d) => d.label).join(' | '),
      color: '#fb7185',
    });
  }

  return {
    category: 'HỆ THỐNG',
    title: `${sys.icon} ${sys.name}`,
    subtitle: sys.tagline,
    badge: `Cấp ${sys.rank}`,
    badgeColor: rankMeta.color,
    accentColor: sys.color,
    description: sys.gameplayStyle,
    bullets,
    hint: `Nhiệm vụ nâng cấp: ${sys.missionLabel} (${sys.missionTarget})`,
  };
}

export function buildSkillTooltip(
  skill: SkillDef,
  char?: CharacterState | null,
  derived?: DerivedStats | null
): SystemTooltipData {
  const col = RARITY_COLOR[skill.rarity];
  const mpCost = getEffectiveSkillMpCost(skill.mpCost, derived?.mpCostMult ?? 1);
  const mastery = char?.skillMastery?.[skill.id];
  const skRank = mastery?.rank ?? toRankTier(skill.rarity);
  const cd = getEffectiveSkillCooldown(
    skill.cooldown,
    RANK_META[skRank].skillCdMult,
    derived?.cooldownReduction ?? 0
  );

  const bullets: SystemTooltipBullet[] = [
    { label: 'Hệ phái', value: skill.archetype, color: '#38bdf8' },
    { label: 'Tiêu hao MP', value: `${mpCost} MP (Gốc ${skill.mpCost})`, color: '#60a5fa' },
    { label: 'Hồi chiêu', value: `${cd}s`, color: '#fbbf24' },
    { label: 'Uy lực chiêu', value: `${Math.round(skill.powerScale * 100)}% theo ${skill.scalingStat.toUpperCase()}`, color: '#f87171' },
    {
      label: 'Phạm vi / Bán kính',
      value: `${skill.range}px${skill.radius ? ` / ${skill.radius}px` : ''}`,
      color: '#cbd5e1',
    },
  ];

  if (skill.statusEffect) {
    bullets.push({ label: 'Hiệu ứng', value: skill.statusEffect.toUpperCase(), color: '#c084fc' });
  }
  if (mastery) {
    bullets.push({
      label: 'Độ thuần thục',
      value: `Hạng ${mastery.rank} (${mastery.mastery}/${mastery.maxMastery})`,
      color: '#4ade80',
    });
  }

  return {
    category: 'KỸ NĂNG',
    title: skill.name,
    subtitle: `Dạng chiêu: ${skill.behavior}`,
    badge: RARITY_LABEL[skill.rarity],
    badgeColor: col,
    accentColor: skill.color,
    description: skill.description,
    bullets,
    hint: 'Giữ phím chiêu thức để hiện vùng đánh hitbox & xoay theo hướng di chuyển / con trỏ!',
  };
}

export function buildItemTooltip(
  item:
    | ItemInstance
    | {
        name: string;
        icon: string;
        rarity: Rarity;
        category: string;
        description?: string;
        basePrice?: number;
        basePower?: number;
        quantity?: number;
        enhanceLevel?: number;
        affixes?: Array<{ label: string }>;
        effect?: ItemInstance['effect'];
      }
): SystemTooltipData {
  const col = RARITY_COLOR[item.rarity] ?? '#38bdf8';
  const bullets: SystemTooltipBullet[] = [];

  if (item.quantity !== undefined) {
    bullets.push({ label: 'Số lượng', value: `x${item.quantity}`, color: '#cbd5e1' });
  }
  if (item.basePower) {
    bullets.push({
      label: 'Lực chiến trang bị',
      value: `+${item.basePower}${item.enhanceLevel ? ` (+${item.enhanceLevel} cường hóa)` : ''}`,
      color: '#4ade80',
    });
  }
  if (item.affixes?.length) {
    bullets.push({
      label: 'Dòng thuộc tính ẩn',
      value: item.affixes.map((a) => a.label).join(' • '),
      color: '#c084fc',
    });
  }

  const ef = item.effect;
  if (ef) {
    const restoreParts = [
      ef.healHp ? `+${ef.healHp} HP` : '',
      ef.healMp ? `+${ef.healMp} MP` : '',
      ef.restoreHunger ? `+${ef.restoreHunger} No` : '',
      ef.restoreThirst ? `+${ef.restoreThirst} Nước` : '',
      ef.reviveHpPct ? `Hồi sinh ${Math.round(ef.reviveHpPct * 100)}% HP` : '',
      ef.nearDeathHealPct ? `Hộ mệnh ${Math.round(ef.nearDeathHealPct * 100)}% HP` : '',
    ]
      .filter(Boolean)
      .join(' • ');
    if (restoreParts) bullets.push({ label: 'Công dụng', value: restoreParts, color: '#34d399' });
  }

  if (item.basePrice !== undefined) {
    bullets.push({ label: 'Giá cơ bản', value: `${item.basePrice.toLocaleString()} LT`, color: '#facc15' });
  }

  return {
    category: 'VẬT PHẨM',
    title: `${item.icon} ${item.name}`,
    subtitle: `Loại: ${item.category.toUpperCase()}`,
    badge: RARITY_LABEL[item.rarity] ?? item.rarity,
    badgeColor: col,
    accentColor: col,
    description: item.description || 'Vật phẩm từ Vạn Giới Hệ Thống.',
    bullets,
  };
}

export function buildStatTooltip(statKey: StatKey, baseVal: number, totalVal?: number): SystemTooltipData {
  const meta = STAT_META[statKey];
  const bullets: SystemTooltipBullet[] = [
    { label: 'Điểm gốc', value: `${Math.round(baseVal)}`, color: '#cbd5e1' },
  ];
  if (totalVal !== undefined) {
    bullets.push({ label: 'Tổng sau cộng dồn', value: `${Math.round(totalVal)}`, color: meta.color });
  }
  return {
    category: 'THUỘC TÍNH',
    title: meta.name,
    subtitle: `Mã: ${meta.short}`,
    accentColor: meta.color,
    description: meta.desc,
    bullets,
  };
}

export function buildSkillTreeNodeTooltip(
  node: SkillTreeNodeDef,
  branchName: string,
  unlocked: boolean,
  canUnlock: boolean,
  reqSkillName?: string,
  grantSkillName?: string
): SystemTooltipData {
  const bullets: SystemTooltipBullet[] = [
    { label: 'Nhánh', value: branchName, color: '#38bdf8' },
    { label: 'Tầng', value: `Tầng ${node.tier}`, color: '#cbd5e1' },
    { label: 'Chi phí', value: `${node.costSp} Điểm Kỹ Năng`, color: '#facc15' },
  ];
  const flatStr = formatStatMap(node.statBonuses);
  if (flatStr) bullets.push({ label: 'Cộng chỉ số', value: flatStr, color: '#4ade80' });
  const np = node.pctBonuses;
  if (np) {
    const pctStr = [
      np.hpPct ? `+${np.hpPct}% HP` : '',
      np.mpPct ? `+${np.mpPct}% MP` : '',
      np.atkPct ? `+${np.atkPct}% Công` : '',
      np.defPct ? `+${np.defPct}% DEF` : '',
      np.speedPct ? `+${np.speedPct}% Tốc` : '',
      np.critPct ? `+${np.critPct}% Bạo` : '',
      np.critDmgPct ? `+${np.critDmgPct}% ST Bạo` : '',
      np.dodgePct ? `+${np.dodgePct}% Né` : '',
      np.lifestealPct ? `+${np.lifestealPct}% Hút Máu` : '',
      np.skillDmgPct ? `+${np.skillDmgPct}% ST Chiêu` : '',
    ]
      .filter(Boolean)
      .join(' • ');
    if (pctStr) bullets.push({ label: 'Nội tại %', value: pctStr, color: '#38bdf8' });
  }
  if (grantSkillName) {
    bullets.push({ label: 'Mở khóa chiêu mới', value: grantSkillName, color: '#fbbf24' });
  }
  if (reqSkillName) {
    bullets.push({ label: 'Điều kiện tiên quyết', value: reqSkillName, color: '#f472b6' });
  }
  return {
    category: 'CÂY KỸ NĂNG',
    title: `${node.icon} ${node.name}`,
    subtitle: unlocked ? '✓ ĐÃ LĨNH NGỘ' : canUnlock ? 'Sẵn sàng lĩnh ngộ' : 'Chưa đủ điều kiện',
    badge: `Tầng ${node.tier}`,
    badgeColor: unlocked ? '#4ade80' : '#38bdf8',
    accentColor: unlocked ? '#4ade80' : '#38bdf8',
    description: node.desc,
    bullets,
  };
}

export function buildProfessionTooltip(
  prof: import('../../../shared/professions').ProfessionDef,
  unlocked: boolean,
  missingText?: string
): SystemTooltipData {
  const reqStr = Object.entries(prof.requirements)
    .map(([k, v]) => `${STAT_META[k as StatKey]?.short ?? k.toUpperCase()} ≥ ${v}`)
    .join(' • ');
  return {
    category: 'NGHỀ NGHIỆP',
    title: `${prof.icon} ${prof.name}`,
    subtitle: unlocked ? '✓ Đã nhậm chức' : missingText ? `Thiếu: ${missingText}` : 'Đủ điều kiện mở khóa',
    badge: unlocked ? 'ĐÃ MỞ' : 'CHƯA MỞ',
    badgeColor: unlocked ? '#4ade80' : missingText ? '#fb7185' : '#facc15',
    accentColor: prof.color,
    description: prof.shortDesc,
    bullets: [
      { label: 'Yêu cầu chỉ số cơ bản', value: reqStr, color: missingText ? '#fb7185' : '#4ade80' },
      { label: 'Quyền lợi nghề', value: prof.benefitSummary, color: '#fbbf24' },
    ],
    hint: 'Tăng chỉ số cơ bản bằng điểm tự do [I] hoặc Đan dược để đạt điều kiện nghề!',
  };
}

export function buildTitleTooltip(
  title: import('../../../shared/titles').TitleDef,
  unlocked: boolean,
  equipped: boolean
): SystemTooltipData {
  const col = RARITY_COLOR[title.rarity];
  const bullets: SystemTooltipBullet[] = [
    { label: 'Nguồn mở khóa', value: title.sourceLabel, color: '#cbd5e1' },
  ];
  const flatStr = formatStatMap(title.statBonuses);
  if (flatStr) bullets.push({ label: 'Cộng chỉ số', value: flatStr, color: '#4ade80' });
  const sb = title.specialBonuses;
  if (sb) {
    const sp = [
      sb.hpPct ? `+${sb.hpPct}% HP` : '',
      sb.mpPct ? `+${sb.mpPct}% MP` : '',
      sb.atkPct ? `+${sb.atkPct}% Công` : '',
      sb.defPct ? `+${sb.defPct}% DEF` : '',
      sb.critPct ? `+${sb.critPct}% Bạo` : '',
      sb.critDmgPct ? `+${sb.critDmgPct}% ST Bạo` : '',
      sb.dodgePct ? `+${sb.dodgePct}% Né` : '',
      sb.lifestealPct ? `+${sb.lifestealPct}% Hút máu` : '',
      sb.speedPct ? `+${sb.speedPct}% Tốc` : '',
      sb.expPct ? `+${sb.expPct}% EXP` : '',
      sb.goldPct ? `+${sb.goldPct}% Vàng` : '',
      sb.cdrPct ? `-${sb.cdrPct}% Hồi chiêu` : '',
      sb.capturePct ? `+${sb.capturePct}% Bắt Pet` : '',
      sb.petPowerPct ? `+${sb.petPowerPct}% Sức mạnh Pet` : '',
      sb.farmSpeedPct ? `+${sb.farmSpeedPct}% Tốc độ trồng` : '',
      sb.mpRegenFlat ? `+${sb.mpRegenFlat} MP/s` : '',
    ]
      .filter(Boolean)
      .join(' • ');
    if (sp) bullets.push({ label: 'Thuộc tính đặc biệt', value: sp, color: '#facc15' });
  }
  return {
    category: 'DANH HIỆU',
    title: `${title.icon} ${title.name}`,
    subtitle: equipped ? '★ Đang trang bị' : unlocked ? 'Đã mở khóa' : 'Chưa mở khóa',
    badge: RARITY_LABEL[title.rarity],
    badgeColor: col,
    accentColor: col,
    description: title.desc,
    bullets,
    hint: 'Mỗi danh hiệu sở hữu cộng thêm +1% HP/Công/Thủ (tối đa +15%)!',
  };
}
