import type { CharacterState, CheatArchetype, OfflineSleepReport, RankTier, StatKey, SystemGenre, SystemId } from './types';
import { applyExpGain, getStandardKillExp } from './leveling';
import { RANK_ORDER } from './ranks';
import { SYSTEM_MAP } from './systems';

export interface SystemCheatConfig {
  systemId: SystemId;
  archetype: CheatArchetype;
  cheatCodeName: string;
  cheatBadge: string;
  cheatSummary: string;
  rulesBroken: string[];
  activeCheatLabel: string;
  activeCheatDesc: string;
  activeCheatCooldownSec: number;
  supportsOfflineSleep: boolean;
  sleepExpPerMin: number;
  sleepGoldPerMin: number;
}

interface ArchetypeTemplate {
  archetype: CheatArchetype;
  cheatBadge: string;
  activeCheatCooldownSec: number;
  supportsOfflineSleep: boolean;
}

const ARCHETYPE_DEFAULTS: Record<CheatArchetype, ArchetypeTemplate> = {
  sleep_level: {
    archetype: 'sleep_level',
    cheatBadge: '🛌 NẰM NGỦ LÊN CẤP',
    activeCheatCooldownSec: 55,
    supportsOfflineSleep: true,
  },
  hundred_crit: {
    archetype: 'hundred_crit',
    cheatBadge: '💥 BÁCH BỘI x10–x100',
    activeCheatCooldownSec: 50,
    supportsOfflineSleep: false,
  },
  money_cheat: {
    archetype: 'money_cheat',
    cheatBadge: '💎 NẠP TIỀN MUA CẤP',
    activeCheatCooldownSec: 45,
    supportsOfflineSleep: false,
  },
  signin_cheat: {
    archetype: 'signin_cheat',
    cheatBadge: '📍 ĐIỂM DANH LẬU ĐỒ',
    activeCheatCooldownSec: 45,
    supportsOfflineSleep: false,
  },
  devour_cheat: {
    archetype: 'devour_cheat',
    cheatBadge: '🩸 NUỐT ĐỒ TĂNG CHỈ SỐ',
    activeCheatCooldownSec: 45,
    supportsOfflineSleep: false,
  },
  craft_cheat: {
    archetype: 'craft_cheat',
    cheatBadge: '⚒️ HACK 100% RÈN & CHÍN',
    activeCheatCooldownSec: 55,
    supportsOfflineSleep: false,
  },
  time_sim_cheat: {
    archetype: 'time_sim_cheat',
    cheatBadge: '⏳ BẺ CONG THỜI GIAN',
    activeCheatCooldownSec: 65,
    supportsOfflineSleep: false,
  },
  execute_cheat: {
    archetype: 'execute_cheat',
    cheatBadge: '⚔️ NHẤT ĐAO 600% & BẮT 100%',
    activeCheatCooldownSec: 50,
    supportsOfflineSleep: false,
  },
  survival_cheat: {
    archetype: 'survival_cheat',
    cheatBadge: '🛡️ MIỄN ĐÓI KHÁT & BẤT TỬ',
    activeCheatCooldownSec: 60,
    supportsOfflineSleep: false,
  },
};

const EXPLICIT_CHEAT_ARCHETYPE: Record<string, CheatArchetype> = {
  // 1. Sleep / Nằm Không Lên Cấp
  idle_max: 'sleep_level',
  procrastinator: 'sleep_level',
  tea_ceremony_sys: 'sleep_level',
  sect_sweeper: 'sleep_level',
  supreme_dao_fruit_sys: 'sleep_level',
  storyteller_coin_sys: 'sleep_level',
  exp_orb_collector_sys: 'sleep_level',
  sleepwalk_hustler_sys: 'sleep_level',
  hammock_nap_dao_sys: 'sleep_level',
  cloud_bed_immortal_sys: 'sleep_level',
  astral_dreamscape_sys: 'sleep_level',
  hibernation_pod_sys: 'sleep_level',
  immortal_slumber_dao_sys: 'sleep_level',
  eternal_bedtime_emperor_sys: 'sleep_level',

  // 2. 100x Multiplier / Luck / Karma Hack
  hundred_crit: 'hundred_crit',
  fate_dice: 'hundred_crit',
  gacha: 'hundred_crit',
  karma_reversal_heaven_sys: 'hundred_crit',
  eternal_sneeze: 'hundred_crit',
  imperial_sovereign_sys: 'hundred_crit',
  hundredfold_harvest_sys: 'hundred_crit',

  // 3. Money / Pay-to-Win Hack
  tycoon: 'money_cheat',
  stock_god: 'money_cheat',
  merchant: 'money_cheat',
  black_auction_sys: 'money_cheat',
  multiverse_commerce_emperor: 'money_cheat',
  debt_curse: 'money_cheat',
  thief_god: 'money_cheat',
  bounty_hunter_sys: 'money_cheat',
  coupon_hoarder_sys: 'money_cheat',
  street_stall_mogul_sys: 'money_cheat',
  crypto_spirit_miner_sys: 'money_cheat',
  central_bank_printer_sys: 'money_cheat',
  nether_treasury_vault_sys: 'money_cheat',
  omniverse_reserve_bank_sys: 'money_cheat',

  // 4. Sign-in / Spatial / Chat Group Hack
  signin: 'signin_cheat',
  lost_wanderer: 'signin_cheat',
  void_teleport_sys: 'signin_cheat',
  broken_radar: 'signin_cheat',
  chat_group: 'signin_cheat',
  imperial_guard_sys: 'signin_cheat',
  shadow_smuggler_sys: 'signin_cheat',

  // 5. Devour / Steal Stats Forever Hack
  devour: 'devour_cheat',
  virus_evolve: 'devour_cheat',
  gourmet: 'devour_cheat',
  necromancer: 'devour_cheat',
  mutation: 'devour_cheat',
  ancient_god_blood_sys: 'devour_cheat',
  primordial_dragon_soul_sys: 'devour_cheat',
  poison_brewer_sys: 'devour_cheat',
  mosquito_aura: 'devour_cheat',
  blood_bank_broker_sys: 'devour_cheat',

  // 6. Craft / Forge / Farm 100% Hack
  enhance: 'craft_cheat',
  forge_god: 'craft_cheat',
  pill_cauldron: 'craft_cheat',
  all_fire_alchemy_sys: 'craft_cheat',
  farm_god: 'craft_cheat',
  rusty_hoe: 'craft_cheat',
  kitchen_knife_sys: 'craft_cheat',
  sci_tech: 'craft_cheat',
  mecha_pilot: 'craft_cheat',
  apocalypse_base: 'craft_cheat',
  nuclear_core: 'craft_cheat',
  scrap_recycling_boss_sys: 'craft_cheat',
  autofarm_macro_sys: 'craft_cheat',

  // 7. Time-Rewind / Law Editor / Simulation Hack
  time_loop: 'time_sim_cheat',
  life_sim: 'time_sim_cheat',
  god_choice: 'time_sim_cheat',
  universe_law_editor: 'time_sim_cheat',
  world_creator: 'time_sim_cheat',
  infinite_primordial_evo: 'time_sim_cheat',
  glitch_bug_tester_sys: 'time_sim_cheat',
  quantum_cheat_engine_sys: 'time_sim_cheat',
  root_admin_console_sys: 'time_sim_cheat',

  // 8. Instant Execute / 100% Capture / Copy Hack
  one_slash: 'execute_cheat',
  copy: 'execute_cheat',
  beast_tamer: 'execute_cheat',
  sword_intent_stack_sys: 'execute_cheat',
  ten_thousand_swords_vault: 'execute_cheat',
  shadow_assassin_sys: 'execute_cheat',
  thunder_verdict_sys: 'execute_cheat',
  battle_puppet_sys: 'execute_cheat',
  reflect: 'execute_cheat',
  villain: 'execute_cheat',
  formation: 'execute_cheat',
  rat_exterminator_sys: 'execute_cheat',
  blood_arena_sys: 'execute_cheat',
  multiverse_arena_sys: 'execute_cheat',
  wasteland_merc_sys: 'execute_cheat',
  packet_sniffer_hack_sys: 'execute_cheat',

  // 9. Survival God / Immortal / Hustle Hack
  shelter: 'survival_cheat',
  survival_fort_sys: 'survival_cheat',
  doctor_urban: 'survival_cheat',
  miracle_healer_sys: 'survival_cheat',
  shipper: 'survival_cheat',
  study_god: 'survival_cheat',
  cleaner: 'survival_cheat',
  scavenger: 'survival_cheat',
  fitness_jogger_sys: 'survival_cheat',
  river_angler_sys: 'survival_cheat',
  live_stream: 'survival_cheat',
  superstar: 'survival_cheat',
  expired_ration_sys: 'survival_cheat',
  night_watchman_sys: 'survival_cheat',
  bunker_prepper_sys: 'survival_cheat',
  bio_dome_oasis_sys: 'survival_cheat',
  ark_zero_survival_sys: 'survival_cheat',
  immortal_genesis_ark_sys: 'survival_cheat',
};

const CUSTOM_CHEAT_NAMES: Partial<Record<string, { code: string; desc: string; rules: string[] }>> = {
  idle_max: {
    code: 'CHEAT: TREO MÁY NẰM NGỦ VÔ ĐỊCH',
    desc: 'Kể cả lúc tắt game đi ngủ ngoài đời thật, Hệ Thống vẫn cày EXP, Linh Thạch và đột phá chỉ số vĩnh viễn thay bạn!',
    rules: ['Bỏ qua quy tắc phải đánh quái mới lên cấp', 'Tắt game / Đi ngủ vẫn tự cộng EXP, Vàng & Chỉ số vĩnh viễn', 'Nằm ngủ tại chỗ vừa hồi đầy Máu/No/Khát vừa in EXP mỗi giây'],
  },
  procrastinator: {
    code: 'CHEAT: CÀNG LƯỜI CÀNG MẠNH',
    desc: 'Không cần ra đồng, chỉ cần bật Ngủ Gật là Hệ Thống tự bơm EXP + Linh Thạch gấp nhiều lần người cày cuốc.',
    rules: ['Biến thời gian lười biếng thành EXP trực tiếp', 'Ngủ trưa tức thì nhận ngay 15 phút tu vi chỉ trong 1 nút bấm'],
  },
  tea_ceremony_sys: {
    code: 'CHEAT: NGỒI UỐNG TRÀ NGỘ ĐẠO THÀNH TIÊN',
    desc: 'Pha trà nằm nghỉ tự động thấu hiểu thiên địa, tăng EXP & Linh Lực vĩnh viễn trong giấc ngủ.',
    rules: ['Miễn áp lực sinh tồn khi ngồi thiền/ngủ', 'Tự sinh Linh Thạch & Chỉ số SPI/INT khi nghỉ ngơi'],
  },
  sect_sweeper: {
    code: 'CHEAT: TÀNG KINH CÁC NGỦ QUÊN NGHÌN NĂM',
    desc: 'Ẩn mình quét rác và ngủ gật trong tông môn, tỉnh dậy tu vi đã nghiền áp chư thiên.',
    rules: ['Tích lũy EXP ẩn khi offline & nằm nghỉ', 'Miễn nhiễm tụt cấp hay thiếu lương thực khi ẩn tu'],
  },
  supreme_dao_fruit_sys: {
    code: 'CHEAT: HỒNG MÔNG ĐẠO QUẢ TỰ CHÍN KHI NGỦ',
    desc: 'Đạo quả tự hấp thu hỗn độn ngay cả khi ký chủ ngủ say — mở mắt dậy nhảy vọt cảnh giới!',
    rules: ['EXP khi ngủ cao nhất đa vũ trụ (Cấp SSS)', 'Tặng chỉ số vĩnh viễn hàng loạt mỗi khi thức dậy'],
  },
  hundred_crit: {
    code: 'CHEAT: BÁCH BỘI BẠO KÍCH NHÂN 100 LẦN',
    desc: 'Bật công tắc nhân 10×–100× toàn bộ phần thưởng hạ quái, thu hoạch Linh Điền và câu cá!',
    rules: ['Phá vỡ giới hạn rớt đồ/EXP nhỏ giọt bản Hardcore', 'Kích hoạt 3 phát Bách Bội Bạo Kích chắc chắn 100%'],
  },
  tycoon: {
    code: 'CHEAT: NẠP TIỀN LÀ THẦN (PAY-TO-WIN)',
    desc: 'Dùng Linh Thạch mua thẳng EXP + Chỉ số vĩnh viễn — nếu hết tiền Hệ Thống in cho tiền tiêu xài.',
    rules: ['Bỏ qua cày cuốc — lấy tiền đè chết quái vật', 'Tiêu tiền còn được phản lợi 110%–220%'],
  },
  signin: {
    code: 'CHEAT: ĐIỂM DANH BẤT KỲ NƠI ĐÂU',
    desc: 'Không cần lùng rương ngoài map nguy hiểm — bấm nút là nhận đồ sinh tồn, trang bị và chỉ số ngay tại chỗ.',
    rules: ['Bỏ qua khan hiếm vật tư sinh tồn', 'Tạo lương thực, bình nước, rương & chỉ số tức thời'],
  },
  devour: {
    code: 'CHEAT: THÔN PHỆ VẠN VẬT THÀNH CHỈ SỐ',
    desc: 'Hút thẳng tinh hoa trời đất và sát khí để tăng vĩnh viễn ATK/VIT/INT và lấp đầy bụng tức thì.',
    rules: ['Không cần nấu ăn hay cày thuốc — nuốt năng lượng là no & khỏe', 'Tăng vĩnh viễn ATK/VIT/INT mỗi lần kích hoạt'],
  },
  enhance: {
    code: 'CHEAT: CƯỜNG HÓA 100% BẤT BẠI',
    desc: 'Xóa bỏ hoàn toàn tỷ lệ xịt/rớt cấp đồ bản Hardcore và ép chín sạch toàn bộ Linh Điền trong 1 giây!',
    rules: ['3 lần cường hóa tiếp theo thành công 100%, không bao giờ rớt cấp', 'Tưới & làm chín tức thì mọi cây trồng trên Linh Điền'],
  },
  time_loop: {
    code: 'CHEAT: ĐỌC SAVE / TUA NGƯỢC THỜI GIAN',
    desc: 'Reset hồi chiêu, biến đêm tối nguy hiểm thành ban ngày nắng đẹp, xóa sạch độc tố và hồi đầy sinh mệnh.',
    rules: ['Tua ngược cái chết (Hồi quy 100% HP/MP)', 'Xóa toàn bộ hồi chiêu kỹ năng & bệnh tật tức thì'],
  },
  one_slash: {
    code: 'CHEAT: NHẤT ĐAO 999% XUYÊN GIÁP & BẮT 100%',
    desc: 'Nạp 2 phát Hack Sát Thương 600% xuyên giáp (hoặc ném cầu bắt thú thành công 100% bất kể máu đầy)!',
    rules: ['Bỏ qua giáp trâu & máu dày của Boss bản Hardcore', 'Biến Ngự Thú Hoàn tiếp theo thành Master Ball 100%'],
  },
  shelter: {
    code: 'CHEAT: THÂN THỂ BẤT TỬ SINH TỒN (0 ĐÓI KHÁT)',
    desc: 'Khóa thanh Đói & Khát ở mức tối ưu trong 3 phút, miễn nhiễm chướng khí & hồi đầy HP/MP/Thể Lực.',
    rules: ['Bỏ qua hoàn toàn cơn đói, khát và độc tố ban đêm', 'Nhận viện trợ lương khô & đan dược khẩn cấp'],
  },
  sleepwalk_hustler_sys: {
    code: 'CHEAT: MỘNG DU TREO MÁY THAY CHỦ',
    desc: 'Ban ngày ngáp ngủ nhưng linh hồn tự động đánh quái gom EXP và Linh Thạch xuyên đêm.',
    rules: ['Tắt game đi ngủ vẫn tích lũy EXP mộng du', 'Ngủ trưa tức thì nhận thêm +15 phút tu vi'],
  },
  coupon_hoarder_sys: {
    code: 'CHEAT: SĂN VOUCHER 0 ĐỒNG CHỢ ĐÊM',
    desc: 'Biến Linh Thạch lẻ thành chỉ số vĩnh viễn và xin trợ cấp khi ví cạn đáy.',
    rules: ['Bỏ qua lạm phát — mua sức mạnh bằng tiền lẻ', 'Ví dưới 80 LT tự kích hoạt gói cứu trợ sinh tồn'],
  },
  expired_ration_sys: {
    code: 'CHEAT: DẠ DÀY SẮT ĂN ĐỒ HẾT HẠN',
    desc: 'Bất chấp đồ hộp quá đát — khóa tụt Đói/Khát suốt 3 phút và hồi đầy sinh lực.',
    rules: ['Miễn nhiễm đói khát, ngộ độc và bệnh tật trong 180s', 'Tự sinh lương khô & nước sạch khẩn cấp'],
  },
  glitch_bug_tester_sys: {
    code: 'CHEAT: KHAI THÁC BUG SERVER LẬU',
    desc: 'Lợi dụng lỗ hổng hệ thống để reset sạch hồi chiêu, đẩy đêm thành ngày và xóa mọi debuff.',
    rules: ['Reset toàn bộ hồi chiêu kỹ năng về 0s', 'Tua đồng hồ thế giới về 08:00 sáng và giải độc tức thì'],
  },
  hammock_nap_dao_sys: {
    code: 'CHEAT: ĐUNG ĐƯA VÕNG NGỦ LÊN CẢNH GIỚI',
    desc: 'Chỉ cần nằm võng đung đưa hay tắt game đi ngủ, linh khí tự chảy vào đan điền.',
    rules: ['Tăng mạnh EXP & Linh Thạch khi ngủ offline', 'Tự đột phá điểm chỉ số vĩnh viễn sau mỗi giấc ngủ'],
  },
  scrap_recycling_boss_sys: {
    code: 'CHEAT: ÉP PHẾ LIỆU THÀNH THẦN KHÍ 100%',
    desc: 'Biến sắt vụn thành tinh hoa cường hóa, bảo kê 100% ép đồ và làm chín Linh Điền.',
    rules: ['+3 lượt cường hóa 100% không xịt', 'Tưới nước & ép chín sạch nông trại ngay lập tức'],
  },
  night_watchman_sys: {
    code: 'CHEAT: ĐÈN PIN BẤT TỬ CANH ĐÊM',
    desc: 'Xua tan sương độc ban đêm, khóa Đói/Khát 180s và hồi đầy HP/MP.',
    rules: ['Miễn nhiễm chướng khí & đói khát ban đêm trong 3 phút', 'Hồi phục 100% thanh sinh tồn & cấp tiếp tế'],
  },
  street_stall_mogul_sys: {
    code: 'CHEAT: XOAY VỐN SẠP HÀNG BẠC TỶ',
    desc: 'Rửa tiền vỉa hè thành EXP và chỉ số vĩnh viễn hoặc nhận vốn cứu đói tức thì.',
    rules: ['Đổi 250 LT thành EXP + Chỉ số vĩnh viễn', 'Dưới 80 LT được cấp ngay vốn khởi nghiệp'],
  },
  crypto_spirit_miner_sys: {
    code: 'CHEAT: TRÂU CÀY LINH COIN 24/7',
    desc: 'Dàn máy đào chạy bằng linh khí in Linh Thạch và chuyển hóa tiền thành cấp độ.',
    rules: ['Đổi 250 LT thành EXP + Chỉ số tức thì', 'Hỗ trợ vốn khẩn cấp khi cạn Linh Thạch'],
  },
  bunker_prepper_sys: {
    code: 'CHEAT: HẦM TRÚ ẨN KHO LƯƠNG VÔ TẬN',
    desc: 'Mở kho đồ hộp và máy lọc nước vô hạn — miễn Đói/Khát suốt 3 phút!',
    rules: ['Khóa 100% Đói/Khát & giải sạch bệnh tật 180s', 'Cấp phát lương khô, nước sạch và đan dược dự trữ'],
  },
  cloud_bed_immortal_sys: {
    code: 'CHEAT: VÂN SÀNG THỤY MIÊN ĐẠI PHÁP',
    desc: 'Nằm mây ngủ say tự động hấp thụ tinh hoa nhật nguyệt, tỉnh dậy nhảy cấp vù vù.',
    rules: ['Nhân tốc độ tích lũy EXP & chỉ số khi ngủ offline', 'Nút ngủ trưa tức thì nhận 15 phút tu vi'],
  },
  shadow_smuggler_sys: {
    code: 'CHEAT: CHÌA KHÓA VẠN NĂNG MỞ RƯƠNG LẬU',
    desc: 'Không cần ra vùng nguy hiểm vẫn bẻ khóa rương tiếp tế ngay tại chỗ.',
    rules: ['Triệu hồi gói hàng lậu gồm lương thực, nước, đan dược', 'Cộng +2 điểm chỉ số vĩnh viễn mỗi lần điểm danh lậu'],
  },
  autofarm_macro_sys: {
    code: 'CHEAT: AUTO CLICK NÔNG TRẠI & LÒ RÈN',
    desc: 'Bật kịch bản tự động: ép đồ thành công 100% và thu hoạch tức thì toàn bộ ruộng!',
    rules: ['+3 lượt cường hóa 100% không tụt cấp', 'Tưới và ép chín sạch Linh Điền chỉ trong 1 click'],
  },
  bio_dome_oasis_sys: {
    code: 'CHEAT: MÁI VÒM SINH QUYỂN 0 ĐỘC TỐ',
    desc: 'Tách biệt hoàn toàn khỏi khắc nghiệt tận thế: miễn đói khát, giải độc và hồi đầy máu.',
    rules: ['Đóng băng thanh Đói/Khát 180s giữa mọi vùng nguy hiểm', 'Hồi đầy 100% HP/MP/Thể Lực và xóa mọi hiệu ứng xấu'],
  },
  astral_dreamscape_sys: {
    code: 'CHEAT: MỘNG CẢNH TINH HÀ ĐỘT PHÁ',
    desc: 'Linh hồn chu du tinh hải trong giấc mơ — càng ngủ sâu EXP và chỉ số tăng càng khủng.',
    rules: ['Cày EXP & Linh Thạch cực cao khi ngủ hoặc offline', 'Cộng thẳng điểm chỉ số vĩnh viễn lúc tỉnh giấc'],
  },
  blood_bank_broker_sys: {
    code: 'CHEAT: RÚT HUYẾT TỦY LÃI KÉP VĨNH VIỄN',
    desc: 'Hút sinh khí vạn vật trả nợ máu: đầy No/Khát tức thì và tăng vĩnh viễn chỉ số.',
    rules: ['Hồi 100% No/Khát & 45% HP không cần thức ăn', 'Cộng vĩnh viễn +2 chỉ số mỗi lần kích hoạt'],
  },
  packet_sniffer_hack_sys: {
    code: 'CHEAT: HACK TỌA ĐỘ YẾU ĐIỂM 600%',
    desc: 'Đọc thẳng mã nguồn mục tiêu để tung đòn 600% xuyên giáp hoặc bắt thú 100%!',
    rules: ['Nạp +2 phát Nhất Đao 600% xuyên mọi phòng thủ', 'Biến Ngự Thú Hoàn thành tỷ lệ bắt sống 100%'],
  },
  central_bank_printer_sys: {
    code: 'CHEAT: MÁY IN LINH THẠCH QUỐC GIA',
    desc: 'In tiền trực tiếp mua cấp độ & chỉ số vĩnh viễn — hết tiền có ngay gói cứu trợ.',
    rules: ['Chuyển hóa 250 LT thành EXP & Chỉ số vĩnh viễn', 'Cứu trợ khẩn cấp khi Linh Thạch xuống thấp'],
  },
  hibernation_pod_sys: {
    code: 'CHEAT: KHOANG NGỦ ĐÔNG TÁI TẠO GEN',
    desc: 'Ngủ đông trong kén sinh học vừa hồi phục cơ thể vừa tăng cấp và đột phá chỉ số.',
    rules: ['Nhận lượng lớn EXP & chỉ số vĩnh viễn khi ngủ/offline', 'Tua nhanh 15 phút ngủ đông chỉ bằng 1 nút bấm'],
  },
  hundredfold_harvest_sys: {
    code: 'CHEAT: BÁCH BỘI THU HOẠCH NHÂN 100 LẦN',
    desc: 'Bật công tắc bội thu cho Linh Điền, câu cá và săn quái với hệ số x10–x50!',
    rules: ['Nạp +3 lượt nhân 10×–50× EXP & Linh Thạch', 'Tặng kèm +1 Vé Quay Vạn Giới mỗi lần kích hoạt'],
  },
  quantum_cheat_engine_sys: {
    code: 'CHEAT: CHEAT ENGINE QUÉT RAM VŨ TRỤ',
    desc: 'Đóng băng hồi chiêu về 0s, tua đêm thành sáng và hồi phục 80% sinh lực ngay lập tức.',
    rules: ['Reset sạch hồi chiêu mọi kỹ năng chiến đấu', 'Ghi đè thời gian thành 08:00 sáng & xóa mọi bệnh tật'],
  },
  immortal_slumber_dao_sys: {
    code: 'CHEAT: THỤY MIÊN ĐẠI ĐẠO VẠN NĂM',
    desc: 'Ngủ càng lâu tu vi càng thâm hậu — offline đi ngủ ngoài đời vẫn nhảy cảnh giới ầm ầm!',
    rules: ['Hiệu suất EXP & Chỉ số khi ngủ thuộc nhóm cao nhất', 'Thức dậy nhận báo cáo đột phá chỉ số vĩnh viễn'],
  },
  ark_zero_survival_sys: {
    code: 'CHEAT: HẠM ĐỘI ARK-0 MIỄN NHIỄM TẬN THẾ',
    desc: 'Kích hoạt lá chắn sinh tồn tối thượng: 0 đói, 0 khát, 0 độc tố suốt 3 phút.',
    rules: ['Khóa chặt thanh Đói/Khát ở mức 100% trong 180s', 'Hồi phục toàn diện HP/MP/Thể Lực và viện trợ vật tư'],
  },
  nether_treasury_vault_sys: {
    code: 'CHEAT: MỞ KHO BÁU U MINH MUA SỨC MẠNH',
    desc: 'Rút vàng cổ thần biến thành EXP + Chỉ số vĩnh viễn bất chấp quy tắc cày cấp.',
    rules: ['Đổi 250 LT thành lượng lớn EXP & Chỉ số vĩnh viễn', 'Cứu trợ Linh Thạch tức thì nếu túi dưới 80 LT'],
  },
  root_admin_console_sys: {
    code: 'CHEAT: QUYỀN ADMIN (/GM) CHỈNH THỰC TẠI',
    desc: 'Chạy lệnh quản trị viên: xóa sạch hồi chiêu, đẩy giờ về ban ngày và phục hồi tức thì!',
    rules: ['Thực thi /reset_cd xóa 100% hồi chiêu chiêu thức', 'Thực thi /day_heal đẩy sáng sớm & xóa sạch mọi trạng thái xấu'],
  },
  eternal_bedtime_emperor_sys: {
    code: 'CHEAT: THẦN NGỦ AFK CHÍ TÔN TỐI THƯỢNG',
    desc: 'Đỉnh cao nằm thẳng: tắt máy đi ngủ vẫn farm EXP, Linh Thạch và chỉ số nhanh hơn cày tay!',
    rules: ['Tốc độ EXP & Vàng khi ngủ tối thượng cấp SSS', 'Đắp chăn ngủ 15 phút tức thì nhận ngay thưởng lớn'],
  },
  omniverse_reserve_bank_sys: {
    code: 'CHEAT: NGÂN HÀNG ĐA VŨ TRỤ KHÔNG GIỚI HẠN',
    desc: 'Thanh khoản vô biên: dùng Linh Thạch mua thẳng cấp độ và chỉ số không cần đánh quái.',
    rules: ['Biến Linh Thạch thành EXP & +Chỉ số vĩnh viễn', 'Luôn cấp thanh khoản cứu trợ khi cạn túi'],
  },
  immortal_genesis_ark_sys: {
    code: 'CHEAT: THÂN THỂ BẤT HOẠI MIỄN ĐÓI KHÁT',
    desc: 'Thân thể sáng thế tự cấp năng lượng: 3 phút bất tử sinh tồn và hồi đầy toàn bộ trạng thái!',
    rules: ['Miễn nhiễm Đói, Khát và mọi độc tố trong 180 giây', 'Hồi 100% HP/MP/Thể Lực kèm gói cứu sinh khẩn cấp'],
  },
};

function inferArchetypeFromGenre(genre: SystemGenre): CheatArchetype {
  switch (genre) {
    case 'mat_the':
      return 'survival_cheat';
    case 'tu_tien':
      return 'craft_cheat';
    case 'hac_am':
      return 'execute_cheat';
    case 'chu_thien':
      return 'time_sim_cheat';
    case 'doi_thuong':
    default:
      return 'money_cheat';
  }
}

function getRankCheatFactor(rank: RankTier): number {
  const idx = RANK_ORDER.indexOf(rank);
  return 1 + idx * 0.45 + (rank === 'SSS' ? 0.9 : rank === 'S' ? 0.4 : 0);
}

/** Linh Thạch nhận khi ngủ tăng chậm theo cấp để không gây lạm phát. */
export function getIdleGoldScale(level: number): number {
  return 1 + Math.sqrt(Math.max(0, level - 1)) * 0.5;
}

export function getSystemCheatConfig(systemId: SystemId, level = 1): SystemCheatConfig {
  const sys = SYSTEM_MAP[systemId];
  const genre: SystemGenre = sys?.genre ?? 'doi_thuong';
  const rank: RankTier = sys?.rank ?? 'F';
  const archetype: CheatArchetype = EXPLICIT_CHEAT_ARCHETYPE[systemId] ?? inferArchetypeFromGenre(genre);
  const tmpl = ARCHETYPE_DEFAULTS[archetype];
  const custom = CUSTOM_CHEAT_NAMES[systemId];
  const rankMult = getRankCheatFactor(rank);

  // Số quái chuẩn mỗi phút ngủ: ngủ bổ trợ cho cày chứ không thay được cày.
  const sleepKillsPerMin = archetype === 'sleep_level' ? 1.5 : 0.5;
  const sleepExpPerMin = Math.round(getStandardKillExp(level) * sleepKillsPerMin * rankMult);
  const sleepGoldPerMin = Math.max(1, Math.round((archetype === 'sleep_level' ? 12 : 2) * rankMult));

  const fallbackMeta: Record<
    CheatArchetype,
    { code: string; desc: string; rules: string[]; btnLabel: string; btnDesc: string }
  > = {
    sleep_level: {
      code: `CHEAT NGỦ LÊN CẤP: ${sys?.name ?? 'Nằm Không Hệ Thống'}`,
      desc: 'Treo máy nằm ngủ hoặc tắt game đi ngủ thật ngoài đời — Hệ Thống tự cày EXP, Vàng và đột phá chỉ số cho bạn!',
      rules: [
        'Tắt game đi ngủ vẫn tích lũy EXP & Điểm Chỉ Số Vĩnh Viễn',
        'Bật Nằm Ngủ (Zzz) trong game để in EXP liên tục mỗi giây',
      ],
      btnLabel: '🛌 Ngủ Trưa Tức Thì (+15 Phút EXP Ngủ)',
      btnDesc: 'Hack tua nhanh 15 phút ngủ gật thành EXP thật + Linh Thạch + Chỉ số ngay lập tức!',
    },
    hundred_crit: {
      code: `CHEAT BÁCH BỘI: ${sys?.name ?? 'Bạo Kích Hệ Thống'}`,
      desc: 'Kích hoạt chuỗi Bạo Kích Nhân Hệ Số phá vỡ tốc độ rớt đồ và EXP chậm chạp của bản Hardcore.',
      rules: [
        'Nhận +3 phát Hack x10–x50 EXP & Vàng khi hạ quái / thu hoạch / câu cá',
        'Cộng thêm +1 Vé Quay Vạn Giới khẩn cấp',
      ],
      btnLabel: '💥 Kích Hoạt Hack Bách Bội (+3 Lượt x10–x50)',
      btnDesc: '3 lần giết quái, thu hoạch hoặc câu cá tiếp theo tự động nhân 10×–50× phần thưởng!',
    },
    money_cheat: {
      code: `CHEAT KIM TIỀN: ${sys?.name ?? 'Thần Hào Hệ Thống'}`,
      desc: 'Biến Linh Thạch thành sức mạnh và EXP — hoặc vay cứu trợ khẩn cấp khi túi cạn kiệt.',
      rules: [
        'Đổi 250 LT thành EXP & +1 Chỉ Số Vĩnh Viễn không cần đánh quái',
        'Nếu túi dưới 80 LT, Hệ Thống cấp cứu trợ +65 LT sinh tồn',
      ],
      btnLabel: '💎 Bơm 250 LT Mua Sức Mạnh (Hoặc Cứu Trợ < 80 LT)',
      btnDesc: 'Nếu đủ 250 LT: đổi thành EXP + Chỉ số vĩnh viễn. Nếu dưới 80 LT: nhận cứu trợ +65 LT!',
    },
    signin_cheat: {
      code: `CHEAT ĐIỂM DANH: ${sys?.name ?? 'Không Gian Hệ Thống'}`,
      desc: 'Bẻ khóa rương sinh tồn ở bất cứ tọa độ nào — không cần đi săn vẫn có lương thực, đồ và chỉ số.',
      rules: [
        'Triệu hồi gói cứu trợ sinh tồn (Lương khô + Nước + Thuốc + Linh Thạch)',
        'Cộng +2 chỉ số ngẫu nhiên vĩnh viễn mỗi lần kích hoạt',
      ],
      btnLabel: '📍 Hack Điểm Danh Lậu Đồ Sinh Tồn',
      btnDesc: 'Nhận ngay Linh Thạch, Lương Khô, Bình Nước, Đan Hồi Huyết & +2 Chỉ Số Vĩnh Viễn!',
    },
    devour_cheat: {
      code: `CHEAT THÔN PHỆ: ${sys?.name ?? 'Huyết Mạch Hệ Thống'}`,
      desc: 'Hấp thụ trực tiếp linh khí hỗn độn quanh người để tăng chỉ số vĩnh viễn và lấp đầy dạ dày.',
      rules: [
        'Bỏ qua cơn đói khát — hồi 100% No & Khát không tốn thức ăn',
        'Cộng vĩnh viễn +2 ATK/VIT/INT + 45% Máu tức thì',
      ],
      btnLabel: '🩸 Hack Thôn Phệ Thiên Địa (+Chỉ Số & Đầy No/Khát)',
      btnDesc: 'Hút linh khí thành +2 chỉ số vĩnh viễn, đầy 100% No/Khát & hồi 45% HP!',
    },
    craft_cheat: {
      code: `CHEAT RÈN & NÔNG TRẠI 100%: ${sys?.name ?? 'Thần Công Hệ Thống'}`,
      desc: 'Xóa bỏ tỷ lệ xịt/rớt cấp khi cường hóa và ép chín sạch Linh Điền ngay lập tức!',
      rules: [
        '+3 Lượt Hack Cường Hóa Thành Công 100% (Chống rớt cấp)',
        'Tưới nước & làm chín ngay mọi cây đang trồng + +2 Tinh Hoa Cường Hóa',
      ],
      btnLabel: '⚒️ Bật Hack 100% Cường Hóa & Chín Nông Trại',
      btnDesc: 'Nhận +3 lượt ép đồ 100% thành công, +2 Tinh Hoa & làm chín toàn bộ ruộng!',
    },
    time_sim_cheat: {
      code: `CHEAT BẺ CONG LUẬT LỆ: ${sys?.name ?? 'Thời Không Hệ Thống'}`,
      desc: 'Tua lại trạng thái nhân vật: xóa hết hồi chiêu, đuổi đêm tối thành ban ngày, giải sạch mọi bệnh tật!',
      rules: [
        'Reset toàn bộ hồi chiêu kỹ năng về 0s ngay lập tức',
        'Đổi đêm nguy hiểm thành sáng sớm (08:00), xóa sạch Độc/Cháy/Băng & hồi 80% HP/MP',
      ],
      btnLabel: '⏳ Hack Quy Luật Thế Giới (Đẩy Ngày + Full Hồi)',
      btnDesc: 'Biến đêm thành ngày nắng, giải sạch trạng thái xấu, hồi 80% HP/MP & +EXP Mô Phỏng!',
    },
    execute_cheat: {
      code: `CHEAT NHẤT ĐAO & BẮT THÚ 100%: ${sys?.name ?? 'Sát Phạt Hệ Thống'}`,
      desc: 'Tích tụ sát ý hệ thống: đòn đánh tiếp theo xuyên giáp 600% hoặc ném cầu bắt quái thành công 100%!',
      rules: [
        '+2 Phát Hack Nhất Đao (Gây 600% sát thương chuẩn xuyên mọi phòng thủ)',
        'Hoặc ném Ngự Thú Hoàn bắt sống Boss/Tinh Anh 100% thành công',
      ],
      btnLabel: '⚔️ Nạp 2 Phát Nhất Đao 600% / Bắt Thú 100%',
      btnDesc: 'Nhận +2 lượt Nhất Đao Xuyên Giáp 600% (dùng chung cho Bắt Thú 100% tỷ lệ)!',
    },
    survival_cheat: {
      code: `CHEAT BẤT TỬ SINH TỒN: ${sys?.name ?? 'Cứu Sinh Hệ Thống'}`,
      desc: 'Bật tường lửa sinh tồn của Hệ Thống: miễn Đói, miễn Khát, miễn Độc suốt 3 phút & hồi phục tức thời!',
      rules: [
        'Đóng băng thanh Đói/Khát & miễn nhiễm bệnh tật suốt 180 giây',
        'Hồi đầy 100% HP/MP/Thể Lực/No/Khát + tặng viện trợ khẩn cấp',
      ],
      btnLabel: '🛡️ Bật Hack Miễn Đói Khát 3 Phút & Hồi Đầy',
      btnDesc: 'Miễn hoàn toàn tụt No/Khát & hiệu ứng xấu trong 180s, hồi đầy 100% Sinh Tồn!',
    },
  };

  const fb = fallbackMeta[archetype];
  return {
    systemId,
    archetype,
    cheatCodeName: custom?.code ?? fb.code,
    cheatBadge: tmpl.cheatBadge,
    cheatSummary: custom?.desc ?? fb.desc,
    rulesBroken: custom?.rules ?? fb.rules,
    activeCheatLabel: fb.btnLabel,
    activeCheatDesc: fb.btnDesc,
    activeCheatCooldownSec: tmpl.activeCheatCooldownSec,
    supportsOfflineSleep: archetype === 'sleep_level',
    sleepExpPerMin,
    sleepGoldPerMin,
  };
}

export function computeOfflineSleepReward(char: CharacterState, nowMs = Date.now()): OfflineSleepReport | null {
  const lastActive = char.systemState?.lastActiveAt;
  if (!lastActive || lastActive <= 0) return null;

  const rawElapsedSec = Math.floor((nowMs - lastActive) / 1000);
  const wasSleeping = Boolean(char.systemState?.isSleeping);
  const minThresholdSec = wasSleeping ? 30 : 90;
  if (rawElapsedSec < minThresholdSec) return null;

  // Cap at 24 hours so players waking up from a long real-world sleep get full juicy reward without overflow
  const elapsedSec = Math.min(24 * 3600, rawElapsedSec);
  const mins = elapsedSec / 60;
  const cheat = getSystemCheatConfig(char.systemId, char.level);
  const isSleepCheat = cheat.archetype === 'sleep_level';

  const verScale = 1 + ((char.systemState?.systemVersion ?? 1) - 1) * 0.15;
  const sleepModeMult = isSleepCheat ? (wasSleeping ? 1.35 : 1.0) : wasSleeping ? 0.35 : 0.14;

  const expGain = Math.max(
    12,
    Math.round(mins * cheat.sleepExpPerMin * verScale * sleepModeMult)
  );
  const goldGain = Math.max(
    3,
    Math.round(mins * cheat.sleepGoldPerMin * getIdleGoldScale(char.level) * sleepModeMult)
  );
  const idlePointsGain = isSleepCheat
    ? Math.max(5, Math.round(mins * 12 * (wasSleeping ? 1.3 : 1)))
    : Math.max(1, Math.round(mins * 2));

  // Permanent stat breakthroughs from real-world sleep!
  const statGains: Partial<Record<StatKey, number>> = {};
  if (isSleepCheat && mins >= 5) {
    const statCount = Math.min(18, Math.max(1, Math.floor(mins / 12) + (wasSleeping ? 1 : 0)));
    const pool: StatKey[] = ['atk', 'int', 'vit', 'agi', 'def', 'spi', 'luk'];
    const baseSeed = char.level * 13 + Math.floor(lastActive / 1000);
    for (let i = 0; i < statCount; i++) {
      const key = pool[(baseSeed + i * 3) % pool.length];
      statGains[key] = (statGains[key] ?? 0) + 1;
    }
  } else if (wasSleeping && mins >= 15) {
    statGains.vit = 1;
  }

  // Estimate how many levels this EXP roughly grants (supports up to MAX_LEVEL 9999)
  const sim = applyExpGain(char.level, char.exp, char.expToNext, expGain);
  const levelsEstimated = sim.gainedLevels;

  return {
    elapsedSec,
    wasSleepingMode: wasSleeping,
    isSleepCheatSystem: isSleepCheat,
    cheatTitle: cheat.cheatCodeName,
    expGain,
    goldGain,
    idlePointsGain,
    statGains,
    levelsEstimated,
  };
}
