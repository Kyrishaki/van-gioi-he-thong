import type { CharacterState, DerivedStats, ManualActionKind } from './types';
import { ensureCalendarSurvival } from './timeSystem';

export interface ManualActionMeta {
  label: string;
  completedLabel: string;
  durationSec: number;
  cancelOnMove: boolean;
  staminaDelta?: number;
}

export const MANUAL_ACTION_META: Record<ManualActionKind, ManualActionMeta> = {
  eat: { label: 'Đang ăn lương thực', completedLabel: 'Đã ăn lương thực', durationSec: 2.4, cancelOnMove: true },
  drink: { label: 'Đang uống nước sạch', completedLabel: 'Đã uống nước sạch', durationSec: 1.8, cancelOnMove: true },
  drink_raw: { label: 'Đang uống nước lã', completedLabel: 'Đã uống nước lã', durationSec: 1.8, cancelOnMove: true },
  bandage: { label: 'Đang băng bó cầm máu', completedLabel: 'Đã băng bó cầm máu', durationSec: 2.8, cancelOnMove: true },
  disinfect: { label: 'Đang sát trùng vết thương', completedLabel: 'Đã sát trùng vết thương', durationSec: 2.4, cancelOnMove: true },
  splint: { label: 'Đang nẹp cố định xương', completedLabel: 'Đã nẹp cố định xương', durationSec: 3.6, cancelOnMove: true },
  heal_potion: { label: 'Đang uống đan hồi huyết', completedLabel: 'Đã uống đan hồi huyết', durationSec: 2.0, cancelOnMove: true },
  mana_potion: { label: 'Đang vận công tụ linh', completedLabel: 'Đã vận công tụ linh', durationSec: 2.0, cancelOnMove: true },
  detox: { label: 'Đang uống thuốc giải độc', completedLabel: 'Đã uống thuốc giải độc', durationSec: 2.2, cancelOnMove: true },
  light_campfire: { label: 'Đang đánh lửa nhóm trại', completedLabel: 'Đã nhóm lửa trại', durationSec: 3.4, cancelOnMove: true, staminaDelta: -6 },
  boil_water: { label: 'Đang đun sôi khử trùng nước', completedLabel: 'Đã đun sôi nước sạch', durationSec: 2.6, cancelOnMove: true },
  cook_meat: { label: 'Đang nướng chín thịt thú', completedLabel: 'Đã nướng chín thịt thú', durationSec: 3.0, cancelOnMove: true },
  collect_water: { label: 'Đang múc nước suối', completedLabel: 'Đã múc nước suối', durationSec: 2.0, cancelOnMove: true, staminaDelta: -4 },
  forage_wood: { label: 'Đang nhặt củi khô', completedLabel: 'Đã nhặt củi khô', durationSec: 2.6, cancelOnMove: true, staminaDelta: -8 },
  loot_drop: { label: 'Đang cúi nhặt vật phẩm', completedLabel: 'Đã nhặt vật phẩm', durationSec: 0.55, cancelOnMove: true },
  rest_sit: { label: 'Đang ngồi nghỉ lấy sức', completedLabel: 'Đã ngồi nghỉ hồi sức', durationSec: 3.2, cancelOnMove: true },
};

export interface CarryWeightInfo {
  weight: number;
  maxWeight: number;
  overloaded: boolean;
  ratio: number;
}

export function computeCarryWeight(char: CharacterState): CarryWeightInfo {
  const vit = char.baseStats?.vit ?? 10;
  const atk = char.baseStats?.atk ?? 10;
  const maxWeight = Math.max(20, 24 + Math.floor((vit + atk) * 0.25));
  let total = 0;

  for (const item of char.inventory ?? []) {
    const unit =
      typeof item.weightKg === 'number' && Number.isFinite(item.weightKg)
        ? item.weightKg
        : item.category === 'equipment'
          ? 2.2
          : item.category === 'tool'
            ? 1.5
            : item.category === 'material'
              ? 0.45
              : 0.35;
    total += unit * Math.max(1, item.quantity ?? 1);
  }

  for (const slotKey of ['weapon', 'offhand', 'armor', 'helm', 'boots', 'accessory'] as const) {
    const eq = char.equipment?.[slotKey];
    if (eq) {
      total += typeof eq.weightKg === 'number' && Number.isFinite(eq.weightKg) ? eq.weightKg : 1.8;
    }
  }

  const rounded = Math.round(total * 10) / 10;
  const ratio = rounded / maxWeight;
  return {
    weight: rounded,
    maxWeight,
    overloaded: rounded > maxWeight,
    ratio,
  };
}

export type MoodleSeverity = 'info' | 'warn' | 'danger' | 'critical';

export interface SurvivalMoodle {
  id: string;
  label: string;
  severity: MoodleSeverity;
  penaltyText: string;
  cureHint: string;
}

export function computeSurvivalMoodles(
  char: CharacterState,
  derived: DerivedStats,
  now = Date.now()
): SurvivalMoodle[] {
  const surv = ensureCalendarSurvival(char.survival);
  const moodles: SurvivalMoodle[] = [];

  if (surv.bleedSeverity > 0) {
    const isBandaged = surv.bandagedUntil > now;
    if (isBandaged) {
      moodles.push({
        id: 'bandaged',
        label: 'Đang băng bó',
        severity: 'info',
        penaltyText: 'Đã cầm máu tạm thời',
        cureHint: 'Giữ sạch vết thương, tránh vận động mạnh hoặc va chạm.',
      });
    } else {
      moodles.push({
        id: 'bleed',
        label: `Chảy máu (${Math.round(surv.bleedSeverity)}%)`,
        severity: surv.bleedSeverity >= 35 ? 'critical' : 'danger',
        penaltyText: 'Mất HP liên tục mỗi giây',
        cureHint: 'Bấm "Băng bó" dùng Vải Băng Sạch ngay lập tức.',
      });
    }
  }

  if (surv.infectionLevel >= 15) {
    moodles.push({
      id: 'infection',
      label: `Nhiễm trùng (${Math.round(surv.infectionLevel)}%)`,
      severity: surv.infectionLevel >= 55 ? 'critical' : 'danger',
      penaltyText: 'Tăng đau đớn và tụt sinh lực',
      cureHint: 'Bấm "Sát trùng" bằng Rượu Thuốc Sát Trùng.',
    });
  }

  if (surv.pain >= 30) {
    moodles.push({
      id: 'pain',
      label: `Đau đớn (${Math.round(surv.pain)}%)`,
      severity: surv.pain >= 60 ? 'danger' : 'warn',
      penaltyText: surv.pain >= 60 ? 'Giảm 22% tốc độ di chuyển & đánh chậm' : 'Khó tập trung vận công',
      cureHint: 'Băng bó vết thương và nghỉ ngơi trong nhà/quán trọ.',
    });
  }

  if (surv.hunger <= 45) {
    moodles.push({
      id: 'hunger',
      label: surv.hunger <= 15 ? 'Đói lả' : 'Đang đói',
      severity: surv.hunger <= 15 ? 'critical' : 'warn',
      penaltyText: surv.hunger <= 15 ? 'Tụt HP & giảm mạnh sát thương' : 'Hồi phục tự nhiên chậm lại',
      cureHint: 'Bấm [3] hoặc nướng thịt chin cạnh lửa trại rồi ăn thủ công.',
    });
  }

  if (surv.thirst <= 45) {
    moodles.push({
      id: 'thirst',
      label: surv.thirst <= 15 ? 'Khát khô' : 'Khát nước',
      severity: surv.thirst <= 15 ? 'critical' : 'warn',
      penaltyText: surv.thirst <= 15 ? 'Mất HP, tụt Thể lực & Mana chậm' : 'Giảm tốc hồi Thể lực',
      cureHint: 'Đun sôi Nước Suối cạnh lửa trại/bếp quán rồi uống.',
    });
  }

  const maxStam = Math.max(1, derived.maxStamina ?? 100);
  const stamPct = (char.stamina / maxStam) * 100;
  if (stamPct <= 25) {
    moodles.push({
      id: 'stamina',
      label: stamPct <= 10 ? 'Kiệt sức' : 'Mệt mỏi',
      severity: stamPct <= 10 ? 'critical' : 'warn',
      penaltyText: 'Không thể Lướt / đánh chậm & tụt tốc chạy -28%',
      cureHint: 'Bấm "Ngồi nghỉ" hoặc ngừng chạy vài giây.',
    });
  }

  if (surv.fatigue >= 55) {
    moodles.push({
      id: 'fatigue',
      label: surv.fatigue >= 75 ? 'Buồn ngủ nặng' : 'Buồn ngủ',
      severity: surv.fatigue >= 75 ? 'danger' : 'warn',
      penaltyText: surv.fatigue >= 75 ? 'Giảm 20% tốc độ di chuyển' : 'Tăng tiêu hao Thể lực',
      cureHint: 'Bật "Nằm ngủ" hoặc vào nhà nghỉ/Qua đêm.',
    });
  }

  if (surv.bodyTemp < 35.6 || surv.bodyTemp > 38.4) {
    const isCold = surv.bodyTemp < 35.6;
    moodles.push({
      id: 'temp',
      label: isCold ? 'Nhiễm lạnh' : 'Sốc nhiệt',
      severity: 'warn',
      penaltyText: isCold ? 'Thân nhiệt thấp, dễ cảm lạnh' : 'Tăng hao nước nhanh hơn',
      cureHint: isCold ? 'Nhóm Lửa Trại sưởi ấm hoặc uống trà nóng trong nhà.' : 'Tìm nơi râm mát & uống nước.',
    });
  }

  const carry = computeCarryWeight(char);
  if (carry.overloaded) {
    moodles.push({
      id: 'overloaded',
      label: `Quá tải (${carry.weight}/${carry.maxWeight}kg)`,
      severity: carry.ratio >= 1.3 ? 'danger' : 'warn',
      penaltyText: 'Giảm 25% tốc độ & tốn thêm Thể lực khi đánh',
      cureHint: 'Bán bớt nguyên liệu tại Thương Hội [M] hoặc dùng đồ thừa.',
    });
  }

  return moodles;
}
