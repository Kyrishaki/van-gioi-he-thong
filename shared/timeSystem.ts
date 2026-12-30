import type { CharacterState, SeasonId, SurvivalState } from './types';

export const STARDEW_DAY_START_MIN = 360; // 06:00 AM
export const STARDEW_SUNSET_START_MIN = 1080; // 18:00 / 6:00 PM
export const STARDEW_NIGHT_START_MIN = 1200; // 20:00 / 8:00 PM
export const STARDEW_LATE_WARN_MIN = 1440; // 00:00 / 12:00 AM
export const STARDEW_URGENT_WARN_MIN = 1500; // 01:00 / 1:00 AM
export const STARDEW_PASSOUT_MIN = 1560; // 02:00 / 2:00 AM
export const STARDEW_REAL_SEC_PER_10_MIN = 7; // 7 real sec = +10 in-game minutes (14 min/day)
export const DAYS_PER_SEASON = 28;

export const SEASON_ORDER: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
export const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export interface SeasonMetaInfo {
  id: SeasonId;
  name: string;
  icon: string;
  accent: string;
  tintHex: string;
  farmGrowthMult: number;
  thirstMult: number;
  tempBias: number;
  description: string;
}

export const SEASON_META: Record<SeasonId, SeasonMetaInfo> = {
  spring: {
    id: 'spring',
    name: 'Xuân',
    icon: '🌸',
    accent: '#4cc38a',
    tintHex: '#d8f5d2',
    farmGrowthMult: 1.15,
    thirstMult: 1.0,
    tempBias: 0,
    description: 'Mùa Xuân sinh sôi: linh dược mọc nhanh hơn +15%, thời tiết ôn hòa.',
  },
  summer: {
    id: 'summer',
    name: 'Hạ',
    icon: '☀️',
    accent: '#f59e0b',
    tintHex: '#fff0c4',
    farmGrowthMult: 1.05,
    thirstMult: 1.15,
    tempBias: 1.5,
    description: 'Mùa Hạ nắng gắt: nông trại +5% tốc độ, tiêu hao Khát +15%.',
  },
  autumn: {
    id: 'autumn',
    name: 'Thu',
    icon: '🍂',
    accent: '#d97706',
    tintHex: '#f6cca4',
    farmGrowthMult: 1.0,
    thirstMult: 0.95,
    tempBias: -0.5,
    description: 'Mùa Thu vàng rực: gió mát giúp giảm 5% hao Khát khi thám hiểm.',
  },
  winter: {
    id: 'winter',
    name: 'Đông',
    icon: '❄️',
    accent: '#7dd3fc',
    tintHex: '#cfe8ff',
    farmGrowthMult: 0.8,
    thirstMult: 0.9,
    tempBias: -2.0,
    description: 'Mùa Đông tuyết phủ: cây mọc chậm hơn (-20%) nhưng bớt khát (-10%).',
  },
};

export function normalizeWorldMinutes(rawMin?: number): number {
  if (typeof rawMin !== 'number' || !Number.isFinite(rawMin)) {
    return STARDEW_DAY_START_MIN;
  }
  if (rawMin >= 0 && rawMin < 120) {
    return Math.min(STARDEW_PASSOUT_MIN, 1440 + rawMin);
  }
  if (rawMin < STARDEW_DAY_START_MIN) {
    return STARDEW_DAY_START_MIN;
  }
  return Math.min(STARDEW_PASSOUT_MIN, rawMin);
}

export function ensureCalendarSurvival(raw?: Partial<SurvivalState>): Required<SurvivalState> {
  const season: SeasonId =
    raw?.season && SEASON_ORDER.includes(raw.season) ? raw.season : 'spring';
  const rawDay = typeof raw?.dayOfSeason === 'number' && Number.isFinite(raw.dayOfSeason)
    ? Math.floor(raw.dayOfSeason)
    : 1;
  const dayOfSeason = Math.max(1, Math.min(DAYS_PER_SEASON, rawDay));
  const rawYear = typeof raw?.year === 'number' && Number.isFinite(raw.year)
    ? Math.floor(raw.year)
    : 1;
  const year = Math.max(1, rawYear);
  const seasonIdx = SEASON_ORDER.indexOf(season);
  const computedTotal = (year - 1) * DAYS_PER_SEASON * 4 + seasonIdx * DAYS_PER_SEASON + dayOfSeason;
  const totalDaysElapsed =
    typeof raw?.totalDaysElapsed === 'number' && Number.isFinite(raw.totalDaysElapsed) && raw.totalDaysElapsed >= 1
      ? Math.floor(raw.totalDaysElapsed)
      : computedTotal;

  return {
    hunger: typeof raw?.hunger === 'number' && Number.isFinite(raw.hunger) ? raw.hunger : 100,
    thirst: typeof raw?.thirst === 'number' && Number.isFinite(raw.thirst) ? raw.thirst : 100,
    bodyTemp: typeof raw?.bodyTemp === 'number' && Number.isFinite(raw.bodyTemp) ? raw.bodyTemp : 37,
    ailments: Array.isArray(raw?.ailments) ? raw.ailments : [],
    worldTimeMinutes: normalizeWorldMinutes(raw?.worldTimeMinutes),
    dayOfSeason,
    season,
    year,
    totalDaysElapsed,
    fatigue: typeof raw?.fatigue === 'number' && Number.isFinite(raw.fatigue) ? Math.max(0, Math.min(100, raw.fatigue)) : 0,
    pain: typeof raw?.pain === 'number' && Number.isFinite(raw.pain) ? Math.max(0, Math.min(100, raw.pain)) : 0,
    bleedSeverity:
      typeof raw?.bleedSeverity === 'number' && Number.isFinite(raw.bleedSeverity)
        ? Math.max(0, Math.min(100, raw.bleedSeverity))
        : 0,
    bandagedUntil:
      typeof raw?.bandagedUntil === 'number' && Number.isFinite(raw.bandagedUntil) ? Math.max(0, raw.bandagedUntil) : 0,
    infectionLevel:
      typeof raw?.infectionLevel === 'number' && Number.isFinite(raw.infectionLevel)
        ? Math.max(0, Math.min(100, raw.infectionLevel))
        : 0,
    painLevel:
      typeof raw?.painLevel === 'number' && Number.isFinite(raw.painLevel)
        ? Math.max(0, Math.min(100, raw.painLevel))
        : 0,
    fracture: Boolean(raw?.fracture),
    campfireActiveUntil:
      typeof raw?.campfireActiveUntil === 'number' && Number.isFinite(raw.campfireActiveUntil)
        ? Math.max(0, raw.campfireActiveUntil)
        : 0,
    campfireX: typeof raw?.campfireX === 'number' && Number.isFinite(raw.campfireX) ? raw.campfireX : 0,
    campfireY: typeof raw?.campfireY === 'number' && Number.isFinite(raw.campfireY) ? raw.campfireY : 0,
  };
}

export function isNightTime(worldMin?: number): boolean {
  return normalizeWorldMinutes(worldMin) >= STARDEW_NIGHT_START_MIN;
}

export function isDuskTime(worldMin?: number): boolean {
  const m = normalizeWorldMinutes(worldMin);
  return m >= STARDEW_SUNSET_START_MIN && m < STARDEW_NIGHT_START_MIN;
}

export type DayPhaseId = 'dawn' | 'morning' | 'afternoon' | 'sunset' | 'night' | 'late_night';

export interface DayPhaseInfo {
  id: DayPhaseId;
  label: string;
  color: string;
  isNight: boolean;
  isLate: boolean;
  isUrgent: boolean;
}

export function getDayPhase(worldMin?: number): DayPhaseInfo {
  const m = normalizeWorldMinutes(worldMin);
  if (m >= STARDEW_URGENT_WARN_MIN) {
    return { id: 'late_night', label: 'Quá Khuya!', color: '#e5484d', isNight: true, isLate: true, isUrgent: true };
  }
  if (m >= STARDEW_LATE_WARN_MIN) {
    return { id: 'late_night', label: 'Nửa Đêm', color: '#f59e0b', isNight: true, isLate: true, isUrgent: false };
  }
  if (m >= STARDEW_NIGHT_START_MIN) {
    return { id: 'night', label: 'Ban Đêm', color: '#a5b4fc', isNight: true, isLate: false, isUrgent: false };
  }
  if (m >= STARDEW_SUNSET_START_MIN) {
    return { id: 'sunset', label: 'Hoàng Hôn', color: '#fb923c', isNight: false, isLate: false, isUrgent: false };
  }
  if (m >= 720) {
    return { id: 'afternoon', label: 'Buổi Chiều', color: '#fbbf24', isNight: false, isLate: false, isUrgent: false };
  }
  if (m >= 480) {
    return { id: 'morning', label: 'Ban Ngày', color: '#fde68a', isNight: false, isLate: false, isUrgent: false };
  }
  return { id: 'dawn', label: 'Bình Minh', color: '#fdba74', isNight: false, isLate: false, isUrgent: false };
}

export interface FormattedStardewClock {
  display24: string;
  displayShort: string;
  periodLabel: string;
  hour24: number;
  minute10: number;
}

export function formatStardewClock(worldMin?: number): FormattedStardewClock {
  const m = normalizeWorldMinutes(worldMin);
  const snapped = Math.floor(m / 10) * 10;
  const totalHour = Math.floor(snapped / 60);
  const hour24 = totalHour % 24;
  const minute10 = snapped % 60;
  const hh = String(hour24).padStart(2, '0');
  const mm = String(minute10).padStart(2, '0');

  let periodLabel = 'SA';
  if (snapped >= 1440) {
    periodLabel = 'ĐÊM';
  } else if (hour24 >= 18) {
    periodLabel = 'TỐI';
  } else if (hour24 >= 12) {
    periodLabel = 'CH';
  }

  return {
    display24: `${hh}:${mm} ${periodLabel}`,
    displayShort: `${hh}:${mm}`,
    periodLabel,
    hour24,
    minute10,
  };
}

export function getWeekdayLabel(dayOfSeason: number): string {
  const d = Math.max(1, Math.floor(dayOfSeason));
  return WEEKDAY_LABELS[(d - 1) % WEEKDAY_LABELS.length];
}

export function formatCalendarDate(dayOfSeason: number, season: SeasonId, year: number): string {
  const wd = getWeekdayLabel(dayOfSeason);
  const meta = SEASON_META[season] ?? SEASON_META.spring;
  return `${wd} · Ngày ${dayOfSeason} ${meta.name} · Năm ${year}`;
}

export function getDayProgress01(worldMin?: number): number {
  const m = normalizeWorldMinutes(worldMin);
  return Math.max(0, Math.min(1, (m - STARDEW_DAY_START_MIN) / (STARDEW_PASSOUT_MIN - STARDEW_DAY_START_MIN)));
}

export function advanceCalendarDay(cur: {
  dayOfSeason?: number;
  season?: SeasonId;
  year?: number;
  totalDaysElapsed?: number;
}): {
  dayOfSeason: number;
  season: SeasonId;
  year: number;
  totalDaysElapsed: number;
  seasonChanged: boolean;
  yearChanged: boolean;
} {
  const norm = ensureCalendarSurvival(cur);
  let dayOfSeason = norm.dayOfSeason + 1;
  let season = norm.season;
  let year = norm.year;
  let seasonChanged = false;
  let yearChanged = false;

  if (dayOfSeason > DAYS_PER_SEASON) {
    dayOfSeason = 1;
    seasonChanged = true;
    const nextIdx = (SEASON_ORDER.indexOf(season) + 1) % SEASON_ORDER.length;
    season = SEASON_ORDER[nextIdx];
    if (nextIdx === 0) {
      year += 1;
      yearChanged = true;
    }
  }

  return {
    dayOfSeason,
    season,
    year,
    totalDaysElapsed: norm.totalDaysElapsed + 1,
    seasonChanged,
    yearChanged,
  };
}

export function rollWeatherForSeason(season: SeasonId): CharacterState['farm']['weather'] {
  const r = Math.random();
  switch (season) {
    case 'spring':
      if (r < 0.36) return 'Linh Vũ';
      if (r < 0.78) return 'Nắng Đẹp';
      if (r < 0.92) return 'Sương Mù';
      return 'Linh Khí Bạo Phát';
    case 'summer':
      if (r < 0.18) return 'Linh Vũ';
      if (r < 0.72) return 'Nắng Đẹp';
      if (r < 0.85) return 'Sương Mù';
      return 'Linh Khí Bạo Phát';
    case 'autumn':
      if (r < 0.25) return 'Linh Vũ';
      if (r < 0.65) return 'Nắng Đẹp';
      if (r < 0.9) return 'Sương Mù';
      return 'Linh Khí Bạo Phát';
    case 'winter':
    default:
      if (r < 0.12) return 'Linh Vũ';
      if (r < 0.45) return 'Nắng Đẹp';
      if (r < 0.85) return 'Sương Mù';
      return 'Linh Khí Bạo Phát';
  }
}
