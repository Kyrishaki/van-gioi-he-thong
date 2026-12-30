import type { HiddenQuestState, RankTier, TutorialQuestState } from './types';

export interface TutorialQuestDef {
  id: string;
  step: number;
  title: string;
  desc: string;
  guideHint: string;
  quickModal?: 'progress' | 'system' | 'inventory' | 'pets' | 'farm' | 'fishing' | 'craft' | 'market' | 'pvp' | 'rift' | 'guild' | 'faction' | 'leaderboard';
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
    title: 'Kiểm Tra Chỉ Số & Cộng Điểm',
    desc: 'Mở mục Nhân vật ([I]) để xem trang bị, kỹ năng và cộng ít nhất 1 điểm thuộc tính.',
    guideHint: 'Mở Nhân vật ([I]) ở cột trái → bấm dấu + cạnh chỉ số bất kỳ.',
    quickModal: 'inventory',
    rewardGold: 40,
    rewardExp: 50,
    rewardTitleId: 'title_tan_thu',
  },
  {
    id: 'tut_first_explore',
    step: 2,
    title: 'Dò Tìm (1d100) & Hạ Quái Đầu Tiên',
    desc: 'Ở màn hình Chiến đấu, bấm Dò tìm (1d100) tại khu Gần thành và hạ gục ít nhất 1 quái vật.',
    guideHint: 'Màn Chiến đấu → chọn Gần thành → bấm Dò tìm (1d100) và đánh thắng.',
    rewardGold: 50,
    rewardExp: 60,
  },
  {
    id: 'tut_use_skill',
    step: 3,
    title: 'Thi Triển Bộ Chiêu [Q/E/R/T/Z]',
    desc: 'Dùng ít nhất 1 kỹ năng chủ động (Q/E/R/T) hoặc Tuyệt kỹ Hệ thống [Z] trong giao tranh.',
    guideHint: 'Khi gặp quái, nhấn Q / E / R / T hoặc Z (chú ý tiêu hao MP và hồi chiêu theo lượt).',
    rewardGold: 55,
    rewardExp: 70,
    rewardItemId: 'pot_mp_small',
  },
  {
    id: 'tut_treat_or_rest',
    step: 4,
    title: 'Hồi Phục Thể Trạng & Sơ Cứu',
    desc: 'Dùng nút Hồi đầy ở màn Chiến đấu để phục hồi HP / MP / Thể lực, hoặc Sơ cứu chấn thương ở cột trái.',
    guideHint: 'Nhấn nút Hồi đầy cạnh tên vùng (hoặc Sơ cứu nếu đang có Gãy chân / Chảy máu).',
    rewardGold: 60,
    rewardExp: 75,
    rewardItemId: 'bandage_cloth',
  },
  {
    id: 'tut_progression_c1',
    step: 5,
    title: 'Mở Khóa Chương 1: Auto-Pilot [F8]',
    desc: 'Hoàn thành mốc C1 (hạ 2 quái hoặc gặp Cơ duyên) và mở khóa Auto-Pilot đa nhiệm.',
    guideHint: 'Vào mục Tiến trình → nhấn Nhận & Mở ở mốc C1 Auto-Pilot.',
    quickModal: 'progress',
    rewardGold: 70,
    rewardExp: 90,
    rewardSkillPoints: 1,
  },
  {
    id: 'tut_market_trade',
    step: 6,
    title: 'Giao Dịch Tại Chợ Hoặc Chợ Đen',
    desc: 'Mở mục Chợ ([M]) để mua vật phẩm từ tồn kho khu vực hoặc bán chiến lợi phẩm tại Chợ Đen (0% thuế).',
    guideHint: 'Vào Chợ ([M]) → mua 1 món đồ hoặc chuyển sang tab Chợ đen bán 1 vật phẩm.',
    quickModal: 'market',
    rewardGold: 85,
    rewardExp: 100,
    rewardItemId: 'bait_worm',
  },
  {
    id: 'tut_life_skill',
    step: 7,
    title: 'Trải Nghiệm Bách Nghệ (Câu Cá / Trồng Trọt)',
    desc: 'Mở khóa Câu cá hoặc Trồng trọt qua Tiến trình, sau đó câu thành công 1 con cá hoặc thu hoạch 1 ô đất.',
    guideHint: 'Vào Câu cá ([N]) thả cần ở vùng nước, hoặc Trồng trọt ([G]) tưới/thu hoạch.',
    quickModal: 'fishing',
    rewardGold: 100,
    rewardExp: 120,
    rewardItemId: 'pot_hp_medium',
  },
  {
    id: 'tut_rest_graduate',
    step: 8,
    title: 'Tốt Nghiệp Tân Thủ (Lv.3 Hoặc 10 Quái)',
    desc: 'Đạt cấp Lv.3 hoặc hạ gục đủ 10 quái vật để hoàn thành trọn bộ hướng dẫn và nhận rương thưởng!',
    guideHint: 'Bật Auto-Pilot [F8] hoặc tự dò tìm đánh quái để lên Lv.3 nhanh chóng.',
    rewardGold: 160,
    rewardExp: 180,
    rewardItemId: 'chest_C',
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
