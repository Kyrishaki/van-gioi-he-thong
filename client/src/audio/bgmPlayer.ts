import { AudioEngineCore } from './audioEngine';
import {
  BGM_CROSSFADE_SEC,
  BgmState,
  CanonicalBgmState,
  normalizeBgmState,
} from './types';

interface BgmSlot {
  state: CanonicalBgmState;
  gain: GainNode;
  timerId: number | null;
  stopTimers: number[];
  persistentNodes: Array<{ stop?: () => void; disconnect: () => void }>;
  stepIndex: number;
  disposed: boolean;
}

const MAJOR_PENTA = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99];
const MINOR_PENTA = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99];

const HUB_DAY_PATTERN = [0, 2, 3, 5, 4, 3, 2, -1, 1, 3, 4, 6, 5, 3, 2, -1];
const HUB_NIGHT_PATTERN = [5, -1, 3, -1, 4, -1, 2, -1, 6, -1, 4, -1, 3, -1, 0, -1];
const EXPLORE_PATTERN = [0, -1, 3, 4, -1, 2, 3, -1, 5, -1, 3, 2, 1, -1, 0, -1];
const COMBAT_PATTERN = [0, 0, 3, 4, 0, 2, 3, 5, 0, 0, 4, 3, 2, 1, 0, 4];
const BOSS_PATTERN = [0, 3, 4, 7, 5, 4, 3, 1, 0, 4, 5, 7, 6, 5, 3, 2];
const SLEEP_PATTERN = [0, -1, -1, 2, -1, -1, 3, -1, 4, -1, -1, 2, -1, -1, 0, -1];

export class AdaptiveBgmPlayer {
  private engine: AudioEngineCore;
  private currentState: CanonicalBgmState | null = null;
  private pendingState: CanonicalBgmState | null = null;
  private currentSlot: BgmSlot | null = null;
  private fadingSlots = new Set<BgmSlot>();

  constructor(engine: AudioEngineCore) {
    this.engine = engine;
    this.engine.onUnlock((ctx) => {
      if (this.pendingState && (!this.currentSlot || this.currentSlot.state !== this.pendingState)) {
        const target = this.pendingState;
        this.transitionTo(ctx, target);
      }
    });
  }

  getState(): CanonicalBgmState | null {
    return this.currentState ?? this.pendingState;
  }

  isPlaying(): boolean {
    return this.currentSlot !== null && !this.currentSlot.disposed;
  }

  setState(state: BgmState): void {
    const canonical = normalizeBgmState(state);
    this.pendingState = canonical;

    const ctx = this.engine.ensureCtx(true);
    if (!ctx) return;

    if (ctx.state !== 'running') {
      // Wait for user gesture unlock; state is preserved in pendingState.
      return;
    }

    if (this.currentSlot && !this.currentSlot.disposed && this.currentSlot.state === canonical) {
      return;
    }

    this.transitionTo(ctx, canonical);
  }

  stop(fadeSeconds = 0.6): void {
    this.pendingState = null;
    this.currentState = null;
    const ctx = this.engine.getContextIfInitialized();
    if (this.currentSlot && ctx) {
      this.fadeOutSlot(ctx, this.currentSlot, fadeSeconds);
      this.currentSlot = null;
    } else if (this.currentSlot) {
      this.disposeSlot(this.currentSlot);
      this.currentSlot = null;
    }
  }

  private transitionTo(ctx: AudioContext, state: CanonicalBgmState): void {
    const bgmBus = this.engine.getBusNode('bgm');
    if (!bgmBus) return;

    const now = ctx.currentTime;
    if (this.currentSlot && !this.currentSlot.disposed) {
      this.fadeOutSlot(ctx, this.currentSlot, BGM_CROSSFADE_SEC);
    }

    const slotGain = ctx.createGain();
    slotGain.gain.setValueAtTime(0, now);
    slotGain.gain.linearRampToValueAtTime(1.0, now + BGM_CROSSFADE_SEC);
    slotGain.connect(bgmBus);

    const slot: BgmSlot = {
      state,
      gain: slotGain,
      timerId: null,
      stopTimers: [],
      persistentNodes: [],
      stepIndex: 0,
      disposed: false,
    };

    this.currentSlot = slot;
    this.currentState = state;
    this.startSlotAudio(ctx, slot);
  }

  private fadeOutSlot(ctx: AudioContext, slot: BgmSlot, durationSec: number): void {
    if (slot.disposed) return;
    if (slot.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(slot.timerId);
      slot.timerId = null;
    }

    const now = ctx.currentTime;
    slot.gain.gain.cancelScheduledValues(now);
    slot.gain.gain.setValueAtTime(slot.gain.gain.value, now);
    slot.gain.gain.linearRampToValueAtTime(0, now + Math.max(0.05, durationSec));

    this.fadingSlots.add(slot);
    if (typeof window !== 'undefined') {
      const cleanupTimer = window.setTimeout(() => {
        this.fadingSlots.delete(slot);
        this.disposeSlot(slot);
      }, Math.ceil((durationSec + 0.1) * 1000));
      slot.stopTimers.push(cleanupTimer);
    } else {
      this.fadingSlots.delete(slot);
      this.disposeSlot(slot);
    }
  }

  private disposeSlot(slot: BgmSlot): void {
    if (slot.disposed) return;
    slot.disposed = true;
    if (slot.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(slot.timerId);
      slot.timerId = null;
    }
    if (typeof window !== 'undefined') {
      for (const id of slot.stopTimers) {
        window.clearTimeout(id);
      }
    }
    slot.stopTimers = [];
    for (const node of slot.persistentNodes) {
      try {
        node.stop?.();
      } catch {
        // Ignore already stopped persistent node.
      }
      try {
        node.disconnect();
      } catch {
        // Safe cleanup.
      }
    }
    slot.persistentNodes = [];
    try {
      slot.gain.disconnect();
    } catch {
      // Safe cleanup.
    }
  }

  private startSlotAudio(ctx: AudioContext, slot: BgmSlot): void {
    this.createPadDrone(ctx, slot);

    const stepMs = this.getStepMs(slot.state);
    this.triggerStep(ctx, slot);

    if (typeof window !== 'undefined') {
      slot.timerId = window.setInterval(() => {
        if (slot.disposed || ctx.state !== 'running') return;
        this.triggerStep(ctx, slot);
      }, stepMs);
    }
  }

  private getStepMs(state: CanonicalBgmState): number {
    // 8th-note grid per state BPM
    switch (state) {
      case 'HUB_DAY':
        return Math.round((60 / 84 / 2) * 1000);
      case 'HUB_NIGHT':
        return Math.round((60 / 68 / 2) * 1000);
      case 'EXPLORE_CALM':
        return Math.round((60 / 92 / 2) * 1000);
      case 'COMBAT':
        return Math.round((60 / 124 / 2) * 1000);
      case 'BOSS':
        return Math.round((60 / 144 / 2) * 1000);
      case 'SLEEP':
        return Math.round((60 / 56 / 2) * 1000);
    }
  }

  private createPadDrone(ctx: AudioContext, slot: BgmSlot): void {
    const now = ctx.currentTime;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(
      slot.state === 'BOSS' ? 360 : slot.state === 'SLEEP' ? 280 : 480,
      now,
    );

    const padGain = ctx.createGain();
    const baseLevel =
      slot.state === 'SLEEP'
        ? 0.025
        : slot.state === 'BOSS'
          ? 0.065
          : 0.04;
    padGain.gain.setValueAtTime(baseLevel, now);

    padFilter.connect(padGain);
    padGain.connect(slot.gain);

    const freqs =
      slot.state === 'BOSS'
        ? [73.42, 110.0] // D2 + A2 low brass drone
        : slot.state === 'COMBAT'
          ? [146.83, 220.0] // D3 + A3
          : [146.83, 220.0];

    const oscType: OscillatorType =
      slot.state === 'BOSS'
        ? 'sawtooth'
        : slot.state === 'SLEEP'
          ? 'sine'
          : 'triangle';

    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = oscType;
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.detune.setValueAtTime(i === 0 ? -4 : 4, now);
      osc.connect(padFilter);
      osc.start(now);
      slot.persistentNodes.push(osc);
    }
    slot.persistentNodes.push(padFilter, padGain);
  }

  private triggerStep(ctx: AudioContext, slot: BgmSlot): void {
    const now = ctx.currentTime + 0.02;
    const step = slot.stepIndex++;

    switch (slot.state) {
      case 'HUB_DAY': {
        const noteIdx = HUB_DAY_PATTERN[step % HUB_DAY_PATTERN.length];
        if (noteIdx >= 0) {
          this.playPluckedString(ctx, slot.gain, MAJOR_PENTA[noteIdx], now, 0.75, 0.09);
        }
        if (step % 8 === 0) {
          const fluteIdx = (step / 8) % 2 === 0 ? 5 : 4;
          this.playSoftFlute(ctx, slot.gain, MAJOR_PENTA[fluteIdx], now + 0.08, 0.9, 0.045);
        }
        break;
      }
      case 'HUB_NIGHT': {
        const noteIdx = HUB_NIGHT_PATTERN[step % HUB_NIGHT_PATTERN.length];
        if (noteIdx >= 0) {
          if (step % 4 === 0) {
            this.playWindChime(ctx, slot.gain, MAJOR_PENTA[noteIdx] * 2, now, 1.35, 0.045);
          } else {
            this.playPluckedString(ctx, slot.gain, MAJOR_PENTA[noteIdx], now, 0.9, 0.065);
          }
        }
        break;
      }
      case 'EXPLORE_CALM': {
        const noteIdx = EXPLORE_PATTERN[step % EXPLORE_PATTERN.length];
        if (noteIdx >= 0) {
          this.playPluckedString(ctx, slot.gain, MAJOR_PENTA[noteIdx], now, 0.7, 0.07);
        }
        if (step % 4 === 0) {
          this.playWoodTap(ctx, slot.gain, step % 8 === 0 ? 220 : 293, now, 0.04);
        }
        break;
      }
      case 'COMBAT': {
        const noteIdx = COMBAT_PATTERN[step % COMBAT_PATTERN.length];
        if (noteIdx >= 0) {
          this.playPluckedString(ctx, slot.gain, MINOR_PENTA[noteIdx], now, 0.38, 0.08);
        }
        if (step % 4 === 0) {
          this.playTaiko(ctx, slot.gain, now, 0.14);
        } else if (step % 4 === 2) {
          this.playWoodTap(ctx, slot.gain, 180, now, 0.055);
        }
        if (step % 2 === 0) {
          this.playBassPulse(ctx, slot.gain, step % 8 < 4 ? 73.42 : 87.31, now, 0.18, 0.075);
        }
        break;
      }
      case 'BOSS': {
        const noteIdx = BOSS_PATTERN[step % BOSS_PATTERN.length];
        if (noteIdx >= 0) {
          this.playPluckedString(ctx, slot.gain, MINOR_PENTA[noteIdx], now, 0.3, 0.085);
        }
        if (step % 2 === 0) {
          this.playTaiko(ctx, slot.gain, now, step % 4 === 0 ? 0.16 : 0.1);
        }
        if (step % 4 === 0) {
          this.playBassPulse(
            ctx,
            slot.gain,
            step % 8 === 0 ? 73.42 : 65.41,
            now,
            0.25,
            0.095,
          );
        }
        break;
      }
      case 'SLEEP': {
        const noteIdx = SLEEP_PATTERN[step % SLEEP_PATTERN.length];
        if (noteIdx >= 0) {
          this.playLullabyNote(ctx, slot.gain, MAJOR_PENTA[noteIdx], now, 1.4, 0.04);
        }
        break;
      }
    }
  }

  private playPluckedString(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4.5, when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(200, freq * 1.3), when + duration);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup.
      }
    };

    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  private playSoftFlute(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.985, when);
    osc.frequency.linearRampToValueAtTime(freq, when + 0.09);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(gain);
    gain.connect(dest);

    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup.
      }
    };

    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  private playWindChime(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(gain);
    gain.connect(dest);

    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup.
      }
    };

    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  private playWoodTap(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, when + 0.06);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);

    osc.connect(gain);
    gain.connect(dest);

    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup.
      }
    };

    osc.start(when);
    osc.stop(when + 0.08);
  }

  private playTaiko(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, when);
    osc.frequency.exponentialRampToValueAtTime(46, when + 0.18);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.24);

    osc.connect(gain);
    gain.connect(dest);

    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup.
      }
    };

    osc.start(when);
    osc.stop(when + 0.25);
  }

  private playBassPulse(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(240, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.onended = () => {
      try {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup.
      }
    };

    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  private playLullabyNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    when: number,
    duration: number,
    volume: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(volume, when + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    osc.connect(gain);
    gain.connect(dest);

    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup.
      }
    };

    osc.start(when);
    osc.stop(when + duration + 0.02);
  }
}
