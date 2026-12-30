import { SEED_MAP } from './items';
import type { ZoneId } from './types';

export type SoilKind = 'alluvial' | 'forest_loam' | 'volcanic_ash' | 'frost_crystal' | 'spirit_vein';

export const SOIL_META: Record<SoilKind, { label: string; color: string; short: string; desc: string }> = {
  alluvial: {
    label: 'Đất Phù Sa',
    color: '#a3e635',
    short: 'Phù sa',
    desc: 'Màu mỡ, hợp linh thảo cơ bản & linh mộc',
  },
  forest_loam: {
    label: 'Đất Rừng Ẩm',
    color: '#3ea875',
    short: 'Rừng ẩm',
    desc: 'Giàu mùn, hợp sâm, hoa linh & cổ thụ',
  },
  volcanic_ash: {
    label: 'Đất Hỏa Thổ',
    color: '#f97316',
    short: 'Hỏa thổ',
    desc: 'Ấm nóng tro núi lửa, chuyên cây hỏa hệ',
  },
  frost_crystal: {
    label: 'Đất Hàn Băng',
    color: '#38bdf8',
    short: 'Hàn băng',
    desc: 'Mát lạnh tinh băng, chuyên Băng Tuyết Liên',
  },
  spirit_vein: {
    label: 'Đất Linh Mạch',
    color: '#d4a853',
    short: 'Linh mạch',
    desc: 'Linh khí dày đặc, hợp mọi thần thảo & cổ thụ hiếm',
  },
};

export function getPlotSoilKind(plotIndex: number): SoilKind {
  if (plotIndex < 4) return 'alluvial';
  if (plotIndex < 8) return 'forest_loam';
  if (plotIndex < 10) return 'volcanic_ash';
  if (plotIndex < 12) return 'frost_crystal';
  return 'spirit_vein';
}

export interface SeedSoilRule {
  preferredSoils: SoilKind[];
  tolerableSoils: SoilKind[];
  preferredZones: ZoneId[];
  climateHint: string;
}

export const SEED_SOIL_RULES: Record<string, SeedSoilRule> = {
  seed_linh_thao: {
    preferredSoils: ['alluvial', 'forest_loam'],
    tolerableSoils: ['spirit_vein'],
    preferredZones: ['hub', 'open_world', 'forest'],
    climateHint: 'Thành / Đại Lục / Thanh Mộc',
  },
  seed_huyet_sam: {
    preferredSoils: ['forest_loam', 'spirit_vein'],
    tolerableSoils: ['alluvial'],
    preferredZones: ['forest', 'poison_swamp'],
    climateHint: 'Thanh Mộc / Vạn Độc',
  },
  seed_tu_linh_hoa: {
    preferredSoils: ['spirit_vein', 'forest_loam'],
    tolerableSoils: ['alluvial', 'frost_crystal'],
    preferredZones: ['forest', 'heaven_realm', 'sky_islands'],
    climateHint: 'Thanh Mộc / Thiên Giới',
  },
  seed_long_viem_qua: {
    preferredSoils: ['volcanic_ash'],
    tolerableSoils: ['spirit_vein'],
    preferredZones: ['volcano', 'desert_waste', 'demon_realm'],
    climateHint: 'Hỏa Diệm / Hoang Mạc / Ma Giới',
  },
  seed_bang_tuyet_lien: {
    preferredSoils: ['frost_crystal'],
    tolerableSoils: ['spirit_vein'],
    preferredZones: ['glacier', 'deep_ocean'],
    climateHint: 'Băng Tinh / Long Cung',
  },
  seed_hon_don_lien: {
    preferredSoils: ['spirit_vein'],
    tolerableSoils: [],
    preferredZones: ['chaos_abyss', 'heaven_realm', 'sky_islands'],
    climateHint: 'Hỗn Độn / Thiên Giới',
  },
  seed_linh_moc_thu: {
    preferredSoils: ['alluvial', 'forest_loam'],
    tolerableSoils: ['spirit_vein'],
    preferredZones: ['hub', 'open_world', 'forest'],
    climateHint: 'Thành / Đại Lục / Thanh Mộc',
  },
  seed_bo_de_thu: {
    preferredSoils: ['forest_loam', 'spirit_vein'],
    tolerableSoils: ['alluvial'],
    preferredZones: ['forest', 'heaven_realm'],
    climateHint: 'Thanh Mộc / Thiên Giới',
  },
  seed_hoang_kim_thu: {
    preferredSoils: ['spirit_vein', 'volcanic_ash'],
    tolerableSoils: ['forest_loam'],
    preferredZones: ['desert_waste', 'thunder_plains', 'sky_islands'],
    climateHint: 'Hoang Mạc / Lôi Đình',
  },
  seed_huyet_long_thu: {
    preferredSoils: ['volcanic_ash', 'spirit_vein'],
    tolerableSoils: [],
    preferredZones: ['volcano', 'demon_realm', 'sword_grave'],
    climateHint: 'Hỏa Diệm / Ma Giới',
  },
};

export interface PlantingSuitabilityResult {
  allowed: boolean;
  tier: 'ideal' | 'compatible' | 'blocked';
  speedMult: number;
  mutationBonus: number;
  climateMatched: boolean;
  soilKind: SoilKind;
  soilLabel: string;
  reason: string;
}

export function evaluatePlantingSuitability(params: {
  seedId: string;
  plotIndex: number;
  currentZone: ZoneId;
  hasSeedInBag: boolean;
  hasHoe: boolean;
}): PlantingSuitabilityResult {
  const soilKind = getPlotSoilKind(params.plotIndex);
  const soilMeta = SOIL_META[soilKind];
  const seed = SEED_MAP[params.seedId];
  const rule = SEED_SOIL_RULES[params.seedId];

  if (!seed || !rule) {
    return {
      allowed: false,
      tier: 'blocked',
      speedMult: 1,
      mutationBonus: 0,
      climateMatched: false,
      soilKind,
      soilLabel: soilMeta.label,
      reason: 'Hạt giống không hợp lệ',
    };
  }
  if (!params.hasSeedInBag) {
    return {
      allowed: false,
      tier: 'blocked',
      speedMult: 1,
      mutationBonus: 0,
      climateMatched: rule.preferredZones.includes(params.currentZone),
      soilKind,
      soilLabel: soilMeta.label,
      reason: `Thiếu ${seed.name} trong túi`,
    };
  }
  if (!params.hasHoe) {
    return {
      allowed: false,
      tier: 'blocked',
      speedMult: 1,
      mutationBonus: 0,
      climateMatched: rule.preferredZones.includes(params.currentZone),
      soilKind,
      soilLabel: soilMeta.label,
      reason: 'Cần Cuốc Linh Điền trong túi',
    };
  }

  const climateMatched = rule.preferredZones.includes(params.currentZone);
  if (rule.preferredSoils.includes(soilKind)) {
    return {
      allowed: true,
      tier: 'ideal',
      speedMult: climateMatched ? 1.25 : 1.0,
      mutationBonus: climateMatched ? 0.15 : 0.05,
      climateMatched,
      soilKind,
      soilLabel: soilMeta.label,
      reason: climateMatched ? 'Hợp đất + Khí hậu (+25% tốc)' : 'Hợp đất (+5% đột biến)',
    };
  }

  if (rule.tolerableSoils.includes(soilKind) || climateMatched) {
    return {
      allowed: true,
      tier: 'compatible',
      speedMult: 0.82,
      mutationBonus: 0,
      climateMatched,
      soilKind,
      soilLabel: soilMeta.label,
      reason: 'Trồng tạm (-18% tốc độ)',
    };
  }

  const preferredLabels = rule.preferredSoils.map((s) => SOIL_META[s].short).join('/');
  return {
    allowed: false,
    tier: 'blocked',
    speedMult: 0,
    mutationBonus: 0,
    climateMatched: false,
    soilKind,
    soilLabel: soilMeta.label,
    reason: `${seed.cropName} không hợp ${soilMeta.label} — cần ${preferredLabels} hoặc ${rule.climateHint}`,
  };
}
