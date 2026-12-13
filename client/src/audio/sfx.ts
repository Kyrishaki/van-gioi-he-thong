import { AmbiencePlayer } from './ambiencePlayer';
import { AudioEngineCore } from './audioEngine';
import { AdaptiveBgmPlayer } from './bgmPlayer';
import {
  AmbienceOptions,
  AmbiencePreset,
  AudioBusName,
  BgmState,
  BusVolumes,
  CanonicalBgmState,
  FootstepSurface,
} from './types';

export type {
  AmbienceOptions,
  AmbiencePreset,
  AudioBusName,
  BgmState,
  BusVolumes,
  CanonicalBgmState,
  FootstepSurface,
};

class SoundEngine {
  private readonly core = new AudioEngineCore();
  private readonly bgm = new AdaptiveBgmPlayer(this.core);
  private readonly ambience = new AmbiencePlayer(this.core);

  get muted(): boolean {
    return this.core.muted;
  }

  set muted(value: boolean) {
    this.core.muted = value;
  }

  unlock(): void {
    this.core.ensureCtx(true);
  }

  setBusVolume(bus: AudioBusName, volume: number): void {
    this.core.setBusVolume(bus, volume);
  }

  getBusVolume(bus: AudioBusName): number {
    return this.core.getBusVolume(bus);
  }

  getBusVolumes(): BusVolumes {
    return this.core.getBusVolumes();
  }

  resetBusVolumes(): void {
    this.core.resetBusVolumes();
  }

  getActiveVoiceCount(): number {
    return this.core.getActiveVoiceCount();
  }

  setBgmState(state: BgmState): void {
    this.bgm.setState(state);
  }

  stopBgm(fadeSeconds?: number): void {
    this.bgm.stop(fadeSeconds);
  }

  getBgmState(): CanonicalBgmState | null {
    return this.bgm.getState();
  }

  setAmbiencePreset(preset: AmbiencePreset): void {
    this.ambience.setPreset(preset);
  }

  setAmbience(options: AmbienceOptions): void {
    this.ambience.configure(options);
  }

  stopAmbience(fadeSeconds?: number): void {
    this.ambience.stop(fadeSeconds);
  }

  getAmbiencePreset(): AmbiencePreset {
    return this.ambience.getPreset();
  }

  // =========================================================================
  // Legacy SFX API (100% backward compatible, routed through 5-bus engine)
  // =========================================================================

  playCoinFlip(): void {
    if (!this.core.canPlaySfx('coin_flip')) return;
    this.core.playTone({
      bus: 'ui',
      freq: 1100,
      duration: 0.06,
      type: 'triangle',
      volume: 0.06,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 1550,
      duration: 0.08,
      type: 'sine',
      volume: 0.05,
      delay: 0.04,
      jitter: true,
    });
  }

  playSupremeCoin(): void {
    if (!this.core.canPlaySfx('supreme_coin')) return;
    this.core.triggerDuck();
    this.core.playTone({
      bus: 'ui',
      freq: 880,
      duration: 0.12,
      type: 'triangle',
      volume: 0.08,
      delay: 0,
      jitter: false,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 1320,
      duration: 0.15,
      type: 'sine',
      volume: 0.08,
      delay: 0.07,
      jitter: false,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 1760,
      duration: 0.25,
      type: 'sine',
      volume: 0.09,
      delay: 0.14,
      jitter: false,
    });
  }

  playCardReveal(): void {
    if (!this.core.canPlaySfx('card_reveal')) return;
    this.core.playTone({
      bus: 'ui',
      freq: 520,
      duration: 0.1,
      type: 'triangle',
      volume: 0.07,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 780,
      duration: 0.16,
      type: 'sine',
      volume: 0.08,
      delay: 0.08,
      jitter: true,
    });
  }

  playSystemDing(): void {
    if (!this.core.canPlaySfx('system_ding')) return;
    this.core.playTone({
      bus: 'ui',
      freq: 1046.5,
      duration: 0.1,
      type: 'sine',
      volume: 0.09,
      delay: 0,
      jitter: false,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 1567.98,
      duration: 0.26,
      type: 'sine',
      volume: 0.09,
      delay: 0.08,
      jitter: false,
    });
  }

  playSlash(): void {
    if (!this.core.canPlaySfx('slash')) return;
    this.core.playTone({
      bus: 'combat',
      freq: 240,
      endFreq: 130,
      duration: 0.09,
      type: 'sawtooth',
      volume: 0.05,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'combat',
      freq: 140,
      duration: 0.08,
      type: 'triangle',
      volume: 0.04,
      delay: 0.03,
      jitter: true,
    });
    this.core.playNoiseBurst({
      bus: 'combat',
      duration: 0.075,
      volume: 0.045,
      filterType: 'bandpass',
      filterFreq: 1650,
      filterEndFreq: 680,
      filterQ: 1.4,
      jitter: true,
    });
  }

  playCast(): void {
    if (!this.core.canPlaySfx('cast')) return;
    this.core.playTone({
      bus: 'combat',
      freq: 440,
      endFreq: 560,
      duration: 0.12,
      type: 'sine',
      volume: 0.06,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'combat',
      freq: 660,
      duration: 0.14,
      type: 'triangle',
      volume: 0.05,
      delay: 0.04,
      jitter: true,
    });
  }

  playHit(): void {
    if (!this.core.canPlaySfx('hit')) return;
    this.core.playTone({
      bus: 'combat',
      freq: 130,
      endFreq: 75,
      duration: 0.07,
      type: 'square',
      volume: 0.045,
      delay: 0,
      jitter: true,
    });
    this.core.playNoiseBurst({
      bus: 'combat',
      duration: 0.045,
      volume: 0.04,
      filterType: 'lowpass',
      filterFreq: 950,
      pink: true,
      jitter: true,
    });
  }

  playCrit(): void {
    if (!this.core.canPlaySfx('crit')) return;
    this.core.playTone({
      bus: 'combat',
      freq: 110,
      endFreq: 52,
      duration: 0.11,
      type: 'sine',
      volume: 0.09,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'combat',
      freq: 360,
      duration: 0.09,
      type: 'sawtooth',
      volume: 0.065,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'combat',
      freq: 720,
      duration: 0.14,
      type: 'triangle',
      volume: 0.07,
      delay: 0.03,
      jitter: true,
    });
  }

  playDash(): void {
    if (!this.core.canPlaySfx('dash')) return;
    this.core.playTone({
      bus: 'combat',
      freq: 320,
      endFreq: 520,
      duration: 0.1,
      type: 'sine',
      volume: 0.045,
      delay: 0,
      jitter: true,
    });
    this.core.playNoiseBurst({
      bus: 'combat',
      duration: 0.1,
      volume: 0.055,
      filterType: 'bandpass',
      filterFreq: 900,
      filterEndFreq: 2100,
      filterQ: 1.1,
      pink: true,
      jitter: true,
    });
  }

  playCaptureThrow(): void {
    if (!this.core.canPlaySfx('capture_throw')) return;
    this.core.playTone({
      bus: 'combat',
      freq: 480,
      duration: 0.12,
      type: 'sine',
      volume: 0.06,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'combat',
      freq: 680,
      duration: 0.14,
      type: 'sine',
      volume: 0.05,
      delay: 0.06,
      jitter: true,
    });
  }

  playCaptureSuccess(): void {
    if (!this.core.canPlaySfx('capture_success')) return;
    this.core.playTone({
      bus: 'ui',
      freq: 523,
      duration: 0.1,
      type: 'triangle',
      volume: 0.08,
      delay: 0,
      jitter: false,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 659,
      duration: 0.1,
      type: 'triangle',
      volume: 0.08,
      delay: 0.09,
      jitter: false,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 784,
      duration: 0.14,
      type: 'triangle',
      volume: 0.08,
      delay: 0.18,
      jitter: false,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 1046,
      duration: 0.26,
      type: 'sine',
      volume: 0.09,
      delay: 0.27,
      jitter: false,
    });
  }

  playHarvest(): void {
    if (!this.core.canPlaySfx('harvest')) return;
    this.core.playTone({
      bus: 'ui',
      freq: 660,
      duration: 0.08,
      type: 'sine',
      volume: 0.06,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 990,
      duration: 0.14,
      type: 'triangle',
      volume: 0.07,
      delay: 0.06,
      jitter: true,
    });
  }

  playForge(): void {
    if (!this.core.canPlaySfx('forge')) return;
    this.core.playTone({
      bus: 'ui',
      freq: 220,
      endFreq: 140,
      duration: 0.1,
      type: 'square',
      volume: 0.055,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 880,
      duration: 0.18,
      type: 'triangle',
      volume: 0.07,
      delay: 0.07,
      jitter: true,
    });
  }

  playTrade(): void {
    if (!this.core.canPlaySfx('trade')) return;
    this.core.playTone({
      bus: 'ui',
      freq: 988,
      duration: 0.08,
      type: 'sine',
      volume: 0.07,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 1318,
      duration: 0.16,
      type: 'sine',
      volume: 0.07,
      delay: 0.06,
      jitter: true,
    });
  }

  playLevelUp(): void {
    if (!this.core.canPlaySfx('level_up')) return;
    this.core.triggerDuck();
    [523, 659, 784, 1046].forEach((freq, idx) => {
      this.core.playTone({
        bus: 'ui',
        freq,
        duration: 0.18,
        type: 'triangle',
        volume: 0.08,
        delay: idx * 0.08,
        jitter: false,
      });
    });
  }

  // =========================================================================
  // Milestone M3 New SFX
  // =========================================================================

  playFootstep(surface: FootstepSurface = 'stone'): void {
    if (!this.core.canPlaySfx(`footstep_${surface}`)) return;

    switch (surface) {
      case 'stone':
        this.core.playTone({
          bus: 'combat',
          freq: 145,
          endFreq: 85,
          duration: 0.04,
          type: 'triangle',
          volume: 0.032,
          jitter: true,
        });
        this.core.playNoiseBurst({
          bus: 'combat',
          duration: 0.038,
          volume: 0.028,
          filterType: 'bandpass',
          filterFreq: 1400,
          filterQ: 1.6,
          jitter: true,
        });
        break;
      case 'grass':
        this.core.playNoiseBurst({
          bus: 'combat',
          duration: 0.055,
          volume: 0.035,
          filterType: 'bandpass',
          filterFreq: 2100,
          filterQ: 0.9,
          pink: true,
          jitter: true,
        });
        break;
      case 'mud':
        this.core.playTone({
          bus: 'combat',
          freq: 120,
          endFreq: 68,
          duration: 0.055,
          type: 'sine',
          volume: 0.04,
          jitter: true,
        });
        this.core.playNoiseBurst({
          bus: 'combat',
          duration: 0.058,
          volume: 0.035,
          filterType: 'lowpass',
          filterFreq: 750,
          pink: true,
          jitter: true,
        });
        break;
      case 'water':
        this.core.playNoiseBurst({
          bus: 'combat',
          duration: 0.06,
          volume: 0.045,
          filterType: 'bandpass',
          filterFreq: 1200,
          filterEndFreq: 2400,
          filterQ: 1.5,
          pink: false,
          jitter: true,
        });
        break;
      case 'snow':
        this.core.playNoiseBurst({
          bus: 'combat',
          duration: 0.055,
          volume: 0.036,
          filterType: 'highpass',
          filterFreq: 2600,
          filterQ: 0.8,
          pink: false,
          jitter: true,
        });
        break;
    }
  }

  playMidnightChime(): void {
    if (!this.core.canPlaySfx('midnight_chime')) return;
    // 00:00 deep resonant temple bell
    const notes = [293.66, 587.33, 880];
    notes.forEach((freq, idx) => {
      this.core.playTone({
        bus: 'ui',
        freq,
        duration: idx === 0 ? 1.15 : 0.85,
        type: idx === 0 ? 'sine' : 'triangle',
        volume: idx === 0 ? 0.095 : 0.04,
        delay: idx === 0 ? 0 : 0.015,
        attack: 0.01,
        jitter: false,
      });
    });
    this.core.playTone({
      bus: 'ui',
      freq: 220,
      duration: 1.25,
      type: 'sine',
      volume: 0.085,
      delay: 0.45,
      attack: 0.012,
      jitter: false,
    });
  }

  playUrgentHeartbeat(): void {
    if (!this.core.canPlaySfx('urgent_heartbeat')) return;
    // 01:00 double thump (lub-dub)
    this.core.playTone({
      bus: 'ui',
      freq: 64,
      endFreq: 42,
      duration: 0.11,
      type: 'sine',
      volume: 0.13,
      delay: 0,
      attack: 0.008,
      jitter: true,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 72,
      endFreq: 44,
      duration: 0.13,
      type: 'sine',
      volume: 0.1,
      delay: 0.16,
      attack: 0.008,
      jitter: true,
    });
  }

  playDawnChime(): void {
    if (!this.core.canPlaySfx('dawn_chime')) return;
    // 06:00 bright pentatonic morning bell
    [587.33, 739.99, 880, 1174.66].forEach((freq, idx) => {
      this.core.playTone({
        bus: 'ui',
        freq,
        duration: idx === 3 ? 0.65 : 0.28,
        type: idx === 3 ? 'sine' : 'triangle',
        volume: 0.07,
        delay: idx * 0.09,
        attack: 0.008,
        jitter: false,
      });
    });
  }

  playBossRoar(): void {
    if (!this.core.canPlaySfx('boss_roar')) return;
    this.core.triggerDuck();
    this.core.playTone({
      bus: 'combat',
      freq: 135,
      endFreq: 48,
      duration: 0.68,
      type: 'sawtooth',
      volume: 0.11,
      delay: 0,
      attack: 0.03,
      jitter: true,
    });
    this.core.playTone({
      bus: 'combat',
      freq: 92,
      endFreq: 38,
      duration: 0.72,
      type: 'triangle',
      volume: 0.12,
      delay: 0.02,
      attack: 0.02,
      jitter: true,
    });
    this.core.playNoiseBurst({
      bus: 'combat',
      duration: 0.62,
      volume: 0.09,
      delay: 0.02,
      attack: 0.04,
      filterType: 'bandpass',
      filterFreq: 520,
      filterEndFreq: 190,
      filterQ: 1.4,
      pink: true,
      jitter: true,
    });
  }

  playError(): void {
    if (!this.core.canPlaySfx('error')) return;
    this.core.playTone({
      bus: 'ui',
      freq: 210,
      endFreq: 170,
      duration: 0.08,
      type: 'sawtooth',
      volume: 0.05,
      delay: 0,
      jitter: true,
    });
    this.core.playTone({
      bus: 'ui',
      freq: 165,
      endFreq: 135,
      duration: 0.11,
      type: 'sawtooth',
      volume: 0.055,
      delay: 0.08,
      jitter: true,
    });
  }
}

export const sfx = new SoundEngine();
