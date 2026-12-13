import {
  AudioBusName,
  BGM_CROSSFADE_SEC,
  BusVolumes,
  clampVolume,
  DEFAULT_BUS_VOLUMES,
  DUCK_ATTACK_SEC,
  DUCK_GAIN_TARGET,
  DUCK_RELEASE_SEC,
  MAX_POLYPHONY,
  PITCH_JITTER_RATIO,
  SFX_COOLDOWN_MS,
  SfxBusName,
  VOLUME_STORAGE_KEY,
} from './types';

interface ActiveVoice {
  id: number;
  endTime: number;
  stop: () => void;
}

export interface ToneOptions {
  bus?: SfxBusName;
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  delay?: number;
  attack?: number;
  jitter?: number | boolean;
  detune?: number;
}

export interface NoiseBurstOptions {
  bus?: SfxBusName;
  duration: number;
  volume?: number;
  delay?: number;
  attack?: number;
  filterType?: BiquadFilterType;
  filterFreq?: number;
  filterEndFreq?: number;
  filterQ?: number;
  pink?: boolean;
  jitter?: number | boolean;
}

export class AudioEngineCore {
  private ctx: AudioContext | null = null;
  private _muted = false;
  private volumes: BusVolumes;

  private masterBus: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private combatBus: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  private whiteNoiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private activeVoices: ActiveVoice[] = [];
  private nextVoiceId = 1;
  private lastPlayedAt = new Map<string, number>();

  private unlockInstalled = false;
  private unlockListeners: Array<(ctx: AudioContext) => void> = [];

  constructor() {
    this.volumes = this.loadVolumesFromStorage();
    this.installAutoplayUnlock();
  }

  get muted(): boolean {
    return this._muted;
  }

  set muted(value: boolean) {
    const next = Boolean(value);
    if (this._muted === next) return;
    this._muted = next;
    if (this.ctx && this.masterBus) {
      const now = this.ctx.currentTime;
      this.masterBus.gain.cancelScheduledValues(now);
      this.masterBus.gain.setValueAtTime(this.masterBus.gain.value, now);
      this.masterBus.gain.linearRampToValueAtTime(
        next ? 0 : this.volumes.master,
        now + 0.025,
      );
    }
  }

  onUnlock(listener: (ctx: AudioContext) => void): () => void {
    this.unlockListeners.push(listener);
    if (this.ctx && this.ctx.state === 'running') {
      listener(this.ctx);
    }
    return () => {
      this.unlockListeners = this.unlockListeners.filter((l) => l !== listener);
    };
  }

  private getAudioContextConstructor(): typeof AudioContext | null {
    if (typeof window === 'undefined') return null;
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    return win.AudioContext ?? win.webkitAudioContext ?? null;
  }

  private installAutoplayUnlock(): void {
    if (this.unlockInstalled || typeof window === 'undefined') return;
    this.unlockInstalled = true;

    const handleGesture = () => {
      const ctx = this.ensureCtx(true);
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx
          .resume()
          .then(() => {
            this.notifyUnlocked(ctx);
            if (ctx.state === 'running') {
              removeListeners();
            }
          })
          .catch(() => {});
      } else if (ctx.state === 'running') {
        this.notifyUnlocked(ctx);
        removeListeners();
      }
    };

    const removeListeners = () => {
      window.removeEventListener('pointerdown', handleGesture, true);
      window.removeEventListener('keydown', handleGesture, true);
    };

    window.addEventListener('pointerdown', handleGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', handleGesture, {
      capture: true,
      passive: true,
    });
  }

  private notifyUnlocked(ctx: AudioContext): void {
    for (const listener of this.unlockListeners) {
      try {
        listener(ctx);
      } catch {
        // Ignore listener errors so other audio modules still wake cleanly.
      }
    }
  }

  ensureCtx(allowWhenMuted = false): AudioContext | null {
    if (this._muted && !allowWhenMuted) return null;
    if (!this.ctx) {
      const AC = this.getAudioContextConstructor();
      if (!AC) return null;
      this.ctx = new AC();
      this.buildGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (this.ctx && this.ctx.state === 'running') {
            this.notifyUnlocked(this.ctx);
          }
        })
        .catch(() => {});
    }
    return this.ctx;
  }

  getContextIfInitialized(): AudioContext | null {
    return this.ctx;
  }

  private buildGraph(ctx: AudioContext): void {
    const masterBus = ctx.createGain();
    const bgmBus = ctx.createGain();
    const ambienceBus = ctx.createGain();
    const combatBus = ctx.createGain();
    const uiBus = ctx.createGain();
    const duckGain = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();

    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    bgmBus.gain.setValueAtTime(this.volumes.bgm, ctx.currentTime);
    ambienceBus.gain.setValueAtTime(this.volumes.ambience, ctx.currentTime);
    combatBus.gain.setValueAtTime(this.volumes.combat, ctx.currentTime);
    uiBus.gain.setValueAtTime(this.volumes.ui, ctx.currentTime);
    duckGain.gain.setValueAtTime(1.0, ctx.currentTime);
    masterBus.gain.setValueAtTime(
      this._muted ? 0 : this.volumes.master,
      ctx.currentTime,
    );

    bgmBus.connect(duckGain);
    ambienceBus.connect(duckGain);
    duckGain.connect(compressor);
    combatBus.connect(compressor);
    uiBus.connect(compressor);
    compressor.connect(masterBus);
    masterBus.connect(ctx.destination);

    this.masterBus = masterBus;
    this.bgmBus = bgmBus;
    this.ambienceBus = ambienceBus;
    this.combatBus = combatBus;
    this.uiBus = uiBus;
    this.duckGain = duckGain;
    this.compressor = compressor;
  }

  getBusNode(bus: AudioBusName): GainNode | null {
    const ctx = this.ensureCtx(true);
    if (!ctx) return null;
    switch (bus) {
      case 'master':
        return this.masterBus;
      case 'bgm':
        return this.bgmBus;
      case 'ambience':
        return this.ambienceBus;
      case 'combat':
        return this.combatBus;
      case 'ui':
        return this.uiBus;
    }
  }

  getBusVolume(bus: AudioBusName): number {
    return this.volumes[bus];
  }

  getBusVolumes(): BusVolumes {
    return { ...this.volumes };
  }

  setBusVolume(bus: AudioBusName, volume: number): void {
    const clamped = clampVolume(volume);
    this.volumes[bus] = clamped;
    this.saveVolumesToStorage();

    if (!this.ctx) return;
    const node = this.getBusNode(bus);
    if (!node) return;

    const target = bus === 'master' && this._muted ? 0 : clamped;
    const now = this.ctx.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.linearRampToValueAtTime(target, now + 0.03);
  }

  resetBusVolumes(): void {
    const defaults = { ...DEFAULT_BUS_VOLUMES };
    (Object.keys(defaults) as AudioBusName[]).forEach((bus) => {
      this.setBusVolume(bus, defaults[bus]);
    });
  }

  private loadVolumesFromStorage(): BusVolumes {
    const result: BusVolumes = { ...DEFAULT_BUS_VOLUMES };
    if (typeof window === 'undefined') return result;
    try {
      const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
      if (!raw) return result;
      const parsed = JSON.parse(raw) as Partial<Record<AudioBusName, unknown>>;
      if (parsed && typeof parsed === 'object') {
        (Object.keys(result) as AudioBusName[]).forEach((bus) => {
          const v = parsed[bus];
          if (typeof v === 'number' && Number.isFinite(v)) {
            result[bus] = clampVolume(v);
          }
        });
      }
    } catch {
      // Ignore storage access errors in restricted/private environments.
    }
    return result;
  }

  private saveVolumesToStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        VOLUME_STORAGE_KEY,
        JSON.stringify(this.volumes),
      );
    } catch {
      // Ignore storage quota / privacy errors.
    }
  }

  triggerDuck(
    targetGain = DUCK_GAIN_TARGET,
    attackSec = DUCK_ATTACK_SEC,
    releaseSec = DUCK_RELEASE_SEC,
  ): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.duckGain) return;
    const now = ctx.currentTime;
    const gain = this.duckGain.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(Math.max(0.05, gain.value), now);
    gain.linearRampToValueAtTime(targetGain, now + attackSec);
    gain.linearRampToValueAtTime(1.0, now + attackSec + releaseSec);
  }

  canPlaySfx(key: string, cooldownMs = SFX_COOLDOWN_MS): boolean {
    if (this._muted) return false;
    const nowMs =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = this.lastPlayedAt.get(key);
    if (last !== undefined && nowMs - last < cooldownMs) {
      return false;
    }
    this.lastPlayedAt.set(key, nowMs);
    return true;
  }

  applyPitchJitter(freq: number, jitter: number | boolean = true): number {
    if (!jitter) return freq;
    const ratio = typeof jitter === 'number' ? jitter : PITCH_JITTER_RATIO;
    const factor = 1 + (Math.random() * 2 - 1) * ratio;
    return Math.max(20, freq * factor);
  }

  private pruneAndReserveVoice(ctx: AudioContext, endTime: number): number {
    const now = ctx.currentTime;
    this.activeVoices = this.activeVoices.filter((v) => v.endTime > now);

    while (this.activeVoices.length >= MAX_POLYPHONY) {
      const oldest = this.activeVoices.shift();
      if (oldest) {
        try {
          oldest.stop();
        } catch {
          // Ignore already stopped audio nodes.
        }
      }
    }

    const id = this.nextVoiceId++;
    return id;
  }

  private releaseVoice(id: number): void {
    const idx = this.activeVoices.findIndex((v) => v.id === id);
    if (idx !== -1) {
      this.activeVoices.splice(idx, 1);
    }
  }

  getActiveVoiceCount(): number {
    if (!this.ctx) return 0;
    const now = this.ctx.currentTime;
    this.activeVoices = this.activeVoices.filter((v) => v.endTime > now);
    return this.activeVoices.length;
  }

  playTone(opts: ToneOptions): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const busName: SfxBusName = opts.bus ?? 'ui';
    const busNode = this.getBusNode(busName);
    if (!busNode) return;

    const delay = Math.max(0, opts.delay ?? 0);
    const duration = Math.max(0.015, opts.duration);
    const now = ctx.currentTime + delay;
    const endTime = now + duration;
    const attack = Math.min(duration * 0.4, Math.max(0.002, opts.attack ?? 0.004));
    const peakGain = Math.max(0.001, opts.volume ?? 0.08);

    const voiceId = this.pruneAndReserveVoice(ctx, endTime);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'sine';

    const jitter = opts.jitter ?? true;
    const baseFreq = this.applyPitchJitter(opts.freq, jitter);
    osc.frequency.setValueAtTime(baseFreq, now);
    if (opts.endFreq !== undefined) {
      const endF = this.applyPitchJitter(opts.endFreq, jitter);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endF), endTime);
    }
    if (opts.detune !== undefined) {
      osc.detune.setValueAtTime(opts.detune, now);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(gain);
    gain.connect(busNode);

    let stopped = false;
    const stopVoice = () => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
        gain.gain.linearRampToValueAtTime(0.0001, t + 0.012);
        osc.stop(t + 0.015);
      } catch {
        // Ignore if oscillator has not started or already stopped.
      }
      this.releaseVoice(voiceId);
    };

    this.activeVoices.push({ id: voiceId, endTime, stop: stopVoice });

    osc.onended = () => {
      stopped = true;
      this.releaseVoice(voiceId);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup.
      }
    };

    osc.start(now);
    osc.stop(endTime + 0.01);
  }

  playNoiseBurst(opts: NoiseBurstOptions): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const busName: SfxBusName = opts.bus ?? 'combat';
    const busNode = this.getBusNode(busName);
    if (!busNode) return;

    const buffer = opts.pink
      ? this.getPinkNoiseBuffer(ctx)
      : this.getWhiteNoiseBuffer(ctx);
    const delay = Math.max(0, opts.delay ?? 0);
    const duration = Math.max(0.02, opts.duration);
    const now = ctx.currentTime + delay;
    const endTime = now + duration;
    const attack = Math.min(duration * 0.4, Math.max(0.002, opts.attack ?? 0.005));
    const peakGain = Math.max(0.001, opts.volume ?? 0.08);

    const voiceId = this.pruneAndReserveVoice(ctx, endTime);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    const fStart = this.applyPitchJitter(
      opts.filterFreq ?? 1000,
      opts.jitter ?? true,
    );
    filter.frequency.setValueAtTime(Math.max(30, fStart), now);
    if (opts.filterEndFreq !== undefined) {
      const fEnd = this.applyPitchJitter(
        opts.filterEndFreq,
        opts.jitter ?? true,
      );
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(30, fEnd),
        endTime,
      );
    }
    filter.Q.setValueAtTime(opts.filterQ ?? 1.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(busNode);

    let stopped = false;
    const stopVoice = () => {
      if (stopped) return;
      stopped = true;
      const t = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
        gain.gain.linearRampToValueAtTime(0.0001, t + 0.012);
        src.stop(t + 0.015);
      } catch {
        // Ignore already stopped source.
      }
      this.releaseVoice(voiceId);
    };

    this.activeVoices.push({ id: voiceId, endTime, stop: stopVoice });

    src.onended = () => {
      stopped = true;
      this.releaseVoice(voiceId);
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Safe cleanup.
      }
    };

    const randomOffset = Math.random() * Math.max(0, buffer.duration - 0.1);
    src.start(now, randomOffset);
    src.stop(endTime + 0.01);
  }

  getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.whiteNoiseBuffer && this.whiteNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.whiteNoiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 2.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = buffer;
    return buffer;
  }

  getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.pinkNoiseBuffer && this.pinkNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.pinkNoiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 2.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Paul Kellet's refined pink noise filter
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      b6 = white * 0.115926;
      data[i] = Math.max(-1, Math.min(1, pink * 0.11));
    }
    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  getCrossfadeSeconds(): number {
    return BGM_CROSSFADE_SEC;
  }
}
