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
    id: 'tut_move_ui',
    step: 1,
    title: 'Di Chuyển & Kiểm Tra Hành Trang',
    desc: 'Di chuyển bằng WASD, sau đó mở Kho & Nhân Vật ([I]) để kiểm tra túi đồ, trọng lượng mang vác và cộng ít nhất 1 điểm thuộc tính.',
    guideHint: 'Dùng WASD di chuyển, bấm [I] cộng 1 điểm chỉ số (mọi việc đều làm thủ công).',
    quickModal: 'inventory',
    rewardGold: 80,
    rewardExp: 70,
    rewardTitleId: 'title_tan_thu',
  },
  {
    id: 'tut_manual_eat_drink',
    step: 2,
    title: 'Ăn & Uống Thủ Công',
    desc: 'Trong sinh tồn khắc nghiệt, nhân vật không tự hồi no/khát. Bấm nút [Ăn/Uống] hoặc phím [3] và đứng yên chờ thanh tiến trình ăn/uống chạy xong.',
    guideHint: 'Đứng yên rồi nhấn [3] để ăn/uống thủ công hoàn tất 1 lần.',
    rewardGold: 100,
    rewardExp: 85,
  },
  {
    id: 'tut_manual_bandage',
    step: 3,
    title: 'Sơ Cứu Thủ Công: Băng Bó Cầm Máu',
    desc: 'Bạn có một vết xước rỉ máu nhẹ lúc mới nhập giới. Bấm nút [Băng bó] trên thanh Sinh Tồn Thủ Công (hoặc phím [4]) dùng Vải Băng Sạch để cầm máu.',
    guideHint: 'Nhấn [Băng bó] hoặc [4] và giữ nguyên vị trí 2.8 giây cho tới khi cầm máu xong.',
    rewardGold: 110,
    rewardExp: 95,
    rewardItemId: 'alcohol_antiseptic',
  },
  {
    id: 'tut_campfire_light',
    step: 4,
    title: 'Nhóm Lửa Trại Dã Chiến Thủ Công',
    desc: 'Ngoài hoang dã ban đêm rất lạnh và dễ nhiễm bệnh. Bấm [Nhóm lửa] (dùng Bó Củi Khô) và đứng yên đánh lửa dựng trại sưởi ấm.',
    guideHint: 'Nếu hết củi có thể bấm [Kiếm củi], sau đó bấm [Nhóm lửa] trên thanh Sinh Tồn Thủ Công.',
    rewardGold: 120,
    rewardExp: 110,
    rewardSkillPoints: 1,
  },
  {
    id: 'tut_manual_cook',
    step: 5,
    title: 'Đun Nước Sạch Hoặc Nướng Thịt Thủ Công',
    desc: 'Uống nước chưa đun hoặc ăn thịt sống sẽ gây đau bụng/nhiễm khuẩn. Đứng gần Lửa Trại vừa nhóm rồi bấm [Đun nước] hoặc [Nấu thịt].',
    guideHint: 'Đứng cạnh Lửa Trại (hoặc bếp Quán Trọ) rồi bấm [Đun nước] hay [Nấu thịt].',
    rewardGold: 140,
    rewardExp: 120,
    rewardItemId: 'bandage_cloth',
  },
  {
    id: 'tut_combat_stamina',
    step: 6,
    title: 'Chiến Đấu, Lướt Né & Ngồi Nghỉ Hồi Thể Lực',
    desc: 'Đánh thường và Lướt [Space] đều tiêu hao Thể Lực thật. Hãy tập đánh 3 đòn (Click trái), lướt [Space], rồi bấm [Ngồi nghỉ] hồi Thể Lực thủ công.',
    guideHint: 'Tung 3 đòn đánh hoặc [Space] lướt, sau đó bấm [Ngồi nghỉ] trên thanh Sinh Tồn.',
    rewardGold: 150,
    rewardExp: 135,
    rewardSkillPoints: 1,
  },
  {
    id: 'tut_npc_loot',
    step: 7,
    title: 'Giao Tiếp NPC & Nhặt Đồ Thủ Công [F]',
    desc: 'Đồ rơi không tự bay vào túi! Hãy lại gần một NPC/Sạp hàng trong thành và bấm [F] để nói chuyện/mở dịch vụ, hoặc bấm [F] cúi nhặt vật phẩm rơi.',
    guideHint: 'Lại gần bất kỳ NPC, Thương Hội hoặc Quán Trọ nào trong thành rồi bấm [F].',
    quickModal: 'market',
    rewardGold: 180,
    rewardExp: 150,
    rewardItemId: 'pot_mp_medium',
  },
  {
    id: 'tut_rest_graduate',
    step: 8,
    title: 'Nghỉ Ngơi & Mở Khóa Tự Do Khám Phá',
    desc: 'Vào Nhà Dân / Quán Trọ (bấm [F] trước cửa) để Nghỉ ngơi hồi sức, hoặc bấm [Qua đêm]. Hoàn tất bước này sẽ gỡ phong ấn vùng để bạn tự do khám phá Vạn Giới!',
    guideHint: 'Bấm [F] vào một ngôi nhà/quán trọ chọn Nghỉ Ngơi, hoặc bấm [Qua đêm] trên góc phải.',
    rewardGold: 280,
    rewardExp: 240,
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

export function isTutorialFinished(tutorial?: TutorialQuestState): boolean {
  if (!tutorial) return false;
  const claimed = new Set(tutorial.claimedIds ?? []);
  return TUTORIAL_QUESTS.every((q) => claimed.has(q.id));
}

export function getNextTutorialQuest(tutorial?: TutorialQuestState): TutorialQuestDef | null {
  const completed = new Set(tutorial?.completedIds ?? []);
  const claimed = new Set(tutorial?.claimedIds ?? []);
  return (
    TUTORIAL_QUESTS.find((q) => completed.has(q.id) && !claimed.has(q.id)) ??
    TUTORIAL_QUESTS.find((q) => !claimed.has(q.id)) ??
    null
  );
}

export function createInitialHiddenQuestState(): HiddenQuestState {
  return { discoveredIds: [], claimedIds: [] };
}
