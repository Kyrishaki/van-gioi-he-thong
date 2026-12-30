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
    title: 'Chiến đấu & Chỉ định',
    color: '#d4a853',
    items: [
      { keys: 'A', label: 'Đánh thường', desc: 'Tấn công mục tiêu đang chọn theo công thức ATK & 1d100' },
      { keys: 'Q / E / R / T', label: '4 Kỹ năng trang bị', desc: 'Thi triển chiêu thức tự do build không gò bó class' },
      { keys: 'Z', label: 'Tuyệt kỹ Hệ thống', desc: 'Kích hoạt chiêu độc bản của Hệ thống đang thức tỉnh' },
      { keys: 'D', label: 'Phòng thủ', desc: 'Tăng +45% DEF, +25% né trong 1 lượt và hồi khí lực' },
      { keys: 'C', label: 'Bắt quái', desc: 'Ném Ngự Thú Hoàn thu phục mục tiêu làm linh thú' },
      { keys: 'Esc', label: 'Quay lại chiến đấu', desc: 'Đóng trang phụ hoặc bảng tra cứu để về màn hình chính' },
    ],
  },
  {
    id: 'survival',
    title: 'Hồi phục nhanh & Hiển thị',
    color: '#3ea875',
    items: [
      { keys: '1', label: 'Uống Hồi Huyết Đan', desc: 'Hồi HP nhanh ngay cả trong hay ngoài trận' },
      { keys: '2', label: 'Uống Tụ Linh Đan', desc: 'Hồi MP nhanh để tiếp tục tung kỹ năng' },
      { keys: 'Shift', label: 'Chi tiết đầy đủ', desc: 'Giữ hoặc nhấn nhanh để bật/tắt mô tả chi tiết' },
      { keys: 'F1', label: 'Bảng phím tắt', desc: 'Mở hoặc đóng bảng tra cứu này' },
    ],
  },
  {
    id: 'panels',
    title: 'Menu bên trái',
    color: '#5b9bd5',
    items: [
      { keys: 'I', label: 'Nhân vật & Build', desc: 'Cộng điểm, trang bị, kỹ năng, cây kỹ năng & danh hiệu' },
      { keys: 'H', label: 'Hệ thống', desc: 'Quản lý cheat, nâng phiên bản, đột biến & quay Gacha' },
      { keys: 'B', label: 'Chạy Map & Phó bản', desc: '7 Giới vực, 7 Dungeon (F–SSS) và Bí cảnh vô tận' },
      { keys: 'P / G / K / M', label: 'Thú / Ruộng / Chế / Chợ', desc: 'Chuyển nhanh sang từng tính năng đời sống & kinh tế' },
      { keys: 'V / N', label: 'PvP / Câu cá', desc: 'Đấu trường luận võ và câu cá tự do' },
      { keys: 'F9', label: 'Admin', desc: 'Chỉ dành cho tài khoản Admin' },
    ],
  },
];
