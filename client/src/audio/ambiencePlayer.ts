import { AudioEngineCore } from './audioEngine';
import { AmbienceOptions, AmbiencePreset, clampVolume } from './types';

type AmbienceLayerKey = 'stream' | 'rain' | 'nightWind' | 'volcano' | 'winter';

interface LayerNodes {
  gain: GainNode;
  cleanup: () => void;
}

const PRESET_LEVELS: Record<AmbiencePreset, Record<AmbienceLayerKey, number>> = {
  NONE: { stream: 0, rain: 0, nightWind: 0, volcano: 0, winter: 0 },
  HUB_DAY: { stream: 0.28, rain: 0, nightWind: 0.08, volcano: 0, winter: 0 },
  HUB_NIGHT: { stream: 0.24, rain: 0, nightWind: 0.22, volcano: 0, winter: 0 },
  FOREST_DAY: { stream: 0.16, rain: 0, nightWind: 0.24, volcano: 0, winter: 0 },
  FOREST_NIGHT: { stream: 0.12, rain: 0, nightWind: 0.36, volcano: 0, winter: 0 },
  STREAM: { stream: 0.48, rain: 0, nightWind: 0.1, volcano: 0, winter: 0 },
  RAIN: { stream: 0.15, rain: 0.45, nightWind: 0.18, volcano: 0, winter: 0 },
  VOLCANO: { stream: 0, rain: 0, nightWind: 0.14, volcano: 0.35, winter: 0 },
  WINTER: { stream: 0, rain: 0, nightWind: 0.15, volcano: 0, winter: 0.4 },
};

const AMBIENCE_RAMP_SEC = 1.2;

export class AmbiencePlayer {
  private engine: AudioEngineCore;
  private desiredLevels: Record<AmbienceLayerKey, number> = {
    stream: 0,
    rain: 0,
    nightWind: 0,
    volcano: 0,
    winter: 0,
  };
  private layers = new Map<AmbienceLayerKey, LayerNodes>();
  private currentPreset: AmbiencePreset = 'NONE';

  constructor(engine: AudioEngineCore) {
    this.engine = engine;
    this.engine.onUnlock((ctx) => {
      this.syncLayers(ctx);
    });
  }

  getPreset(): AmbiencePreset {
    return this.currentPreset;
  }

  setPreset(preset: AmbiencePreset): void {
    this.currentPreset = preset;
    const levels = PRESET_LEVELS[preset];
    this.desiredLevels = { ...levels };
    const ctx = this.engine.getContextIfInitialized();
    if (ctx && ctx.state === 'running') {
      this.syncLayers(ctx);
    } else {
      this.engine.ensureCtx(true);
    }
  }

  configure(options: AmbienceOptions): void {
    if (options.preset !== undefined) {
      this.currentPreset = options.preset;
      this.desiredLevels = { ...PRESET_LEVELS[options.preset] };
    }
    if (options.stream !== undefined) {
      this.desiredLevels.stream = clampVolume(options.stream);
    }
    if (options.rain !== undefined) {
      this.desiredLevels.rain = clampVolume(options.rain);
    }
    if (options.nightWind !== undefined) {
      this.desiredLevels.nightWind = clampVolume(options.nightWind);
    }
    if (options.volcano !== undefined) {
      this.desiredLevels.volcano = clampVolume(options.volcano);
    }
    if (options.winter !== undefined) {
      this.desiredLevels.winter = clampVolume(options.winter);
    }

    const ctx = this.engine.getContextIfInitialized();
    if (ctx && ctx.state === 'running') {
      this.syncLayers(ctx);
    } else {
      this.engine.ensureCtx(true);
    }
  }

  stop(fadeSeconds = 0.6): void {
    this.currentPreset = 'NONE';
    this.desiredLevels = { ...PRESET_LEVELS.NONE };
    const ctx = this.engine.getContextIfInitialized();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [key, layer] of this.layers.entries()) {
      layer.gain.gain.cancelScheduledValues(now);
      layer.gain.gain.setValueAtTime(layer.gain.gain.value, now);
      layer.gain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          if (this.desiredLevels[key] <= 0.005) {
            layer.cleanup();
            this.layers.delete(key);
          }
        }, Math.ceil((fadeSeconds + 0.1) * 1000));
      } else {
        layer.cleanup();
        this.layers.delete(key);
      }
    }
  }

  private syncLayers(ctx: AudioContext): void {
    const ambienceBus = this.engine.getBusNode('ambience');
    if (!ambienceBus) return;
    const now = ctx.currentTime;

    (Object.keys(this.desiredLevels) as AmbienceLayerKey[]).forEach((key) => {
      const target = this.desiredLevels[key];
      const existing = this.layers.get(key);

      if (target > 0.005) {
        const layer = existing ?? this.createLayer(ctx, ambienceBus, key);
        if (!existing) {
          this.layers.set(key, layer);
        }
        layer.gain.gain.cancelScheduledValues(now);
        layer.gain.gain.setValueAtTime(layer.gain.gain.value, now);
        layer.gain.gain.linearRampToValueAtTime(target * 0.25, now + AMBIENCE_RAMP_SEC);
      } else if (existing) {
        existing.gain.gain.cancelScheduledValues(now);
        existing.gain.gain.setValueAtTime(existing.gain.gain.value, now);
        existing.gain.gain.linearRampToValueAtTime(0, now + AMBIENCE_RAMP_SEC);
        if (typeof window !== 'undefined') {
          window.setTimeout(() => {
            if (this.desiredLevels[key] <= 0.005 && this.layers.get(key) === existing) {
              existing.cleanup();
              this.layers.delete(key);
            }
          }, Math.ceil((AMBIENCE_RAMP_SEC + 0.1) * 1000));
        } else {
          existing.cleanup();
          this.layers.delete(key);
        }
      }
    });
  }

  private createLayer(
    ctx: AudioContext,
    dest: AudioNode,
    key: AmbienceLayerKey,
  ): LayerNodes {
    const now = ctx.currentTime;
    const layerGain = ctx.createGain();
    layerGain.gain.setValueAtTime(0, now);
    layerGain.connect(dest);

    const stoppables: Array<{ stop: () => void }> = [];
    const disconnectables: Array<{ disconnect: () => void }> = [layerGain];

    if (key === 'volcano') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(55, now);

      const rumbleGain = ctx.createGain();
      rumbleGain.gain.setValueAtTime(0.45, now);

      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.engine.getPinkNoiseBuffer(ctx);
      noiseSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);

      osc.connect(rumbleGain);
      rumbleGain.connect(layerGain);
      noiseSrc.connect(filter);
      filter.connect(layerGain);

      osc.start(now);
      noiseSrc.start(now);
      stoppables.push(osc, noiseSrc);
      disconnectables.push(osc, rumbleGain, noiseSrc, filter);
    } else {
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer =
        key === 'rain'
          ? this.engine.getWhiteNoiseBuffer(ctx)
          : this.engine.getPinkNoiseBuffer(ctx);
      noiseSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();

      if (key === 'stream') {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(720, now);
        filter.Q.setValueAtTime(0.9, now);
        lfo.frequency.setValueAtTime(0.2, now);
        lfoGain.gain.setValueAtTime(180, now);
      } else if (key === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2200, now);
        filter.Q.setValueAtTime(0.6, now);
        lfo.frequency.setValueAtTime(0.12, now);
        lfoGain.gain.setValueAtTime(260, now);
      } else if (key === 'nightWind') {
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(380, now);
        filter.Q.setValueAtTime(1.8, now);
        lfo.frequency.setValueAtTime(0.16, now);
        lfoGain.gain.setValueAtTime(160, now);
      } else {
        // winter wind
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(980, now);
        filter.Q.setValueAtTime(2.6, now);
        lfo.frequency.setValueAtTime(0.22, now);
        lfoGain.gain.setValueAtTime(340, now);
      }

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      noiseSrc.connect(filter);
      filter.connect(layerGain);

      noiseSrc.start(now);
      lfo.start(now);
      stoppables.push(noiseSrc, lfo);
      disconnectables.push(noiseSrc, filter, lfo, lfoGain);
    }

    return {
      gain: layerGain,
      cleanup: () => {
        for (const node of stoppables) {
          try {
            node.stop();
          } catch {
            // Ignore already stopped source.
          }
        }
        for (const node of disconnectables) {
          try {
            node.disconnect();
          } catch {
            // Safe cleanup.
          }
        }
      },
    };
  }
}
