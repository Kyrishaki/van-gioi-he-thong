import { RANK_ORDER } from './ranks';
import type { ItemInstance, PetInstance } from './types';

export interface PetFoodOption {
  templateId: string;
  name: string;
  price: number;
  hungerGain: number;
  expGain: number;
  loyaltyGain: number;
  healPct: number;
  desc: string;
}

export const PET_SHOP_FOODS: PetFoodOption[] = [
  {
    templateId: 'pet_kibble',
    name: 'Lương Khô Linh Thú',
    price: 18,
    hungerGain: 35,
    expGain: 25,
    loyaltyGain: 5,
    healPct: 0.2,
    desc: 'Thức ăn khô cân bằng dinh dưỡng cho mọi Linh Thú.',
  },
  {
    templateId: 'pet_elixir_treat',
    name: 'Linh Đan Dưỡng Thú',
    price: 75,
    hungerGain: 80,
    expGain: 110,
    loyaltyGain: 15,
    healPct: 1.0,
    desc: 'Đan dược thượng hạng hồi đầy sinh lực và tăng mạnh EXP.',
  },
];

export interface PetFoodStats {
  hungerGain: number;
  expGain: number;
  loyaltyGain: number;
  healPct: number;
  label: string;
}

export function getItemPetFoodStats(item: ItemInstance): PetFoodStats | null {
  if (item.templateId === 'pet_kibble') {
    return { hungerGain: 35, expGain: 25, loyaltyGain: 5, healPct: 0.2, label: 'Lương khô thú' };
  }
  if (item.templateId === 'pet_elixir_treat') {
    return { hungerGain: 80, expGain: 110, loyaltyGain: 15, healPct: 1.0, label: 'Linh đan thú' };
  }
  if (item.templateId === 'mat_yeu_thu_nhuc') {
    return { hungerGain: 45, expGain: 45, loyaltyGain: 8, healPct: 0.35, label: 'Thịt yêu thú' };
  }
  if (item.category === 'fish') {
    const rankIdx = item.rank ? Math.max(0, RANK_ORDER.indexOf(item.rank)) : 0;
    return {
      hungerGain: Math.min(95, 40 + rankIdx * 9),
      expGain: 35 + rankIdx * 20,
      loyaltyGain: 7 + rankIdx * 2,
      healPct: 0.4,
      label: 'Cá tươi',
    };
  }
  if (item.category === 'crop') {
    return { hungerGain: 26, expGain: 30, loyaltyGain: 6, healPct: 0.25, label: 'Linh thảo' };
  }
  return null;
}

export interface PetHungerStatus {
  hunger: number;
  tier: 'full' | 'normal' | 'hungry' | 'starving';
  label: string;
  atkMult: number;
  color: string;
}

export function getPetHungerStatus(pet: PetInstance): PetHungerStatus {
  const hunger =
    typeof pet.hunger === 'number' && Number.isFinite(pet.hunger)
      ? Math.max(0, Math.min(100, Math.round(pet.hunger)))
      : 85;
  if (hunger >= 70) {
    return { hunger, tier: 'full', label: 'No đủ (+10% ATK)', atkMult: 1.1, color: '#3ea875' };
  }
  if (hunger >= 30) {
    return { hunger, tier: 'normal', label: 'Bình thường', atkMult: 1.0, color: '#b5b0a6' };
  }
  if (hunger >= 1) {
    return { hunger, tier: 'hungry', label: 'Đang đói (-25% ATK)', atkMult: 0.75, color: '#d4a853' };
  }
  return { hunger: 0, tier: 'starving', label: 'Đói lả (Ngừng đánh)', atkMult: 0, color: '#dc4c4c' };
}

export function applyFeedPet(
  pet: PetInstance,
  stats: Pick<PetFoodStats, 'hungerGain' | 'expGain' | 'loyaltyGain' | 'healPct'>
): { pet: PetInstance; leveled: boolean } {
  const curHunger =
    typeof pet.hunger === 'number' && Number.isFinite(pet.hunger)
      ? Math.max(0, Math.min(100, pet.hunger))
      : 85;
  const nextHunger = Math.min(100, Math.round(curHunger + stats.hungerGain));
  const nextExp = pet.exp + stats.expGain;
  const reqExp = Math.max(40, pet.level * 60);
  const leveled = nextExp >= reqExp;
  const nextLevel = leveled ? pet.level + 1 : pet.level;
  // Tới cấp 20 tăng theo cấp số nhân, sau đó tăng đều để linh thú cấp cao không vọt khỏi cân bằng.
  const growth = pet.level < 20 ? 0.12 : 1.5 / pet.level;
  const nextMaxHp = leveled ? Math.round(pet.maxHp * (1 + growth)) : pet.maxHp;
  const healedHp = Math.min(nextMaxHp, Math.round(pet.hp + nextMaxHp * stats.healPct));

  return {
    leveled,
    pet: {
      ...pet,
      level: nextLevel,
      exp: leveled ? nextExp - reqExp : nextExp,
      maxHp: nextMaxHp,
      hp: leveled ? nextMaxHp : healedHp,
      atk: leveled ? Math.round(pet.atk * (1 + growth)) : pet.atk,
      def: leveled ? Math.round(pet.def * (1 + growth * 0.85)) : pet.def,
      loyalty: Math.min(100, pet.loyalty + stats.loyaltyGain),
      hunger: nextHunger,
      lastFedAt: Date.now(),
    },
  };
}

export function drainPetHunger(pet: PetInstance, turns = 1): PetInstance {
  const curHunger =
    typeof pet.hunger === 'number' && Number.isFinite(pet.hunger)
      ? Math.max(0, Math.min(100, pet.hunger))
      : 85;
  const perTurn = pet.personality === 'Tham Ăn' ? 5 : 4;
  const nextHunger = Math.max(0, Math.round(curHunger - perTurn * Math.max(1, turns)));
  const nextLoyalty = nextHunger === 0 ? Math.max(0, pet.loyalty - 1) : pet.loyalty;
  return {
    ...pet,
    hunger: nextHunger,
    loyalty: nextLoyalty,
  };
}
