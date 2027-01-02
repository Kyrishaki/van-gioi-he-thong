export interface GuideStepDef {
  id: string;
  part: number;
  title: string;
  subtitle: string;
  summary: string;
  bullets: string[];
  tip: string;
  actionModal?: 'progress' | 'rift' | 'fishing' | 'farm' | 'pets' | 'craft' | 'market' | 'inventory' | 'system';
  actionLabel?: string;
}

export const BEGINNER_GUIDE_STEPS: GuideStepDef[] = [
  {
    id: 'vitals_injuries',
    part: 1,
    title: 'Sinh lực, Chỉ số & Chấn thương',
    subtitle: 'Theo dõi thể trạng sống còn ngay trên màn hình chính',
    summary:
      'Thanh đầu trang hiển thị trực quan HP (Máu), MP (Năng lượng) và TL (Thể lực). Cột trái tóm tắt chỉ số chiến đấu cùng các chấn thương nhân vật đang chịu.',
    bullets: [
      'HP về 0 sẽ khiến nhân vật gục ngã; MP dùng cho bộ chiêu [Q/E/R/T] và TL dùng cho câu cá, hoạt động sinh tồn.',
      'Bảng Chỉ số & Chấn thương cột trái hiển thị Lực chiến (LC), ATK/DEF, INT/AGI/LUK và tỉ lệ Trúng / Bạo / Né theo thời gian thực.',
      'Đòn quái đánh trúng có thể gây Gãy chân (-30% Chạy, -12% Né), Chảy máu (-HP/lượt), Nhiễm độc (-15% Chính xác) hoặc Đau nhức (-12% ATK).',
      'Khi bị thương, bấm nút Sơ cứu ngay trong bảng cột trái hoặc vào Quán trọ trong Thành trì để phục hồi HP / MP / Thể lực.',
    ],
    tip: 'Luôn liếc bảng Chấn thương trước khi gặp Boss hoặc chọn Chạy — gãy chân sẽ làm tỉ lệ thoát giao tranh tụt mạnh.',
    actionModal: 'inventory',
    actionLabel: 'Nhân vật',
  },
  {
    id: 'explore_rng',
    part: 2,
    title: 'Khám phá & Quay số 1d100',
    subtitle: 'Mọi biến cố dã ngoại đều được quay số minh bạch',
    summary:
      'Chọn độ sâu phù hợp lực chiến (Gần thành → Rừng ven → Hoang dã → Tuyệt địa) rồi bấm Dò tìm (1d100) để gặp quái, sự kiện hoặc Cơ Duyên.',
    bullets: [
      'Vòng quay số 1d100 chạy mượt và dừng trên thanh xác suất, giúp bạn thấy rõ mình vượt hay trượt ngưỡng thành công.',
      'Độ sâu càng cao thì tỉ lệ gặp quái càng dày, hạng quái cao hơn nhưng phần thưởng EXP và Linh Thạch cũng nhân bội.',
      'Khi gặp sự kiện, bạn có thể tung trúng Cơ Duyên kỳ ngộ để mở khóa sớm tính năng trước cả khi làm xong nhiệm vụ chương.',
      'Các vùng sâu hơn sẽ tự mở khi bạn hoàn thành mốc Tiến trình tương ứng.',
    ],
    tip: 'Mới vào Lv.1 hãy dò tìm ở Gần thành để gom cấp, trang bị và tích lũy tiến trình mở khóa Chương 1.',
  },
  {
    id: 'combat_skills',
    part: 3,
    title: 'Chiến đấu & Bộ chiêu',
    subtitle: 'Làm chủ lượt đánh, ý định quái và phím tắt nhanh',
    summary:
      'Trận đánh diễn ra theo lượt với thông số rõ ràng cho từng nút hành động. Quan sát ý định lượt tới của quái để chọn tấn công, phòng thủ hay rút lui hợp lý.',
    bullets: [
      'Đánh [A]: đòn cơ bản không tốn MP; Thủ [D]: tăng DEF giảm sát thương lượt tới và hồi ngay 14% MP.',
      'Bộ chiêu [Q / E / R / T]: kỹ năng chủ động có hồi chiêu theo lượt; chiêu Hệ thống [Z] đánh toàn bộ mục tiêu.',
      'Bắt thú [C]: chỉ khả dụng sau khi mở khóa Ngự thú (C4); quái càng thấp máu thì tỉ lệ bắt càng cao.',
      'Chạy: tính theo AGI và trừ trực tiếp 30% nếu đang bị Gãy chân. Dùng phím [1] / [2] để uống nhanh đan HP / MP.',
    ],
    tip: 'Nếu quái hiện ý định Đòn nặng hoặc Cào chảy máu, hãy cân nhắc nhấn Thủ [D] để giữ mạng và hồi MP cho chiêu sau.',
    actionModal: 'system',
    actionLabel: 'Hệ thống',
  },
  {
    id: 'progression_fate',
    part: 4,
    title: 'Tiến trình 6 Chương & Cơ duyên',
    subtitle: 'Mở khóa từng tính năng qua nhiệm vụ hoặc kỳ ngộ',
    summary:
      'Thay vì đổ dồn mọi thứ từ đầu, game mở dần 6 chương tiến trình rõ ràng. Bạn có thể hoàn thành mục tiêu chương hoặc tình cờ gặp Cơ Duyên khi dò tìm.',
    bullets: [
      'C1 mở Auto-Pilot [F8]; C2 mở Câu cá; C3 mở Trồng trọt & Chế tạo; C4 mở Thú cưng.',
      'C5 mở Bản đồ rộng & các bậc săn Boss sâu hơn; C6 mở Đấu trường PvP và Bang hội.',
      'Thanh tiến độ chương hiện hành luôn ghim gọn ở trên cùng màn hình chiến đấu để bạn biết ngay mục tiêu tiếp theo.',
      'Bấm Nhận & Mở ngay khi đủ điều kiện để kích hoạt tính năng và nhận thưởng mốc.',
    ],
    tip: 'Mở mục Tiến trình bất cứ lúc nào để kiểm tra điều kiện mở từng tính năng đang có biểu tượng ổ khóa.',
    actionModal: 'progress',
    actionLabel: 'Tiến trình',
  },
  {
    id: 'autopilot_modular',
    part: 5,
    title: 'Auto-Pilot đa nhiệm [F8]',
    subtitle: 'Tự chọn đúng việc bạn muốn bot làm thay',
    summary:
      'Sau khi mở C1, Auto-Pilot cho phép bật tốc độ 1x / 2x / 3x và tích chọn độc lập từng mô-đun tự động ngay trên thanh điều khiển.',
    bullets: [
      'Chọn riêng từng công việc: Đánh (dò quái & giao tranh), Câu cá (khi ở vùng nước & còn lượt), Trồng (thu hoạch/tưới/gieo), Chế tạo (nấu đan HP) và Bán (bán cá/nông sản).',
      'Kèm các công tắc phụ: Chiêu (dùng Q/E/R/T/Z), Bắt thú, Boss và An toàn (tự uống thuốc / rút lui khi máu thấp).',
      'Bạn có thể tắt Đánh để bot chỉ chuyên câu cá, trồng trọt, chế tạo hoặc bán hàng theo ý muốn.',
      'Nhấn [F8] để bật/tắt tức thì; Auto-Pilot tự tạm dừng khi bạn mở giao diện con hoặc khi nhân vật gục ngã.',
    ],
    tip: 'Cấu hình mô-đun Auto-Pilot được lưu lại trong trình duyệt, không cần chỉnh lại mỗi lần vào game.',
    actionModal: 'progress',
    actionLabel: 'Tiến trình',
  },
  {
    id: 'fishing_realistic',
    part: 6,
    title: 'Câu cá Mồi tươi & Lure',
    subtitle: 'Đúng vùng nước, kéo tay công bằng và giới hạn 50 lượt tự động/ngày',
    summary:
      'Câu cá yêu cầu đứng ở vùng có nước (Đại Lục Vạn Giới, Thanh Mộc Lâm, Băng Tinh Cốc, Long Cung Hải Vực), có Cần câu và chọn đúng loại mồi.',
    bullets: [
      'Mồi tươi: tiêu hao 1 mồi mỗi lần quăng, dùng được cho cả kéo tay và Câu nhanh / Tự động.',
      'Mồi Lure (mồi giả): tái sử dụng theo độ bền, bắt buộc kéo tay để săn cá nặng và cá hiếm.',
      'Khi cá cắn câu, giữ chuột, chạm màn hình hoặc nhấn giữ [Space] để đưa khung xanh bám theo cá đến 100%.',
      'Câu nhanh / Tự động đạt tỉ lệ 70% và giới hạn tối đa 50 lượt mỗi ngày (đếm theo X/50 và làm mới sang ngày mới).',
    ],
    tip: 'Nếu Thể lực xuống thấp hơn 12, bấm ngay nút Hồi thể lực trong giao diện Hồ Câu để tiếp tục quăng cần.',
    actionModal: 'fishing',
    actionLabel: 'Câu cá',
  },
  {
    id: 'farming_pets',
    part: 7,
    title: 'Trồng trọt & Nuôi thú cưng',
    subtitle: 'Chọn đúng đất/khí hậu và giữ độ no cho Linh thú',
    summary:
      'Nông nghiệp và Ngự thú vận hành sát thực tế: đất trồng chịu ảnh hưởng khí hậu từng vùng, còn Linh thú ra trận sẽ hao độ no theo từng lượt đánh.',
    bullets: [
      'Trồng trọt cần Cuốc, Hạt giống phù hợp loại đất/khí hậu và tưới nước định kỳ để cây lớn đúng tốc độ.',
      'Cây trồng thu hoạch có thể bán ở Chợ khu vực, bán không thuế ở Chợ Đen hoặc dùng làm nguyên liệu chế tạo.',
      'Linh thú khi kích hoạt ra trận sẽ tiêu hao độ no (Hunger); hãy cho ăn bằng cá câu được, thực phẩm hoặc thức ăn thú.',
      'Giữ Linh thú đủ no để duy trì sát thương hỗ trợ và chỉ số chiến đấu tốt nhất.',
    ],
    tip: 'Kết hợp Câu cá + Nuôi thú là cách tự cung tự cấp tiết kiệm Linh Thạch nhất ở giai đoạn giữa game.',
    actionModal: 'farm',
    actionLabel: 'Trồng trọt',
  },
  {
    id: 'currency_markets',
    part: 8,
    title: 'Tiền tệ 3 cấp, Chợ khu vực & Chợ Đen',
    subtitle: 'Quản lý vốn khôn ngoan với tồn kho giới hạn từng vùng',
    summary:
      'Linh Thạch quy đổi 3 bậc rõ ràng: 100 Hạ phẩm = 1 Trung phẩm, 100 Trung phẩm = 1 Thượng phẩm. Mỗi khu vực có chợ riêng với lượng hàng có hạn mỗi ngày.',
    bullets: [
      'Cửa hàng mỗi khu vực giới hạn số lượng bán ra mỗi ngày (hiển thị còn X/Y hôm nay). Hết hàng phải chờ sang ngày mới hoặc đổi vùng.',
      'Cửa hàng hệ thống áp thuế Thương Hội 15% khi bán ra; bạn có thể theo dõi Sổ thu chi ngay trong giao diện Chợ.',
      'Chợ Đen CHỈ thu mua vật phẩm người chơi bán ra với 0% thuế và 0% chênh lệch (nhận đủ 100% giá trị gốc).',
      'Đặc biệt, nhóm hàng đang được Chợ Đen săn đón còn được nhân x1.35 giá thu mua.',
    ],
    tip: 'Giữ lại cá hiếm, nông sản và chiến lợi phẩm giá trị cao để bán tại Chợ Đen thay vì bán chịu thuế 15% ở cửa hàng thường.',
    actionModal: 'market',
    actionLabel: 'Chợ',
  },
];
