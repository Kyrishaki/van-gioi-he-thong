export type AudioBusName = 'master' | 'bgm' | 'ambience' | 'combat' | 'ui';

export type SfxBusName = 'combat' | 'ui';

export type BusVolumes = Record<AudioBusName, number>;

export type BgmState =
  | 'HUB_DAY'
  | 'HUB_NIGHT'
  | 'EXPLORE_CALM'
  | 'COMBAT'
  | 'COMBAT_SKIRMISH'
  | 'BOSS'
  | 'BOSS_DUEL'
  | 'WORLD_BOSS'
  | 'SLEEP'
  | 'SLEEP_AMBIENT';

export type CanonicalBgmState =
  | 'HUB_DAY'
  | 'HUB_NIGHT'
  | 'EXPLORE_CALM'
  | 'COMBAT'
  | 'BOSS'
  | 'SLEEP';

export type AmbiencePreset =
  | 'NONE'
  | 'HUB_DAY'
  | 'HUB_NIGHT'
  | 'FOREST_DAY'
  | 'FOREST_NIGHT'
  | 'STREAM'
  | 'RAIN'
  | 'VOLCANO'
  | 'WINTER';

export interface AmbienceOptions {
  preset?: AmbiencePreset;
  stream?: number;
  rain?: number;
  nightWind?: number;
  volcano?: number;
  winter?: number;
}

export type FootstepSurface = 'stone' | 'grass' | 'mud' | 'water' | 'snow';

export const DEFAULT_BUS_VOLUMES: BusVolumes = {
  master: 1.0,
  bgm: 0.45,
  ambience: 0.35,
  combat: 0.75,
  ui: 0.7,
};

export const VOLUME_STORAGE_KEY = 'vght_audio_bus_volumes_v1';
export const MUTE_STORAGE_KEY = 'vght_audio_muted_v1';

export const MAX_POLYPHONY = 16;
export const SFX_COOLDOWN_MS = 55;
export const PITCH_JITTER_RATIO = 0.06;

export const DUCK_GAIN_TARGET = 0.5; // -6 dB
export const DUCK_ATTACK_SEC = 0.15;
export const DUCK_RELEASE_SEC = 0.9;
export const BGM_CROSSFADE_SEC = 1.5;

export function normalizeBgmState(state: BgmState): CanonicalBgmState {
  switch (state) {
    case 'COMBAT':
    case 'COMBAT_SKIRMISH':
      return 'COMBAT';
    case 'BOSS':
    case 'BOSS_DUEL':
    case 'WORLD_BOSS':
      return 'BOSS';
    case 'SLEEP':
    case 'SLEEP_AMBIENT':
      return 'SLEEP';
    case 'HUB_DAY':
    case 'HUB_NIGHT':
    case 'EXPLORE_CALM':
      return state;
  }
}

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}
