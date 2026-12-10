import type { HiddenQuestState, RankTier, TutorialQuestState } from './types';

export interface TutorialQuestDef {
  id: string;
  step: number;
  title: string;
  desc: string;
  guideHint: string;
  quickModal?: 'system' | 'inventory' | 'pets' | 'farm' | 'fishing' | 'craft' | 'market' | 'pvp' | 'rift' | 'guild' | 'faction' | 'leaderboard';
  quickSubTab?: 'titles_professions';
  rewardGold: number;
  rewardExp: number;
  rewardSkillPoints?: number;
  rewardItemId?: string;
  rewardTitleId?: string;
}

export const TUTORIAL_QUESTS: TutorialQuestDef[] = [
  {
    id: 'tut_move_combat',
    step: 1,
    title: 'Làm Quen Chiến Đấu & Lướt',
    desc: 'Di chuyển bằng WASD, giữ chiêu [1/2/3/4] hoặc [Q] để xem vùng đánh, bấm [Space] để lướt chéo và hạ 2 quái vật đầu tiên.',
    guideHint: 'Theo mũi tên hướng dẫn ra khỏi Đại Thành và hạ 2 quái bất kỳ.',
    rewardGold: 100,
    rewardExp: 80,
    rewardTitleId: 'title_tan_thu',
  },
  {
    id: 'tut_stats_equip',
    step: 2,
    title: 'Cộng Chỉ Số & Kiểm Tra Nghề Nghiệp',
    desc: 'Mở Kho & Nhân Vật ([I]) để cộng điểm chỉ số tự do hoặc mở tab Danh Hiệu & Nghề để xem nghề phù hợp với chỉ số gốc.',
    guideHint: 'Bấm phím [I], cộng ít nhất 1 điểm thuộc tính hoặc nhận 1 nghề nghiệp.',
    quickModal: 'inventory',
    rewardGold: 120,
    rewardExp: 100,
    rewardSkillPoints: 1,
  },
  {
    id: 'tut_survival_alchemy',
    step: 3,
    title: 'Sinh Tồn & Nghề Dược Sư',
    desc: 'Theo dõi thanh No/Khát và Mana cao khi dùng chiêu. Nếu chưa có Đan Đỉnh/Lò Rèn, hãy mua tại Thương Hội ([M]) rồi mở Chế Tạo ([K]) để luyện 1 bình dược thủy hoặc đan dược đầu tiên.',
    guideHint: 'Mua Đan Đỉnh tại [M] (nếu chưa có), rồi bấm [K] → Luyện Đan.',
    quickModal: 'craft',
    rewardGold: 140,
    rewardExp: 110,
    rewardItemId: 'pot_mp_medium',
  },
  {
    id: 'tut_farm_fish',
    step: 4,
    title: 'Trồng Linh Điền Hoặc Câu Cá',
    desc: 'Sở hữu Cuốc Linh Điền hoặc Cần Câu (qua thiên phú, mở nghề [I] hoặc mua tại Thương Hội [M]) để thử sức nghề nông ([G]) hoặc câu cá tại hồ/biển ([N]).',
    guideHint: 'Mở [M] mua Cuốc/Cần Câu (nếu chưa có), rồi gieo trồng [G] hoặc câu cá [N].',
    quickModal: 'farm',
    rewardGold: 140,
    rewardExp: 120,
    rewardItemId: 'seed_huyet_sam',
  },
  {
    id: 'tut_market_map',
    step: 5,
    title: 'Thương Hội, Chợ Đen & Mua Bản Đồ',
    desc: 'Mở Thương Hội ([M]) để bán đồ giá niêm yết Hệ Thống, thử Chợ Đen hoặc mua mảnh Bản Đồ Tích Hợp vào Hệ Thống.',
    guideHint: 'Mở [M] và bán 1 món đồ hoặc mua 1 bản đồ vùng.',
    quickModal: 'market',
    rewardGold: 180,
    rewardExp: 130,
  },
  {
    id: 'tut_pet_capture',
    step: 6,
    title: 'Bắt & Quản Lý Linh Thú',
    desc: 'Khi đã có Ngự Thú Hoàn hoặc thiên phú Ngự Thú (mua tại Thương Hội [M] nếu chưa có), đánh yếu máu quái vật rồi nhấn [C] ném cầu thu phục và vào [P] cho xuất chiến.',
    guideHint: 'Sở hữu Ngự Thú Hoàn ([M] nếu chưa có) rồi mở [P] hoặc bắt 1 quái vật.',
    quickModal: 'pets',
    rewardGold: 160,
    rewardExp: 140,
    rewardItemId: 'orb_rare',
  },
  {
    id: 'tut_guild_skilltree',
    step: 7,
    title: 'Công Hội Mạo Hiểm & Cây Kỹ Năng',
    desc: 'Đăng ký tại Công Hội ([J]) để nhận nhiệm vụ ngày/tháng, hoặc mở Cây Kỹ Năng ([O]) để lĩnh ngộ nhánh chiêu thức mới.',
    guideHint: 'Bấm [J] đăng ký Công Hội hoặc bấm [O] nâng 1 nốt Cây Kỹ Năng.',
    quickModal: 'guild',
    rewardGold: 200,
    rewardExp: 160,
    rewardSkillPoints: 2,
  },
  {
    id: 'tut_faction_world',
    step: 8,
    title: 'Bang Hội, Thành Trì & Bảng Xếp Hạng',
    desc: 'Khám phá hệ thống Bang Hội & Thành Trì ([U]), Áp Tiêu Liên Thành và Bảng Xếp Hạng ([L]) để chính thức tốt nghiệp Tân Thủ!',
    guideHint: 'Mở [U] xem Bang/Thành hoặc [L] xem Bảng Xếp Hạng.',
    quickModal: 'faction',
    rewardGold: 300,
    rewardExp: 250,
    rewardItemId: 'chest_B',
    rewardTitleId: 'title_hieu_van_gioi',
  },
];

export const TUTORIAL_QUEST_MAP: Record<string, TutorialQuestDef> = Object.fromEntries(
  TUTORIAL_QUESTS.map((q) => [q.id, q])
);

export interface HiddenQuestDef {
  id: string;
  title: string;
  riddleHint: string;
  desc: string;
  rank: RankTier;
  rewardGold: number;
  rewardExp: number;
  rewardTitleId: string;
  rewardItemId?: string;
}

export const HIDDEN_QUESTS: HiddenQuestDef[] = [
  {
    id: 'hq_night_stalker',
    title: 'Bí Mật: Săn Đêm Hoang Dã',
    riddleHint: 'Khi ánh trăng lên đỉnh trên thế giới mở, đừng vội quay về làng...',
    desc: 'Bạn đã dũng cảm hạ gục quái thú trong màn đêm nguy hiểm thay vì trốn vào khu an toàn.',
    rank: 'B',
    rewardGold: 220,
    rewardExp: 180,
    rewardTitleId: 'title_nguoi_di_dem',
  },
  {
    id: 'hq_near_death_survivor',
    title: 'Bí Mật: Thoát Chết Trong Gang Tấc',
    riddleHint: 'Chỉ khi đứng sát bờ vực sinh tử dưới 20% máu, tiềm năng mới bùng nổ...',
    desc: 'Sinh lực chạm ngưỡng nguy hiểm nhưng bạn vẫn trụ vững và vượt qua cửa tử.',
    rank: 'A',
    rewardGold: 260,
    rewardExp: 220,
    rewardTitleId: 'title_tu_than_bo_quen',
    rewardItemId: 'pot_dai_hoan',
  },
  {
    id: 'hq_black_market_smuggler',
    title: 'Bí Mật: Giao Dịch Bóng Tối',
    riddleHint: 'Đừng chỉ bán cho Hệ Thống — hãy thử vận may ở nơi không có thuế...',
    desc: 'Hoàn thành phi vụ giao dịch thành công tại Chợ Đen trước mũi đội tuần tra.',
    rank: 'B',
    rewardGold: 240,
    rewardExp: 190,
    rewardTitleId: 'title_buon_lau_huyen_thoai',
  },
  {
    id: 'hq_grave_keeper',
    title: 'Bí Mật: Viếng Thăm Cổ Mộ',
    riddleHint: 'Những người ngã xuống đều để lại bia đá; một cái cúi đầu đáng giá ngàn vàng...',
    desc: 'Dâng hương bày tỏ lòng kính trọng trước Mộ Bia của một tu sĩ tử nạn.',
    rank: 'C',
    rewardGold: 180,
    rewardExp: 160,
    rewardTitleId: 'title_ke_khai_pha_bia_mo',
  },
  {
    id: 'hq_wealthy_tycoon',
    title: 'Bí Mật: Kho Bạc Đầy Ắp',
    riddleHint: 'Tích góp từ bàn tay trắng cho tới khi trong túi rủng rỉnh 3.000 Linh Thạch...',
    desc: 'Sở hữu cùng lúc từ 3.000 Linh Thạch trở lên.',
    rank: 'A',
    rewardGold: 350,
    rewardExp: 250,
    rewardTitleId: 'title_dai_phu_hao',
  },
  {
    id: 'hq_slayer_50',
    title: 'Bí Mật: Ba Mươi Trận Tử Chiến',
    riddleHint: 'Thanh binh khí chỉ thực sự sắc bén sau 30 lần chạm trán sinh tử...',
    desc: 'Tiêu diệt tổng cộng 30 quái vật trên khắp các giới vực.',
    rank: 'A',
    rewardGold: 320,
    rewardExp: 280,
    rewardTitleId: 'title_chien_than_khong_nga',
    rewardItemId: 'chest_A',
  },
  {
    id: 'hq_cartographer',
    title: 'Bí Mật: Người Vẽ Lại Địa Đồ',
    riddleHint: 'Mở rộng tầm mắt bằng cách tích hợp từ 3 tấm Bản Đồ Vùng trở lên...',
    desc: 'Sở hữu và tích hợp 3 bản đồ vùng trở lên vào Hệ Thống dẫn đường.',
    rank: 'B',
    rewardGold: 240,
    rewardExp: 210,
    rewardTitleId: 'title_tham_hiem_gia',
    rewardItemId: 'map_treasure_wild',
  },
  {
    id: 'hq_skill_master',
    title: 'Bí Mật: Ngộ Đạo Năm Tầng',
    riddleHint: 'Đào sâu 5 nốt trên Cây Kỹ Năng để đánh thức mạch lực tiềm ẩn...',
    desc: 'Mở khóa từ 5 nốt trở lên trong Cây Kỹ Năng đa nhánh.',
    rank: 'S',
    rewardGold: 380,
    rewardExp: 320,
    rewardTitleId: 'title_phap_than_tuyet_the',
  },
  {
    id: 'hq_alchemy_maniac',
    title: 'Bí Mật: Lửa Đan Bất Tắt',
    riddleHint: 'Đan sư chân chính không để nguội lò sau 5 mẻ thuốc...',
    desc: 'Hoàn thành điều chế dược phẩm / đan dược từ 5 lần trở lên.',
    rank: 'B',
    rewardGold: 250,
    rewardExp: 220,
    rewardTitleId: 'title_luyen_dan_cuong_nhan',
    rewardItemId: 'pill_tu_khi',
  },
  {
    id: 'hq_supreme_awakening',
    title: 'Bí Mật: Chí Tôn Thức Tỉnh',
    riddleHint: 'Đạt cấp 10 hoặc hạ gục 3 Thủ Lĩnh để chứng minh tư chất đỉnh phong Vạn Giới...',
    desc: 'Đạt ngưỡng cường giả cấp 10 hoặc chinh phục 3 Thủ Lĩnh, khai mở danh hiệu Hồng Mông Chi Chủ!',
    rank: 'SSS',
    rewardGold: 600,
    rewardExp: 500,
    rewardTitleId: 'title_hong_mong_chi_chu',
    rewardItemId: 'chest_S',
  },
];

export const HIDDEN_QUEST_MAP: Record<string, HiddenQuestDef> = Object.fromEntries(
  HIDDEN_QUESTS.map((h) => [h.id, h])
);

export function createInitialTutorialState(): TutorialQuestState {
  return { completedIds: [], claimedIds: [], dismissed: false };
}

export function createInitialHiddenQuestState(): HiddenQuestState {
  return { discoveredIds: [], claimedIds: [] };
}
