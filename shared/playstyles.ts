import type { SkillBehavior, SkillDef, SystemId, ZoneId } from './types';

/** Ten ways to fight. Each of the 108 systems belongs to exactly one. */
export type PlaystyleId =
  | 'berserk' | 'gambler' | 'venom' | 'guardian' | 'summoner'
  | 'element' | 'assassin' | 'control' | 'healer' | 'tycoon';

export interface PlaystyleDef {
  id: PlaystyleId;
  name: string;
  /** Always-on effect in battle. */
  passive: string;
  /** What the system's ultimate does. */
  ultimate: string;
  /** Short hint under the ultimate button. */
  short: string;
}

export const PLAYSTYLES: Record<PlaystyleId, PlaystyleDef> = {
  berserk: {
    id: 'berserk', name: 'Huyết chiến', short: 'Đổi máu, chém mạnh',
    passive: 'Máu dưới 50%: +25% sát thương.',
    ultimate: 'Mất 12% HP, chém một mục tiêu cực mạnh. Càng mất nhiều máu càng đau, hút lại 30%.',
  },
  gambler: {
    id: 'gambler', name: 'Đổ mệnh', short: 'Tung xúc xắc x0,4–x3',
    passive: 'Đánh thường có 15% cơ hội nhân đôi sát thương.',
    ultimate: 'Tung 1 xúc xắc: 1 điểm chỉ x0,4 sát thương, 6 điểm là x3 lên cả bầy.',
  },
  venom: {
    id: 'venom', name: 'Độc sư', short: 'Gieo độc cả bầy',
    passive: 'Đánh thường có 35% cơ hội gây độc.',
    ultimate: 'Gieo độc cả bầy. Mục tiêu đã dính độc thì độc phát nổ.',
  },
  guardian: {
    id: 'guardian', name: 'Kim cang', short: 'Khiên lớn, phản đòn',
    passive: 'Khiên khi Thủ tăng gấp đôi.',
    ultimate: 'Dựng khiên 30% HP, phản 50% sát thương trong lượt này và nện cả bầy theo giáp.',
  },
  summoner: {
    id: 'summoner', name: 'Triệu hồi', short: 'Gọi trợ thủ 3 lượt',
    passive: 'Linh thú đánh mạnh hơn 25%.',
    ultimate: 'Gọi trợ thủ đánh cùng bạn trong 3 lượt.',
  },
  element: {
    id: 'element', name: 'Nguyên tố', short: 'Đốt cháy cả bầy',
    passive: 'Mục tiêu đang cháy nhận thêm 20% sát thương.',
    ultimate: 'Giáng đòn lớn lên cả bầy và đốt cháy 3 lượt.',
  },
  assassin: {
    id: 'assassin', name: 'Ám ảnh', short: 'Chắc chắn bạo kích',
    passive: 'Đòn đầu lên mục tiêu còn đầy máu: +35% sát thương.',
    ultimate: 'Một đòn chắc chắn trúng và bạo kích. Hạ được mục tiêu thì hồi chiêu chỉ còn 1 lượt.',
  },
  control: {
    id: 'control', name: 'Thời không', short: 'Làm chậm, ngắt chiêu',
    passive: 'Đánh thường có 30% cơ hội làm chậm.',
    ultimate: 'Làm chậm cả bầy, 60% choáng, và ngắt đòn đang tụ lực của thủ lĩnh.',
  },
  healer: {
    id: 'healer', name: 'Linh dược', short: 'Hồi 32% HP',
    passive: 'Thủ hồi thêm 6% HP.',
    ultimate: 'Hồi 32% HP, lượng hồi cũng hóa thành sát thương lên mục tiêu.',
  },
  tycoon: {
    id: 'tycoon', name: 'Phú hào', short: 'Ném tiền vào mặt địch',
    passive: 'Nhận thêm 20% Linh Thạch sau trận.',
    ultimate: 'Ném Linh Thạch vào cả bầy. Đủ tiền thì sát thương tăng 60%.',
  },
};

const GROUPS: Record<PlaystyleId, string> = {
  berserk: 'debt_curse blood_arena_sys one_slash virus_evolve ancient_god_blood_sys multiverse_arena_sys villain mutation kitchen_knife_sys infinite_primordial_evo blood_bank_broker_sys',
  gambler: 'gacha fate_dice god_choice glitch_bug_tester_sys lost_wanderer life_sim chat_group coupon_hoarder_sys broken_radar copy stock_god',
  venom: 'pill_cauldron poison_brewer_sys mosquito_aura eternal_sneeze expired_ration_sys bio_dome_oasis_sys rat_exterminator_sys farm_god nether_treasury_vault_sys hundredfold_harvest_sys',
  guardian: 'shelter reflect imperial_guard_sys bunker_prepper_sys survival_fort_sys signin immortal_genesis_ark_sys enhance karma_reversal_heaven_sys night_watchman_sys fitness_jogger_sys',
  summoner: 'necromancer beast_tamer apocalypse_base sci_tech battle_puppet_sys forge_god ark_zero_survival_sys wasteland_merc_sys mecha_pilot formation autofarm_macro_sys',
  element: 'nuclear_core all_fire_alchemy_sys thunder_verdict_sys world_creator supreme_dao_fruit_sys astral_dreamscape_sys primordial_dragon_soul_sys river_angler_sys study_god scavenger idle_max immortal_slumber_dao_sys exp_orb_collector_sys root_admin_console_sys',
  assassin: 'shadow_assassin_sys hundred_crit sword_intent_stack_sys ten_thousand_swords_vault bounty_hunter_sys shadow_smuggler_sys thief_god packet_sniffer_hack_sys shipper sect_sweeper rusty_hoe',
  control: 'time_loop universe_law_editor quantum_cheat_engine_sys void_teleport_sys devour procrastinator cloud_bed_immortal_sys live_stream imperial_sovereign_sys eternal_bedtime_emperor_sys storyteller_coin_sys sleepwalk_hustler_sys scrap_recycling_boss_sys',
  healer: 'doctor_urban miracle_healer_sys gourmet tea_ceremony_sys hammock_nap_dao_sys hibernation_pod_sys superstar',
  tycoon: 'tycoon merchant cleaner multiverse_commerce_emperor central_bank_printer_sys omniverse_reserve_bank_sys crypto_spirit_miner_sys black_auction_sys street_stall_mogul_sys',
};

const SYSTEM_PLAYSTYLE = new Map<string, PlaystyleId>();
for (const [style, ids] of Object.entries(GROUPS) as Array<[PlaystyleId, string]>) {
  for (const id of ids.split(' ')) SYSTEM_PLAYSTYLE.set(id, style);
}

export function hasExplicitPlaystyle(systemId: string): boolean {
  return SYSTEM_PLAYSTYLE.has(systemId);
}

export function getPlaystyle(systemId: SystemId | string): PlaystyleDef {
  return PLAYSTYLES[SYSTEM_PLAYSTYLE.get(systemId) ?? 'element'];
}

/** What a skill does besides raw damage; keyed by the behaviour the skill already declares. */
export interface SkillTrait {
  label: string;
  dmgMult?: number;
  hits?: number;
  lifesteal?: number;
  selfHpCostPct?: number;
  /** Share of enemy defence ignored; also breaks a guarding enemy. */
  pierce?: number;
  /** Share of the damage dealt to everyone else. */
  splash?: number;
  /** Extra damage per additional target already struck. */
  chain?: number;
  inflict?: { kind: 'burn' | 'poison' | 'bleed' | 'stun' | 'slow'; chance: number };
  allyTurns?: number;
  reflect?: number;
  evade?: boolean;
  shieldPct?: number;
  healPct?: number;
}

export const SKILL_TRAITS: Partial<Record<SkillBehavior, SkillTrait>> = {
  projectile: { label: 'Chuẩn xác' },
  multi_shot: { label: 'Bắn cả bầy' },
  melee_arc: { label: 'Văng 40%', splash: 0.4 },
  dash_strike: { label: 'Phá giáp', pierce: 0.5 },
  boomerang: { label: 'Đánh 2 lần', hits: 2, dmgMult: 0.6 },
  chain_lightning: { label: 'Nảy tăng dần', chain: 0.25 },
  drain_beam: { label: 'Hút máu 35%', lifesteal: 0.35 },
  blood_nova: { label: 'Tốn 6% HP', dmgMult: 1.35, selfHpCostPct: 0.06, inflict: { kind: 'bleed', chance: 60 } },
  meteor_rain: { label: 'Cả bầy, cháy', inflict: { kind: 'burn', chance: 45 } },
  black_hole: { label: 'Cả bầy, chậm', dmgMult: 0.9, inflict: { kind: 'slow', chance: 80 } },
  time_freeze: { label: 'Ngắt chiêu', inflict: { kind: 'stun', chance: 70 } },
  aoe_self: { label: 'Cả bầy' },
  aoe_cursor: { label: 'Cả bầy' },
  orbit_blades: { label: 'Kèm khiên 8%', shieldPct: 0.08 },
  trap: { label: 'Chậm chắc chắn', inflict: { kind: 'slow', chance: 100 } },
  produce_bomb: { label: 'Văng 60%', splash: 0.6 },
  summon_minion: { label: 'Trợ thủ 3 lượt', dmgMult: 0.7, allyTurns: 3 },
  turret: { label: 'Trợ thủ 3 lượt', dmgMult: 0.7, allyTurns: 3 },
  shield_reflect: { label: 'Khiên, phản 40%', shieldPct: 0.2, reflect: 0.4 },
  blink: { label: 'Né đòn kế', evade: true, healPct: 0.06 },
  buff_pets: { label: 'Hồi máu, khiên', shieldPct: 0.12, healPct: 0.15 },
  formation: { label: 'Khiên 26%', shieldPct: 0.26, healPct: 0.08 },
};

export function getSkillTrait(skill: SkillDef | null | undefined): SkillTrait {
  return (skill && SKILL_TRAITS[skill.behavior]) || { label: '' };
}

/** Signature mechanics of zone bosses. */
export type BossKitId = 'eruption' | 'frost' | 'soul_drain' | 'judgement' | 'pack_call' | 'armor';

export interface BossKitDef {
  id: BossKitId;
  name: string;
  hint: string;
}

export const BOSS_KITS: Record<BossKitId, BossKitDef> = {
  eruption: { id: 'eruption', name: 'Tụ hỏa', hint: 'Cứ 4 lượt thủ lĩnh tụ hỏa 2 lượt. Phá hết lá chắn để ngắt, không kịp thì Thủ.' },
  frost: { id: 'frost', name: 'Hàn khí', hint: 'Cứ 3 lượt thủ lĩnh đóng băng: mọi chiêu của bạn hồi chậm thêm 1 lượt.' },
  soul_drain: { id: 'soul_drain', name: 'Hút hồn', hint: 'Thủ lĩnh hồi máu theo sát thương gây ra. Làm nó cháy, chảy máu hoặc trúng độc để chặn.' },
  judgement: { id: 'judgement', name: 'Lôi kiếp', hint: 'Khi bị đánh dấu, lượt sau sét giáng rất nặng. Thủ để hóa giải.' },
  pack_call: { id: 'pack_call', name: 'Gọi bầy', hint: 'Còn 60% và 30% máu, thủ lĩnh gọi thêm đàn em.' },
  armor: { id: 'armor', name: 'Thiết giáp', hint: 'Có 4 lớp giáp, mỗi lớp giảm 65% sát thương một đòn. Chiêu đánh nhiều lần hoặc phá giáp bóc nhanh hơn.' },
};

const ZONE_BOSS_KIT: Partial<Record<ZoneId, BossKitId>> = {
  volcano: 'eruption', demon_realm: 'eruption',
  glacier: 'frost', deep_ocean: 'frost',
  poison_swamp: 'soul_drain', ghost_nether: 'soul_drain', chaos_abyss: 'soul_drain',
  thunder_plains: 'judgement', heaven_realm: 'judgement', sky_islands: 'judgement',
  urban_ruins: 'armor',
};

export function getBossKitForZone(zoneId: ZoneId): BossKitId {
  return ZONE_BOSS_KIT[zoneId] ?? 'pack_call';
}
