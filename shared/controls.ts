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
    title: 'Lệnh Chiến Đấu & Xúc Xắc',
    color: '#d4a853',
    items: [
      { keys: 'A', label: 'Đánh Thường', desc: 'Tung đòn vật lý vào mục tiêu đang chọn (tiêu hao 8 Thể lực).' },
      { keys: 'Q / E / R / T', label: '4 Kỹ Năng Chiến Đấu', desc: 'Ra lệnh thi triển kỹ năng theo lượt, hiện rõ tỷ lệ trúng, bạo & sát thương.' },
      { keys: 'Z', label: 'Tuyệt Kỹ Hệ Thống', desc: 'Kích hoạt chiêu đặc trưng của Hệ Thống đang sở hữu.' },
      { keys: 'D', label: 'Phòng Thủ Chủ Động', desc: 'Tăng +45% DEF, +25% Né trong 1 lượt và hồi +18 Thể lực.' },
      { keys: 'Tab', label: 'Kỹ Năng Thẩm Định', desc: 'Giải mã toàn bộ HP, ATK, DEF và bảng rơi của mục tiêu (cần mở khóa Thẩm Định).' },
      { keys: 'Esc', label: 'Hủy Thao Tác / Đóng Bảng', desc: 'Hủy hành động sinh tồn đang chạy dở hoặc đóng cửa sổ.' },
    ],
  },
  {
    id: 'survival',
    title: 'Sinh Tồn Thủ Công',
    color: '#4cc38a',
    items: [
      { keys: '1 / 2', label: 'Ăn / Uống Thủ Công', desc: 'Dùng lương thực (1) hoặc nước sạch (2) qua thanh tiến trình.' },
      { keys: '3 / 4', label: 'Hồi Huyết / Băng Bó', desc: 'Uống đan hồi HP (3) hoặc băng bó cầm máu (4).' },
      { keys: 'Shift', label: 'Xem Chi Tiết Đầy Đủ', desc: 'Giữ hoặc bấm nhanh Shift để bật/tắt thông số mô tả chi tiết.' },
      { keys: 'F1', label: 'Bảng Phím Tắt', desc: 'Mở/đóng bảng tra cứu phím tắt.' },
    ],
  },
  {
    id: 'panels',
    title: 'Bảng Điều Khiển Hệ Thống',
    color: '#5b9bd5',
    items: [
      { keys: 'I', label: 'Hành Trang & Nhân Vật', desc: 'Xem chỉ số, cộng điểm, trang bị, kỹ năng & nghề nghiệp.' },
      { keys: 'K', label: 'Hệ Thống & Cốt Truyện', desc: 'Nâng cấp Hệ Thống, Đột Biến, Quay Gacha & Nhiệm vụ Hệ Thống.' },
      { keys: 'B', label: 'Bản Đồ & Phó Bản', desc: 'Xem bảng thông số 7 Giới Vực, Dungeon (F→SSS) và Bí Cảnh.' },
      { keys: 'P', label: 'Linh Thú', desc: 'Quản lý đội hình thú cưng hỗ trợ tung đòn mỗi lượt.' },
      { keys: 'M', label: 'Thương Hội', desc: 'Cần chọn trạm Thương Hội tại Thành Trì để mua bán.' },
      { keys: 'F9', label: 'Bảng Admin', desc: 'Chỉ hiển thị với tài khoản Admin.' },
    ],
  },
];
