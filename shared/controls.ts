export interface DirectionalInput {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

/**
 * Tính góc Dash 8 hướng (lên, xuống, trái, phải và 4 hướng chéo) theo phím WASD/Mũi tên.
 * Nếu không giữ phím di chuyển nào sẽ trả về fallbackAngle (hướng di chuyển gần nhất).
 */
export function computeWasdDashAngle(input: DirectionalInput, fallbackAngle: number): number {
  let dx = 0;
  let dy = 0;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (dx === 0 && dy === 0) return fallbackAngle;
  return Math.atan2(dy, dx);
}

export const SHIFT_TAP_THRESHOLD_MS = 260;

export interface ShiftDetailState {
  shiftHeld: boolean;
  detailsPinned: boolean;
  shiftDownAt: number | null;
}

export function createShiftDetailState(): ShiftDetailState {
  return { shiftHeld: false, detailsPinned: false, shiftDownAt: null };
}

export function reduceShiftKeyDown(state: ShiftDetailState, nowMs: number): ShiftDetailState {
  if (state.shiftHeld) return state;
  return { ...state, shiftHeld: true, shiftDownAt: nowMs };
}

export function reduceShiftKeyUp(state: ShiftDetailState, nowMs: number): ShiftDetailState {
  const heldMs = state.shiftDownAt !== null ? Math.max(0, nowMs - state.shiftDownAt) : SHIFT_TAP_THRESHOLD_MS;
  const isTap = heldMs < SHIFT_TAP_THRESHOLD_MS;
  return {
    shiftHeld: false,
    detailsPinned: isTap ? !state.detailsPinned : state.detailsPinned,
    shiftDownAt: null,
  };
}

export function reduceShiftBlur(state: ShiftDetailState): ShiftDetailState {
  return { ...state, shiftHeld: false, shiftDownAt: null };
}

export function isShiftDetailsVisible(state: Pick<ShiftDetailState, 'shiftHeld' | 'detailsPinned'>): boolean {
  return state.shiftHeld || state.detailsPinned;
}

export interface HotkeyGroup {
  id: 'combat' | 'survival' | 'panels';
  title: string;
  color: string;
  items: Array<{ keys: string; label: string; desc: string }>;
}

export const HOTKEY_GROUPS: HotkeyGroup[] = [
  {
    id: 'combat',
    title: 'Chiến Đấu & Thân Pháp',
    color: '#22d3ee',
    items: [
      { keys: 'WASD / ↑↓←→', label: 'Di Chuyển', desc: 'Đi 8 hướng theo bản đồ.' },
      { keys: 'Space', label: 'Lướt (Dash)', desc: 'Lướt nhanh 8 hướng theo phím đang giữ (có thể lướt chéo).' },
      { keys: 'Chuột Trái', label: 'Đánh / Click Trạm', desc: 'Tấn công theo hướng trỏ chuột, hoặc click vào trạm đứng cạnh để mở.' },
      { keys: 'Giữ Q / E / R / T', label: '4 Kỹ Năng Chiến Đấu', desc: 'Giữ để ngắm vùng ảnh hưởng (Hitbox), thả tay để tung chiêu — gọn ngay cạnh WASD.' },
      { keys: 'Giữ Z', label: 'Tuyệt Kỹ Hệ Thống', desc: 'Thi triển Tuyệt Kỹ riêng của Hệ Thống đang thức tỉnh.' },
      { keys: 'F', label: 'Tương Tác Duy Nhất', desc: 'Mở trạm, qua cổng, hái thảo dược, nhặt Bảo Vật, câu cá.' },
      { keys: 'Tab', label: 'Kỹ Năng Thẩm Định', desc: 'Soi thông tin chi tiết, cấp bậc, ATK/DEF và thưởng của quái vật (cần học/sở hữu Thẩm Định).' },
      { keys: 'Chuột Phải / Esc', label: 'Hủy Ngắm / Đóng Bảng', desc: 'Hủy chiêu đang giữ ngắm hoặc đóng bảng hiện tại.' },
    ],
  },
  {
    id: 'survival',
    title: 'Sinh Tồn & Tiện Ích',
    color: '#4ade80',
    items: [
      { keys: '1 / 2', label: 'Hồi Máu / Mana Nhanh', desc: 'Uống nhanh Đan Dược HP (1) hoặc Tụ Khí Đan MP (2).' },
      { keys: '3 / 4', label: 'Ăn Uống / Giải Độc', desc: 'Bổ sung No/Khát (3) hoặc giải trừ Trúng Độc, Ma Khí (4).' },
      { keys: 'C', label: 'Ném Ngự Thú Hoàn', desc: 'Thu phục quái vật yếu máu thành Linh Thú (khi đã mở Ngự Thú).' },
      { keys: 'X', label: 'Hồi Thành Nhanh', desc: 'Dịch chuyển tức thời về Vạn Giới Thành (trừ khi PvP).' },
      { keys: 'Y', label: 'Mở Chat Thế Giới', desc: 'Đưa con trỏ thẳng vào ô chat toàn server.' },
      { keys: 'F1', label: 'Bảng Phím Tắt', desc: 'Bật/tắt bảng hướng dẫn phím tắt Hệ Thống.' },
    ],
  },
  {
    id: 'panels',
    title: 'Giao Diện Hệ Thống',
    color: '#facc15',
    items: [
      { keys: 'H', label: 'Hệ Thống (80 HT)', desc: 'Nâng cấp phiên bản, Đột Biến, Quay Gacha & Cốt Truyện.' },
      { keys: 'I', label: 'Nhân Vật & Kho Đồ', desc: 'Cộng điểm tự do, Trang Bị, Nghề Nghiệp, Danh Hiệu & Kỹ Năng.' },
      { keys: 'O', label: 'Cây Kỹ Năng 5 Nhánh', desc: 'Mở thẳng Cây Kỹ Năng để nâng SP theo 5 hướng.' },
      { keys: 'J', label: 'Nhiệm Vụ & Công Hội', desc: 'Nhiệm vụ Tân Thủ, Quest Ẩn, Công Hội ngày/tháng & đổi Bùa Hộ Mệnh.' },
      { keys: 'U', label: 'Bang Hội, Thành & Áp Tiêu', desc: 'Lập Bang/Thành/Chợ, Tổ Đội & nhận nhiệm vụ Áp Tiêu.' },
      { keys: 'P / G / N / K', label: 'Thú / Ruộng / Câu / Chế', desc: 'Mở nhanh các tính năng nghề đời sống khi đã mở khóa.' },
      { keys: 'M / V / B', label: 'Chợ / PvP / Thế Giới', desc: 'Cửa Hàng Hệ Thống, Chợ Đen, Bản Đồ, Dungeon & 15 Vùng.' },
      { keys: 'L', label: 'Bảng Xếp Hạng & Anh Linh', desc: 'BXH Lực Chiến, Mạo Hiểm Giả, Bang, Thành & Đền Anh Linh.' },
      { keys: 'F9', label: 'Bảng Admin (Nếu là Admin)', desc: 'Mở Console test toàn diện chỉ số, teleport, sự kiện & hồi sinh.' },
    ],
  },
];
