import { createStaticItem } from './items';
import type { CharacterState, ItemInstance, StatKey } from './types';

/** What the road remembers about a character. */
export interface WildStoryState {
  /** Good deeds push this up, cruelty pulls it down (-20..20). */
  karma: number;
  /** Promises and grudges that later events look for. */
  flags: string[];
  /** Most recent events, newest last, so they do not repeat back to back. */
  recent: string[];
  /** How many choices the character has made on the road. */
  choices: number;
}

export const EMPTY_WILD_STORY: WildStoryState = { karma: 0, flags: [], recent: [], choices: 0 };

export interface WildOutcome {
  text: string;
  /** Multiplied by depth reward. */
  gold?: number;
  /** Share of the EXP needed for the next level, in percent. */
  expPct?: number;
  hpPct?: number;
  mpPct?: number;
  staminaPct?: number;
  items?: Array<[templateId: string, count: number]>;
  karma?: number;
  addFlag?: string;
  removeFlag?: string;
  /** Starts a fight right after. */
  fight?: boolean;
  statPoints?: number;
}

export interface WildChoice {
  id: string;
  label: string;
  /** Stat that improves the odds. */
  stat?: StatKey;
  /** Success chance at 10 points of the stat; omitted means it always works. */
  chance?: number;
  costGold?: number;
  costItem?: [templateId: string, count: number];
  good: WildOutcome;
  bad?: WildOutcome;
}

export interface WildEventDef {
  id: string;
  title: string;
  text: string;
  weight?: number;
  needFlag?: string;
  minKarma?: number;
  maxKarma?: number;
  choices: WildChoice[];
}

export const WILD_EVENTS: WildEventDef[] = [
  {
    id: 'wounded_merchant', title: 'Thương nhân bị thương',
    text: 'Một người đàn ông ôm vết chém ngồi bên xe hàng lật. Bọn cướp vừa bỏ đi chưa xa.',
    choices: [
      { id: 'help', label: 'Băng bó cho họ', costItem: ['bandage_cloth', 1], good: { text: 'Người ấy ghi nhớ tên bạn và hứa sẽ trả ơn.', karma: 3, expPct: 4, addFlag: 'merchant_debt' } },
      { id: 'chase', label: 'Đuổi theo bọn cướp', good: { text: 'Bạn bắt kịp chúng ngay khúc quanh.', karma: 2, addFlag: 'merchant_debt', fight: true } },
      { id: 'rob', label: 'Lấy nốt số hàng', good: { text: 'Xe còn kha khá đồ. Ánh mắt người ấy bám theo bạn rất lâu.', gold: 90, karma: -4, addFlag: 'merchant_grudge' } },
    ],
  },
  {
    id: 'merchant_returns', title: 'Người thương nhân năm nào', needFlag: 'merchant_debt', weight: 3,
    text: 'Người bạn từng cứu giờ đã có cả đoàn xe. Họ nhận ra bạn từ xa.',
    choices: [
      { id: 'gift', label: 'Nhận quà cảm ơn', good: { text: 'Họ dúi vào tay bạn một túi nặng.', gold: 160, items: [['pot_hp_medium', 2]], removeFlag: 'merchant_debt' } },
      { id: 'refuse', label: 'Từ chối, chỉ xin tin tức', good: { text: 'Bạn nghe được nhiều điều về vùng đất phía trước.', expPct: 14, karma: 2, removeFlag: 'merchant_debt' } },
    ],
  },
  {
    id: 'merchant_revenge', title: 'Món nợ quay lại', needFlag: 'merchant_grudge', weight: 3,
    text: 'Người bạn từng cướp đứng chặn đường, sau lưng là một tay đánh thuê.',
    choices: [
      { id: 'repay', label: 'Trả lại tiền và xin lỗi', costGold: 120, good: { text: 'Họ im lặng nhận tiền rồi quay đi. Lòng bạn nhẹ hơn.', karma: 4, removeFlag: 'merchant_grudge' } },
      { id: 'fight', label: 'Rút vũ khí', good: { text: 'Không còn gì để nói.', karma: -1, removeFlag: 'merchant_grudge', fight: true } },
      { id: 'talk', label: 'Thuyết phục họ bỏ qua', stat: 'cha', chance: 45, good: { text: 'Lời nói của bạn có sức nặng. Họ rút lui.', expPct: 6, removeFlag: 'merchant_grudge' }, bad: { text: 'Chưa nói hết câu, tay đánh thuê đã lao tới.', hpPct: -12, removeFlag: 'merchant_grudge', fight: true } },
    ],
  },
  {
    id: 'old_shrine', title: 'Miếu hoang bên suối',
    text: 'Bát hương nguội lạnh, mái ngói sụp một góc. Dưới tượng có hòm công đức còn khóa.',
    choices: [
      { id: 'pray', label: 'Thắp một nén hương', costGold: 15, good: { text: 'Gió lặng đi. Bạn thấy khỏe hơn hẳn.', hpPct: 30, mpPct: 30, karma: 1 } },
      { id: 'repair', label: 'Lợp lại mái ngói', stat: 'vit', chance: 70, good: { text: 'Xong việc, bạn tìm thấy viên đá sáng dưới bệ thờ.', items: [['mat_ngo_dao', 1]], karma: 3, staminaPct: -20 }, bad: { text: 'Xà nhà mục gãy, bạn ngã đau.', hpPct: -12, karma: 1 } },
      { id: 'break', label: 'Phá khóa hòm', stat: 'luk', chance: 50, good: { text: 'Tiền lẻ nhiều năm đổ ra như thóc.', gold: 130, karma: -3 }, bad: { text: 'Tượng nứt đôi, một bóng đen chui ra.', karma: -3, fight: true } },
    ],
  },
  {
    id: 'lost_child', title: 'Đứa trẻ lạc đường',
    text: 'Một đứa bé ngồi khóc giữa ngã ba, tay ôm chặt con chó gỗ.',
    choices: [
      { id: 'escort', label: 'Dắt về tận nhà', good: { text: 'Cả làng ra đón. Bà của bé nhét cho bạn bọc bánh.', karma: 3, staminaPct: -15, items: [['food_ration', 2]], addFlag: 'village_friend' } },
      { id: 'point', label: 'Chỉ đường rồi đi tiếp', good: { text: 'Đứa bé gật đầu, chạy đi.', expPct: 3 } },
      { id: 'suspect', label: 'Quan sát kỹ trước đã', stat: 'int', chance: 50, good: { text: 'Cái bóng của nó có chín đuôi. Hồ ly cười, ném cho bạn viên ngọc rồi biến mất.', items: [['mat_linh_ngoc', 1]], expPct: 6 }, bad: { text: 'Chỉ là một đứa trẻ thật. Nó sợ hãi bỏ chạy.', karma: -1 } },
    ],
  },
  {
    id: 'village_feast', title: 'Hội làng', needFlag: 'village_friend', weight: 3,
    text: 'Ngôi làng bạn từng giúp đang mở hội. Họ kéo bạn vào mâm.',
    choices: [
      { id: 'eat', label: 'Ăn uống no say', good: { text: 'Bạn no căng, mọi mệt mỏi tan hết.', hpPct: 100, mpPct: 100, staminaPct: 100, removeFlag: 'village_friend' } },
      { id: 'wrestle', label: 'Thi đấu vật', stat: 'atk', chance: 55, good: { text: 'Bạn thắng giải nhất!', gold: 140, expPct: 8, removeFlag: 'village_friend' }, bad: { text: 'Bạn bị vật ngửa, cả làng cười vang.', hpPct: -8, expPct: 4, removeFlag: 'village_friend' } },
    ],
  },
  {
    id: 'sealed_chest', title: 'Rương đồng có bùa',
    text: 'Chiếc rương nửa chìm trong đất, lá bùa trên nắp còn đỏ tươi.',
    choices: [
      { id: 'force', label: 'Cạy bằng sức', stat: 'atk', chance: 55, good: { text: 'Nắp rương bật tung.', gold: 110, items: [['chest_F', 1]] }, bad: { text: 'Bùa nổ ngay trước mặt.', hpPct: -18 } },
      { id: 'read', label: 'Giải lá bùa', stat: 'int', chance: 50, good: { text: 'Bùa mờ dần, rương tự mở.', gold: 90, items: [['mat_ngo_dao', 1]], expPct: 5 }, bad: { text: 'Bạn đọc sai một chữ. Linh lực bị hút đi.', mpPct: -35 } },
      { id: 'leave', label: 'Không tham, đi tiếp', good: { text: 'Đằng sau vang lên tiếng nổ. Có người khác vừa chạm vào rương.', karma: 1, expPct: 2 } },
    ],
  },
  {
    id: 'gambler', title: 'Chiếu bạc ven đường',
    text: 'Một ông lão xóc đĩa dưới gốc đa, miệng ngậm tẩu. “Ván này chẵn hay lẻ?”',
    choices: [
      { id: 'small', label: 'Cược nhỏ', stat: 'luk', chance: 48, costGold: 30, good: { text: 'Trúng! Ông lão đẩy tiền sang.', gold: 65 }, bad: { text: 'Trật. Ông lão rít một hơi thuốc.' } },
      { id: 'big', label: 'Cược lớn', stat: 'luk', chance: 40, costGold: 150, good: { text: 'Cả chiếu ồ lên. Bạn vét sạch tiền.', gold: 380 }, bad: { text: 'Trắng tay.' } },
      { id: 'expose', label: 'Vạch trò gian lận', stat: 'agi', chance: 45, good: { text: 'Bạn giữ được cổ tay ông lão, xu giả rơi ra. Người xem góp tiền thưởng bạn.', gold: 80, karma: 2, expPct: 4 }, bad: { text: 'Không có bằng chứng, bạn bị đám đông xua đi.', hpPct: -6 } },
    ],
  },
  {
    id: 'trapped_beast', title: 'Linh thú mắc bẫy',
    text: 'Con cáo trắng kẹt chân trong bẫy sắt, gầm gừ khi bạn lại gần.',
    choices: [
      { id: 'free', label: 'Gỡ bẫy cho nó', stat: 'spi', chance: 60, good: { text: 'Nó liếm tay bạn rồi chạy vào rừng.', karma: 3, addFlag: 'fox_debt' }, bad: { text: 'Nó hoảng loạn cắn bạn trước khi thoát ra.', hpPct: -10, karma: 2, addFlag: 'fox_debt' } },
      { id: 'kill', label: 'Kết liễu, lấy nguyên liệu', good: { text: 'Bộ da khá đẹp.', items: [['mat_yeu_thu_nhuc', 2], ['mat_quai_hach', 1]], karma: -3 } },
      { id: 'wait', label: 'Chờ thợ săn quay lại', good: { text: 'Thợ săn trả công bạn canh giúp con mồi.', gold: 45 } },
    ],
  },
  {
    id: 'fox_returns', title: 'Cáo trắng dẫn đường', needFlag: 'fox_debt', weight: 3,
    text: 'Con cáo bạn từng cứu đứng trên tảng đá, ngoái đầu chờ bạn theo sau.',
    choices: [
      { id: 'follow', label: 'Đi theo nó', good: { text: 'Nó dẫn bạn tới hang giấu đầy linh thảo.', items: [['mat_thao_duoc', 4], ['mat_linh_ngoc', 1]], expPct: 8, removeFlag: 'fox_debt' } },
      { id: 'pet', label: 'Gọi nó lại gần', good: { text: 'Nó nằm cạnh bạn cả buổi. Vết thương khép lại.', hpPct: 60, mpPct: 60, karma: 1, removeFlag: 'fox_debt' } },
    ],
  },
  {
    id: 'bridge_troll', title: 'Kẻ thu phí qua cầu',
    text: 'Gã khổng lồ nằm chắn cầu treo. “Nộp tiền, hoặc đi vòng ba ngày đường.”',
    choices: [
      { id: 'pay', label: 'Trả phí', costGold: 40, good: { text: 'Gã nhấc chân cho bạn qua, còn chỉ chỗ có quặng.', items: [['mat_huyen_thiet', 2]] } },
      { id: 'riddle', label: 'Thách gã giải đố', stat: 'int', chance: 50, good: { text: 'Gã gãi đầu đến tối. Bạn qua cầu miễn phí.', expPct: 8 }, bad: { text: 'Gã nổi cáu và vung chùy.', fight: true } },
      { id: 'sneak', label: 'Đu dây phía dưới', stat: 'agi', chance: 55, good: { text: 'Bạn qua êm, còn nhặt được túi tiền gã đánh rơi.', gold: 60 }, bad: { text: 'Dây đứt, bạn rơi xuống nước lạnh.', hpPct: -14, staminaPct: -20 } },
    ],
  },
  {
    id: 'sword_stone', title: 'Kiếm cắm trong đá',
    text: 'Lưỡi kiếm gỉ nằm trong tảng đá đầy vết tay người đi trước.',
    choices: [
      { id: 'pull', label: 'Rút kiếm', stat: 'atk', chance: 35, good: { text: 'Đá nứt toác. Kiếm tan thành ánh sáng, nhập vào người bạn.', statPoints: 1, expPct: 6 }, bad: { text: 'Kiếm không nhúc nhích. Tay bạn rách toạc.', hpPct: -8 } },
      { id: 'study', label: 'Ngồi xem vết kiếm', stat: 'spi', chance: 65, good: { text: 'Bạn hiểu ra một phần kiếm ý.', expPct: 12 }, bad: { text: 'Bạn nhìn đến hoa cả mắt.', mpPct: -20 } },
    ],
  },
  {
    id: 'poison_spring', title: 'Suối nước xanh ngọc',
    text: 'Nước trong vắt nhưng quanh bờ không có lấy một dấu chân thú.',
    choices: [
      { id: 'drink', label: 'Uống một ngụm', stat: 'vit', chance: 45, good: { text: 'Linh khí tràn khắp người.', hpPct: 50, mpPct: 50, expPct: 5 }, bad: { text: 'Bụng bạn quặn lại. Nước có độc.', hpPct: -22 } },
      { id: 'collect', label: 'Múc mang về', good: { text: 'Độc dược tốt cho người biết dùng.', items: [['mat_doc_thao', 2], ['raw_water_flask', 1]] } },
      { id: 'purify', label: 'Thanh tẩy dòng suối', stat: 'spi', chance: 50, good: { text: 'Cá bơi trở lại. Một giọt tiên lộ đọng trên lá.', karma: 3, items: [['mat_tien_lo', 1]] }, bad: { text: 'Bạn kiệt linh lực trước khi xong.', mpPct: -50, karma: 1 } },
    ],
  },
  {
    id: 'rival_cultivator', title: 'Tu sĩ chặn đường',
    text: 'Một người trẻ tuổi cúi chào rất lễ độ rồi rút kiếm. “Xin chỉ giáo.”',
    choices: [
      { id: 'duel', label: 'Nhận lời', good: { text: 'Hai bên cùng lùi ba bước.', fight: true } },
      { id: 'teach', label: 'Trao đổi kinh nghiệm', stat: 'int', chance: 60, good: { text: 'Nói chuyện đến khuya, cả hai đều sáng ra.', expPct: 12, karma: 1 }, bad: { text: 'Người ấy thất vọng bỏ đi.', expPct: 2 } },
      { id: 'bluff', label: 'Dọa cho họ sợ', stat: 'cha', chance: 50, good: { text: 'Họ vội dâng lễ vật rồi chạy mất.', gold: 85, karma: -1 }, bad: { text: 'Họ bật cười và lao tới.', hpPct: -8, fight: true } },
    ],
  },
  {
    id: 'bounty_poster', title: 'Cáo thị truy nã', maxKarma: -5, weight: 2,
    text: 'Bức vẽ trên cáo thị trông rất quen. Đó là bạn.',
    choices: [
      { id: 'tear', label: 'Xé cáo thị', good: { text: 'Có tiếng huýt sáo sau lưng. Thợ săn tiền thưởng đã thấy bạn.', fight: true } },
      { id: 'bribe', label: 'Hối lộ người gác', costGold: 200, good: { text: 'Cáo thị được thay bằng mặt người khác.', karma: 4 } },
      { id: 'atone', label: 'Làm công chuộc lỗi', good: { text: 'Một ngày khuân vác. Người ta bớt nhìn bạn bằng ánh mắt dè chừng.', karma: 5, staminaPct: -50 } },
    ],
  },
  {
    id: 'black_market', title: 'Người đàn bà che mặt', maxKarma: -3, weight: 2,
    text: '“Nghe danh đã lâu. Ta chỉ bán cho hạng người như ngươi.”',
    choices: [
      { id: 'buy', label: 'Mua gói hàng kín', costGold: 110, good: { text: 'Bên trong là hàng hiếm, không rõ nguồn gốc.', items: [['mat_ma_huyet', 2], ['mat_ngo_dao', 1]], karma: -1 } },
      { id: 'report', label: 'Báo cho lính tuần', good: { text: 'Lính thưởng bạn. Tên bạn bớt xấu đi.', gold: 60, karma: 4 } },
    ],
  },
  {
    id: 'pilgrims', title: 'Đoàn hành hương', minKarma: 5, weight: 2,
    text: 'Họ nhận ra bạn qua lời kể dọc đường và xin được đi cùng một đoạn.',
    choices: [
      { id: 'walk', label: 'Đi cùng họ', good: { text: 'Tiếng tụng kinh làm vết thương dịu hẳn.', hpPct: 60, mpPct: 40, expPct: 6 } },
      { id: 'bless', label: 'Xin một lời chúc phúc', good: { text: 'Người trưởng đoàn đặt vào tay bạn lá bùa nhỏ.', items: [['pot_tay_tuy', 1]], karma: 1 } },
    ],
  },
  {
    id: 'hermit', title: 'Ẩn sĩ trên đỉnh đồi', minKarma: 8, weight: 2,
    text: '“Người có lòng như ngươi, ta chờ đã lâu.” Ông lão rót hai chén trà.',
    choices: [
      { id: 'tea', label: 'Uống trà luận đạo', good: { text: 'Chén trà cạn, đầu óc bạn sáng như gương.', statPoints: 2, expPct: 10, karma: -4 } },
      { id: 'treasure', label: 'Hỏi về kho báu', good: { text: 'Ông thở dài, chỉ cho bạn một gốc cây rỗng.', gold: 260, karma: -3 } },
    ],
  },
  {
    id: 'storm', title: 'Bão kéo tới',
    text: 'Trời tối sầm. Gần đây có một hang đá và một gốc cổ thụ.',
    choices: [
      { id: 'cave', label: 'Trú trong hang', stat: 'luk', chance: 60, good: { text: 'Hang khô ráo, còn sót đồ của người đi trước.', staminaPct: 30, items: [['firewood_bundle', 1], ['bandage_cloth', 1]] }, bad: { text: 'Hang đã có chủ.', fight: true } },
      { id: 'tree', label: 'Đứng dưới gốc cây', stat: 'agi', chance: 50, good: { text: 'Sét đánh trúng cây ngay khi bạn nhảy ra. Lõi gỗ cháy thành linh mộc.', items: [['mat_linh_moc', 3]] }, bad: { text: 'Sét đánh sượt qua người bạn.', hpPct: -20 } },
      { id: 'march', label: 'Đội mưa đi tiếp', good: { text: 'Ướt sũng, nhưng ý chí bạn vững hơn.', staminaPct: -30, expPct: 7 } },
    ],
  },
  {
    id: 'battlefield', title: 'Bãi chiến trường cũ',
    text: 'Giáo gãy cắm đầy đồng. Quạ đậu im trên những bộ giáp rỗng.',
    choices: [
      { id: 'bury', label: 'Chôn cất hài cốt', good: { text: 'Hoàng hôn xuống, gió thổi qua như lời cảm ơn.', karma: 3, staminaPct: -25, expPct: 7 } },
      { id: 'loot', label: 'Nhặt nhạnh vũ khí', stat: 'luk', chance: 55, good: { text: 'Còn vài thứ dùng được.', items: [['mat_huyen_thiet', 3]], gold: 40, karma: -1 }, bad: { text: 'Một bàn tay xương nắm lấy cổ chân bạn.', karma: -1, fight: true } },
    ],
  },
  {
    id: 'rune_wall', title: 'Vách đá khắc chữ',
    text: 'Những ký tự phát sáng đổi vị trí mỗi khi bạn chớp mắt.',
    choices: [
      { id: 'memorize', label: 'Cố ghi nhớ', stat: 'int', chance: 50, good: { text: 'Bạn giữ lại được một câu khẩu quyết.', expPct: 15 }, bad: { text: 'Đầu bạn đau như búa bổ.', mpPct: -40, hpPct: -5 } },
      { id: 'rub', label: 'In lại bằng giấy than', good: { text: 'Bản in mờ nhòe nhưng người sưu tầm vẫn trả giá.', gold: 70 } },
    ],
  },
  {
    id: 'starving_soldier', title: 'Người lính đào ngũ',
    text: 'Anh ta gầy rộc, tay vẫn nắm ngọn giáo. “Cho tôi chút gì ăn, tôi có thứ để đổi.”',
    choices: [
      { id: 'feed', label: 'Chia lương khô', costItem: ['food_ration', 1], good: { text: 'Anh ta vẽ cho bạn đường tuần tra của quái.', karma: 2, expPct: 9 } },
      { id: 'buy', label: 'Mua ngọn giáo', costGold: 50, good: { text: 'Mũi giáo là huyền thiết thật.', items: [['mat_huyen_thiet', 4]] } },
      { id: 'turn_in', label: 'Giao cho quân đội', good: { text: 'Bạn nhận tiền thưởng. Anh ta không nhìn bạn.', gold: 95, karma: -2 } },
    ],
  },
  {
    id: 'mirror_lake', title: 'Hồ soi bóng',
    text: 'Bóng dưới nước không làm theo bạn. Nó mỉm cười trước.',
    choices: [
      { id: 'fight', label: 'Đánh với cái bóng', good: { text: 'Nó trèo lên bờ, cầm đúng vũ khí của bạn.', fight: true } },
      { id: 'ask', label: 'Hỏi nó một câu', stat: 'spi', chance: 50, good: { text: 'Nó chỉ cho bạn điểm yếu của chính mình.', statPoints: 1 }, bad: { text: 'Nó hỏi ngược lại, và bạn không trả lời được.', mpPct: -30 } },
      { id: 'stone', label: 'Ném đá xuống hồ', good: { text: 'Mặt nước vỡ ra, vài con cá nổi lên.', items: [['mat_bang_tam', 1]] } },
    ],
  },
  {
    id: 'beehive', title: 'Tổ ong khổng lồ',
    text: 'Mật vàng nhỏ từng giọt xuống phiến đá. Tiếng vo ve nghe như tiếng trống.',
    choices: [
      { id: 'smoke', label: 'Đốt khói xua ong', costItem: ['firewood_bundle', 1], good: { text: 'Bạn lấy được nguyên tảng mật.', hpPct: 40, items: [['pot_hp_small', 3]] } },
      { id: 'grab', label: 'Chộp lấy rồi chạy', stat: 'agi', chance: 50, good: { text: 'Nhanh như gió!', items: [['pot_hp_small', 2], ['pot_mp_small', 2]] }, bad: { text: 'Cả đàn ong đuổi theo bạn.', hpPct: -16, items: [['pot_hp_small', 1]] } },
      { id: 'pass', label: 'Đi vòng', good: { text: 'Bạn nhặt ít thảo dược bên đường.', items: [['mat_thao_duoc', 2]] } },
    ],
  },
];

const clampKarma = (v: number) => Math.max(-20, Math.min(20, v));

export function getWildStory(char: CharacterState): WildStoryState {
  return { ...EMPTY_WILD_STORY, ...(char.wildStory ?? {}) };
}

export function describeKarma(karma: number): string {
  if (karma >= 8) return 'Được kính trọng';
  if (karma >= 3) return 'Có tiếng tốt';
  if (karma <= -8) return 'Bị truy lùng';
  if (karma <= -3) return 'Mang tiếng xấu';
  return 'Chưa ai biết tên';
}

export function pickWildEvent(char: CharacterState, rng: () => number = Math.random): WildEventDef {
  const story = getWildStory(char);
  const pool = WILD_EVENTS.filter(
    (e) =>
      !story.recent.includes(e.id) &&
      (!e.needFlag || story.flags.includes(e.needFlag)) &&
      (e.minKarma === undefined || story.karma >= e.minKarma) &&
      (e.maxKarma === undefined || story.karma <= e.maxKarma)
  );
  const total = pool.reduce((sum, e) => sum + (e.weight ?? 1), 0);
  let roll = rng() * total;
  for (const e of pool) {
    roll -= e.weight ?? 1;
    if (roll < 0) return e;
  }
  return pool[pool.length - 1] ?? WILD_EVENTS[0];
}

export function getChoiceChance(char: CharacterState, choice: WildChoice): number | null {
  if (choice.chance === undefined) return null;
  const stat = choice.stat ? char.baseStats?.[choice.stat] ?? 10 : 10;
  return Math.max(10, Math.min(95, Math.round(choice.chance + (stat - 10) * 1.2)));
}

const countOf = (char: CharacterState, templateId: string) =>
  char.inventory.filter((i) => i.templateId === templateId).reduce((n, i) => n + i.quantity, 0);

export function getStaticItemName(templateId: string): string {
  return createStaticItem(templateId, 1).name;
}

/** Why a choice cannot be taken right now, or null. */
export function getChoiceBlock(char: CharacterState, choice: WildChoice): string | null {
  if (choice.costGold && char.gold < choice.costGold) return `Cần ${choice.costGold} Linh Thạch`;
  if (choice.costItem && countOf(char, choice.costItem[0]) < choice.costItem[1]) {
    return `Cần ${choice.costItem[1]} ${getStaticItemName(choice.costItem[0])}`;
  }
  return null;
}

export interface WildChoiceResult {
  success: boolean;
  chance: number | null;
  rolled: number | null;
  outcome: WildOutcome;
  gold: number;
  items: ItemInstance[];
  story: WildStoryState;
}

export function resolveWildChoice(
  char: CharacterState,
  event: WildEventDef,
  choice: WildChoice,
  rewardMult: number,
  rng: () => number = Math.random
): WildChoiceResult {
  const chance = getChoiceChance(char, choice);
  const rolled = chance === null ? null : Math.floor(rng() * 100) + 1;
  const success = chance === null || rolled! <= chance;
  const outcome = success ? choice.good : choice.bad ?? choice.good;
  const before = getWildStory(char);
  const flags = new Set(before.flags);
  if (outcome.removeFlag) flags.delete(outcome.removeFlag);
  if (outcome.addFlag) flags.add(outcome.addFlag);
  const levelMult = 1 + Math.max(0, char.level - 1) * 0.06;
  return {
    success,
    chance,
    rolled,
    outcome,
    // Wagers pay a fixed amount, so the cost and the prize stay in proportion
    gold: outcome.gold ? Math.round(outcome.gold * (choice.costGold ? 1 : Math.max(0.8, rewardMult) * levelMult)) : 0,
    items: (outcome.items ?? []).map(([id, n]) => createStaticItem(id, n)),
    story: {
      karma: clampKarma(before.karma + (outcome.karma ?? 0)),
      flags: [...flags],
      recent: [...before.recent, event.id].slice(-6),
      choices: before.choices + 1,
    },
  };
}

/** Every template id the events mention; used by the smoke test. */
export function listWildEventItemIds(): string[] {
  const ids = new Set<string>();
  for (const e of WILD_EVENTS) {
    for (const c of e.choices) {
      if (c.costItem) ids.add(c.costItem[0]);
      for (const o of [c.good, c.bad]) for (const [id] of o?.items ?? []) ids.add(id);
    }
  }
  return [...ids];
}

