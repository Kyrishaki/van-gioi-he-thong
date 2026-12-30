import { RANK_ORDER, type RankTier } from './ranks';
import { EXPANDED_BACKGROUNDS } from './backgroundsExpanded';
import type { CharacterBio, CharacterGender, CharacterStats, StatKey } from './types';

export interface GenderDef {
  id: CharacterGender;
  label: string;
  shortLabel: string;
  icon: string;
  color: string;
  summary: string;
  statBonuses: Partial<CharacterStats>;
  pctBonuses: {
    physAtkPct?: number;
    hpPct?: number;
    dodgePct?: number;
    critPct?: number;
    speedPct?: number;
  };
}

export const GENDER_DEFS: Record<CharacterGender, GenderDef> = {
  male: {
    id: 'male',
    label: 'Nam Giới',
    shortLabel: 'Nam',
    icon: '♂️',
    color: '#60a5fa',
    summary:
      'Thiên về sức mạnh cơ bắp & thể phách: +6 ATK, +4 VIT, +2 DEF, +6% Công vật lý, +5% HP (nhưng -4 AGI, -2 CHA, -3% Né — kém khéo léo hơn nữ).',
    statBonuses: { atk: 6, vit: 4, def: 2, agi: -4, cha: -2 },
    pctBonuses: { physAtkPct: 6, hpPct: 5, dodgePct: -3 },
  },
  female: {
    id: 'female',
    label: 'Nữ Giới',
    shortLabel: 'Nữ',
    icon: '♀️',
    color: '#f472b6',
    summary:
      'Thiên về khéo léo, thân pháp & mị lực: +6 AGI, +4 CHA, +3 LUK, +2 SPI, +5% Né/Bạo/Tốc chạy (nhưng -4 ATK, -2 VIT, -4% Công vật lý — yếu sức hơn nam).',
    statBonuses: { agi: 6, cha: 4, luk: 3, spi: 2, atk: -4, vit: -2 },
    pctBonuses: { dodgePct: 5, critPct: 5, speedPct: 5, physAtkPct: -4 },
  },
};

export interface AgeStageDef {
  id: string;
  label: string;
  minAge: number;
  maxAge: number;
  desc: string;
  statBonuses: Partial<CharacterStats>;
  pctBonuses: {
    speedPct?: number;
    hpPct?: number;
    mpPct?: number;
    expPct?: number;
  };
}

export const AGE_STAGES: AgeStageDef[] = [
  {
    id: 'teen',
    label: 'Thiếu Niên Khí Thịnh',
    minAge: 14,
    maxAge: 19,
    desc: 'Tuổi trẻ bộc phát linh hoạt, tiếp thu võ học nhanh (+3 AGI, +2 LUK, +4% Tốc, +5% EXP).',
    statBonuses: { agi: 3, luk: 2 },
    pctBonuses: { speedPct: 4, expPct: 5 },
  },
  {
    id: 'prime',
    label: 'Thanh Niên Đỉnh Phong',
    minAge: 20,
    maxAge: 32,
    desc: 'Khí huyết sung mãn nhất đời người (+3 ATK, +3 VIT, +5% HP).',
    statBonuses: { atk: 3, vit: 3 },
    pctBonuses: { hpPct: 5 },
  },
  {
    id: 'veteran',
    label: 'Trung Niên Lão Luyện',
    minAge: 33,
    maxAge: 49,
    desc: 'Kinh nghiệm giang hồ dạn dày, ứng biến điềm tĩnh (+3 DEF, +3 CHA, +2 INT).',
    statBonuses: { def: 3, cha: 3, int: 2 },
    pctBonuses: { hpPct: 3 },
  },
  {
    id: 'elder',
    label: 'Lão Tiền Bối Thâm Niên',
    minAge: 50,
    maxAge: 68,
    desc: 'Nội công và linh lực tích lũy thâm hậu suốt nửa đời người (+4 SPI, +4 INT, +8% MP).',
    statBonuses: { spi: 4, int: 4 },
    pctBonuses: { mpPct: 8 },
  },
];

export function getAgeStage(age: number): AgeStageDef {
  return AGE_STAGES.find((s) => age >= s.minAge && age <= s.maxAge) ?? AGE_STAGES[1];
}

export function rollRandomAge(): number {
  return 15 + Math.floor(Math.random() * 48); // 15..62
}

export interface BackgroundDef {
  id: string;
  title: string;
  rank: RankTier;
  isSupreme?: boolean;
  birthplace: string;
  traitNote: string;
  storyHook: string;
  bonusStat: Partial<Record<StatKey, number>>;
  pctBonus?: {
    hpPct?: number;
    mpPct?: number;
    atkPct?: number;
    expPct?: number;
    goldPct?: number;
    critPct?: number;
  };
}

const BASE_BACKGROUND_POOL: BackgroundDef[] = [
  // =========================================================================
  // CẤP F — PHẾ VẬT (6 Bối Cảnh)
  // =========================================================================
  {
    id: 'bg_bedridden_sick',
    title: 'Kẻ Ốm Yếu Nằm Liệt Giường',
    rank: 'F',
    birthplace: 'Xóm Nghèo Bùn Lầy Ngoại Ô',
    traitNote: '💀 PHẾ VẬT F: Đau ốm triền miên từ bé, hít gió lạnh cũng ho ra máu',
    storyHook: 'Nằm bẹp trên giường rơm suốt mười mấy năm, đến khi hệ thống giáng xuống mới gượng dậy bước ra khỏi cửa.',
    bonusStat: { vit: -3, atk: -2, agi: -1 },
    pctBonus: { hpPct: -8 },
  },
  {
    id: 'bg_illiterate_drifter',
    title: 'Kẻ Mù Chữ Lạc Đường',
    rank: 'F',
    birthplace: 'Ngã Tư Bụi Mù Không Tên',
    traitNote: '💀 PHẾ VẬT F: Không biết chữ nghĩa, đọc nhầm cả bảng chỉ dẫn lẫn đan phương',
    storyHook: 'Lạc mất cha mẹ từ thuở chưa biết nói, sống vất vưởng ngoài đồng hoang chẳng hiểu đạo lý giang hồ.',
    bonusStat: { int: -3, spi: -2, cha: -1 },
    pctBonus: { expPct: -6 },
  },
  {
    id: 'bg_broken_deserter',
    title: 'Phế Binh Mất Vũ Khí',
    rank: 'F',
    birthplace: 'Bãi Chiến Trường Hoang Tàn',
    traitNote: '💀 PHẾ VẬT F: Bị thương gãy xương vai và ám ảnh tiếng trống trận',
    storyHook: 'Vứt bỏ giáp trụ rỉ sét chạy thoát khỏi trận thảm bại, đôi tay vẫn còn run mỗi khi rút kiếm.',
    bonusStat: { atk: -3, def: -2, cha: -2 },
    pctBonus: { atkPct: -6 },
  },
  {
    id: 'bg_beaten_servant',
    title: 'Người Hầu Bị Đánh Đập',
    rank: 'F',
    birthplace: 'Sân Sau Phủ Địa Chủ Hà Khắc',
    traitNote: '💀 PHẾ VẬT F: Suốt ngày chịu đòn roi nên nhút nhát, rụt rè trước mọi ánh nhìn',
    storyHook: 'Làm việc nặng từ tinh mơ tới nửa đêm mà chẳng được trả một xu, lén trốn đi giữa đêm giông bão.',
    bonusStat: { cha: -3, vit: -2, def: -1 },
    pctBonus: { hpPct: -5, goldPct: -8 },
  },
  {
    id: 'bg_cursed_gambler',
    title: 'Kẻ Mắc Nợ Đầm Đìa',
    rank: 'F',
    birthplace: 'Sòng Bạc Chuột Cống Hắc Thị',
    traitNote: '💀 PHẾ VẬT F: Đánh đâu thua đó, đi đâu cũng bị xua đuổi như sao chổi',
    storyHook: 'Thua sạch cả áo ấm giữa mùa đông, bị ném ra cửa sau đúng lúc mảnh tàn tích Hệ Thống rơi trúng đầu.',
    bonusStat: { luk: -4, cha: -2 },
    pctBonus: { goldPct: -10, critPct: -2 },
  },
  {
    id: 'bg_clumsy_apprentice',
    title: 'Đồ Đệ Vụng Về Bị Đuổi',
    rank: 'F',
    birthplace: 'Tạp Hóa Vỡ Nát Phố Cổ',
    traitNote: '💀 PHẾ VẬT F: Đụng đâu vỡ đó, pha thuốc nổ nồi mà rèn sắt gãy búa',
    storyHook: 'Bị sư phụ tống cổ khỏi cửa vì làm cháy sạch kho thảo dược chỉ trong một buổi sáng.',
    bonusStat: { agi: -3, int: -2, spi: -1 },
    pctBonus: { mpPct: -8 },
  },

  // =========================================================================
  // CẤP D — BÌNH DÂN (6 Bối Cảnh)
  // =========================================================================
  {
    id: 'bg_orphan_alley',
    title: 'Đứa Trẻ Xóm Chợ Đêm',
    rank: 'D',
    birthplace: 'Khu Ổ Chuột Thành Thanh Vân',
    traitNote: 'Quen lăn lộn từ nhỏ, mắt nhìn người chuẩn xác',
    storyHook: 'Lớn lên bằng cơm thừa canh cặn ở khu chợ đen, vô tình nhặt được mảnh ấn ký Hệ Thống dưới cống ngầm.',
    bonusStat: { agi: 2, luk: 1 },
  },
  {
    id: 'bg_noble_bastard',
    title: 'Con Rơi Danh Gia Vọng Tộc',
    rank: 'B',
    birthplace: 'Lạc Dương Thế Gia',
    traitNote: 'Từng học lễ nghi quý tộc nhưng bị trục xuất khỏi gia phả',
    storyHook: 'Bị đích huynh đẩy khỏi phủ trong đêm tuyết rơi, thề một ngày quay về đòi lại công bằng.',
    bonusStat: { cha: 5, int: 3 },
    pctBonus: { goldPct: 6 },
  },
  {
    id: 'bg_herb_village',
    title: 'Trẻ Hái Thuốc Nơi Thôn Dã',
    rank: 'D',
    birthplace: 'Thôn Bách Thảo Chân Núi',
    traitNote: 'Thuộc tên hàng trăm loại linh thảo từ thuở lên tám',
    storyHook: 'Trong lần leo vách đá hái Huyết Sâm cho mẹ già bị trượt chân rơi vào cổ động mà thức tỉnh.',
    bonusStat: { spi: 2, vit: 1 },
  },
  {
    id: 'bg_border_guard',
    title: 'Lính Đồn Biên Ải Giải Ngũ',
    rank: 'C',
    birthplace: 'Trấn Bắc Quan Khẩu',
    traitNote: 'Vai mang đầy vết sẹo giao chiến với yêu thú biên giới',
    storyHook: 'Sau khi đơn vị bị thú triều đánh tan, ngươi sống sót mang theo tấm lệnh bài rỉ máu.',
    bonusStat: { atk: 3, def: 3 },
  },
  {
    id: 'bg_cyber_courier',
    title: 'Shipper Xuyên Khu Nhiễm Xạ',
    rank: 'C',
    birthplace: 'Đô Thị Đổ Nát Tầng Hầm 7',
    traitNote: 'Thông thuộc mọi lối tắt giữa phế tích và khu công nghiệp bỏ hoang',
    storyHook: 'Đang giao kiện hàng bí mật giữa bão từ thì lõi lượng tử phát nổ hòa vào kinh mạch.',
    bonusStat: { agi: 4, vit: 2 },
  },
  {
    id: 'bg_temple_sweeper',
    title: 'Tạp Dịch Quét Sân Cổ Tự',
    rank: 'C',
    birthplace: 'Tàng Kinh Tự Đỉnh Mây',
    traitNote: 'Nghe lỏm kinh văn suốt mười năm nên tâm cảnh cực vững',
    storyHook: 'Một đêm trăng tròn khi lau pho tượng vỡ đã thấy bí văn ẩn hiện trong đá.',
    bonusStat: { spi: 3, int: 3 },
  },
  {
    id: 'bg_blacksmith_apprentice',
    title: 'Thợ Phụ Bễ Lò Rèn',
    rank: 'B',
    birthplace: 'Phố Lò Rèn Hỏa Sơn',
    traitNote: 'Tay chai sạn vì đập quặng huyền thiết từ nhỏ',
    storyHook: 'Vô tình nhỏ giọt máu vào mẻ thép rèn cuối cùng, đánh thức khí linh cổ đại.',
    bonusStat: { atk: 4, vit: 4 },
    pctBonus: { atkPct: 4 },
  },
  {
    id: 'bg_fisher_orphan',
    title: 'Con Thuyền Chài Biển Đông',
    rank: 'D',
    birthplace: 'Làng Chài Vịnh Thương Hải',
    traitNote: 'Chịu sóng gió giỏi, nín thở lâu và nhạy bén với luồng nước',
    storyHook: 'Kéo lưới gặp phải con Giao Long mắc cạn, đổi lấy một giọt long huyết rồi bái biệt làng chài.',
    bonusStat: { vit: 2, luk: 1 },
  },
  {
    id: 'bg_library_clerk',
    title: 'Thủ Thư Lưu Trữ Cổ Tịch',
    rank: 'A',
    birthplace: 'Thiên Cơ Tàng Thư Lâu',
    traitNote: 'Đọc qua vạn quyển ghi chép về 7 giới vực',
    storyHook: 'Trong khi sắp xếp chồng sách mục nát lại chạm trúng quyển đồng không tên.',
    bonusStat: { int: 7, spi: 5 },
    pctBonus: { mpPct: 8, expPct: 6 },
  },
  {
    id: 'bg_circus_acrobat',
    title: 'Nghệ Nhân Gánh Xiếc Giang Hồ',
    rank: 'D',
    birthplace: 'Đoàn Xe Rày Đây Mai Đó',
    traitNote: 'Thân thủ mềm dẻo, giỏi phi dao và né bẫy',
    storyHook: 'Đoàn diễn bị đạo tặc tập kích lúc nửa đêm; ngươi trốn thoát cùng chiếc mặt nạ kỳ lạ.',
    bonusStat: { agi: 2, cha: 1 },
  },
  {
    id: 'bg_mine_survivor',
    title: 'Phu Mỏ Linh Thạch',
    rank: 'D',
    birthplace: 'Hầm Mỏ Hắc Thạch',
    traitNote: 'Nhìn một liếc đã đoán được độ tinh khiết của khoáng mạch',
    storyHook: 'Sập hầm ba ngày không cơm nước, tình cờ nuốt phải một viên tinh hạch phát sáng để giữ mạng.',
    bonusStat: { def: 2, vit: 1 },
  },
  {
    id: 'bg_tavern_bard',
    title: 'Người Kể Chuyện Quán Rượu',
    rank: 'C',
    birthplace: 'Tửu Lầu Ngã Ba Đường',
    traitNote: 'Biết mọi tin đồn từ ma giới tới thiên đình',
    storyHook: 'Một khách say bí tỉ tặng lại cho ngươi chiếc nhẫn đồng trước khi biến mất vào sương đêm.',
    bonusStat: { cha: 4, luk: 2 },
  },
  {
    id: 'bg_grave_watcher',
    title: 'Người Canh Nghĩa Trang Cổ',
    rank: 'D',
    birthplace: 'Bãi Tha Ma Ngoại Thành',
    traitNote: 'Không hề sợ tử khí hay âm hồn vất vưởng',
    storyHook: 'Thay vì bỏ chạy trước tiếng thì thầm từ mộ cổ, ngươi ngồi nghe suốt bảy đêm liền.',
    bonusStat: { spi: 2, def: 1 },
  },
  {
    id: 'bg_merchant_cart',
    title: 'Người Đánh Xe Thương Đoàn',
    rank: 'C',
    birthplace: 'Tuyến Đường Mòn Vạn Dặm',
    traitNote: 'Biết sửa xe tiêu và thương lượng với sơn tặc',
    storyHook: 'Sau một trận phục kích kinh hoàng, ngươi tự mình lái xe tiêu rách nát về tới thành.',
    bonusStat: { cha: 3, vit: 3 },
  },
  {
    id: 'bg_sect_outer',
    title: 'Đệ Tử Ngoại Môn Bị Sa Thải',
    rank: 'B',
    birthplace: 'Thanh Phong Sơn Môn',
    traitNote: 'Căn cơ vững nhưng thiếu tài nguyên tiến giai',
    storyHook: 'Bị trưởng lão ghi tên ra khỏi tông môn vì không có linh thạch nộp cống.',
    bonusStat: { atk: 4, int: 4 },
    pctBonus: { expPct: 5 },
  },
  {
    id: 'bg_star_gazer',
    title: 'Kẻ Ngắm Sao Trên Đỉnh Núi',
    rank: 'A',
    birthplace: 'Đài Quan Tinh Cổ Xưa',
    traitNote: 'Cảm nhận được biến động thiên tượng trước người khác một bước',
    storyHook: 'Một mảnh sao băng rơi thẳng xuống sân đài, để lại ấn ký tinh tú giữa lòng bàn tay.',
    bonusStat: { int: 6, luk: 6 },
    pctBonus: { critPct: 4, mpPct: 6 },
  },

  // =========================================================================
  // CẤP S & SSS — CỰC HIẾM (3 Bối Cảnh)
  // =========================================================================
  {
    id: 'bg_hidden_emperor_blood',
    title: 'Hậu Nhân Bí Mật Của Cổ Đế',
    rank: 'S',
    birthplace: 'Long Mạch Cổ Thành Bị Phong Ấn',
    traitNote: 'Cấp S: Mang giọt đế huyết ngủ yên nơi tim, khí thế bức người',
    storyHook: 'Lớn lên dưới thân phận thường dân, chỉ tới năm thành niên ấn ký đế vương mới bừng sáng.',
    bonusStat: { atk: 8, def: 8, cha: 8, vit: 6 },
    pctBonus: { hpPct: 12, atkPct: 10 },
  },
  {
    id: 'bg_immortal_sect_heir',
    title: 'Thánh Tử Tàn Tích Tiên Môn',
    rank: 'S',
    birthplace: 'Phế Tích Cửu Tiêu Tiên Cung',
    traitNote: 'Cấp S: Tu luyện bằng linh khí tiên mạch còn sót lại từ thượng cổ',
    storyHook: 'Ngủ đông trong tiên quan nghìn năm để tránh đại kiếp, vừa tỉnh dậy đã mang căn cơ kinh thế.',
    bonusStat: { spi: 9, int: 8, agi: 6, luk: 5 },
    pctBonus: { mpPct: 15, expPct: 12 },
  },
  {
    id: 'bg_primordial_amnesiac',
    title: '👑 Cổ Thần Thái Cổ Mất Trí Nhớ',
    rank: 'SSS',
    isSupreme: true,
    birthplace: 'Biên Giới Hư Vô Hỗn Độn',
    traitNote: '👑 CHÍ TÔN SSS: Tàn hồn Thái Cổ Đạo Tôn ký sinh trong phàm thai, uy năng nghịch thiên!',
    storyHook: 'Quên sạch quá khứ vạn kiếp trước khi rơi xuống nhân gian, mỗi hơi thở đều dẫn động thiên địa linh khí.',
    bonusStat: { atk: 12, def: 12, int: 12, agi: 12, vit: 12, luk: 12, spi: 12, cha: 12 },
    pctBonus: { hpPct: 20, mpPct: 20, atkPct: 15, expPct: 15, goldPct: 15, critPct: 8 },
  },
];

export const BACKGROUND_POOL: BackgroundDef[] = [
  ...BASE_BACKGROUND_POOL,
  ...EXPANDED_BACKGROUNDS,
].sort((a, b) => RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank));

export const BACKGROUND_TIER_WEIGHTS: Record<RankTier, number> = {
  F: 38.0,
  D: 27.0,
  C: 17.0,
  B: 10.0,
  A: 5.5,
  S: 2.1,
  SSS: 0.4,
};

export function rollRandomBackground(): BackgroundDef {
  const byTier: Partial<Record<RankTier, BackgroundDef[]>> = {};
  for (const bg of BACKGROUND_POOL) {
    (byTier[bg.rank] ??= []).push(bg);
  }
  const activeTiers = RANK_ORDER.filter((rk) => (byTier[rk]?.length ?? 0) > 0);
  const totalWeight = activeTiers.reduce((sum, rk) => sum + BACKGROUND_TIER_WEIGHTS[rk], 0);
  let r = Math.random() * totalWeight;
  let pickedTier: RankTier = activeTiers[0];
  for (const rk of activeTiers) {
    r -= BACKGROUND_TIER_WEIGHTS[rk];
    if (r <= 0) {
      pickedTier = rk;
      break;
    }
  }
  const list = byTier[pickedTier] ?? BACKGROUND_POOL;
  return list[Math.floor(Math.random() * list.length)];
}

export const BACKGROUND_MAP: Record<string, BackgroundDef> = Object.fromEntries(
  BACKGROUND_POOL.map((b) => [b.id, b])
);

const CHILD_TITLE_RE = /(Cậu Bé|Cô Bé|Đứa Trẻ|Thiếu Niên|Tiểu Đệ|Tiểu Muội|Trẻ Mồ Côi)/i;
const MALE_ONLY_TITLE_RE = /(Cậu Bé|Thiếu Gia|Tráng Sĩ|Lão Ông|Huynh Đệ|Đạo Sĩ)/i;
const FEMALE_ONLY_TITLE_RE = /(Cô Bé|Tiểu Thư|Thiếu Nữ|Nương Tử|Tỷ Muội|Thánh Nữ)/i;

export function rollRandomCharacterBio(
  gender?: CharacterGender,
  overrides?: { age?: number; backgroundId?: string }
): CharacterBio {
  const chosenGender: CharacterGender = gender === 'female' ? 'female' : 'male';
  let bg =
    (overrides?.backgroundId && BACKGROUND_MAP[overrides.backgroundId]) || null;
  if (!bg) {
    for (let attempt = 0; attempt < 24; attempt++) {
      const cand = rollRandomBackground();
      if (chosenGender === 'female' && MALE_ONLY_TITLE_RE.test(cand.title)) continue;
      if (chosenGender === 'male' && FEMALE_ONLY_TITLE_RE.test(cand.title)) continue;
      bg = cand;
      break;
    }
    if (!bg) bg = rollRandomBackground();
  }

  const rawAge = overrides?.age;
  let age =
    typeof rawAge === 'number' && Number.isFinite(rawAge)
      ? Math.max(14, Math.min(80, Math.round(rawAge)))
      : rollRandomAge();
  if (rawAge === undefined && CHILD_TITLE_RE.test(bg.title)) {
    age = 14 + Math.floor(Math.random() * 6); // 14..19 for child/youth backgrounds
  }
  const stage = getAgeStage(age);

  return {
    gender: chosenGender,
    age,
    ageStageLabel: stage.label,
    backgroundId: bg.id,
    backgroundTitle: bg.title,
    backgroundRank: bg.rank,
    birthplace: bg.birthplace,
    traitNote: bg.traitNote,
  };
}
