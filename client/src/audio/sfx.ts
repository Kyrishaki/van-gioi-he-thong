class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.08, delay = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playCoinFlip(): void {
    this.tone(1100, 0.06, 'triangle', 0.06, 0);
    this.tone(1550, 0.08, 'sine', 0.05, 0.04);
  }

  playSupremeCoin(): void {
    this.tone(880, 0.12, 'triangle', 0.08, 0);
    this.tone(1320, 0.15, 'sine', 0.08, 0.07);
    this.tone(1760, 0.25, 'sine', 0.09, 0.14);
  }

  playCardReveal(): void {
    this.tone(520, 0.1, 'triangle', 0.07, 0);
    this.tone(780, 0.16, 'sine', 0.08, 0.08);
  }

  playSystemDing(): void {
    this.tone(1046.5, 0.1, 'sine', 0.09, 0);
    this.tone(1567.98, 0.26, 'sine', 0.09, 0.08);
  }

  playSlash(): void {
    this.tone(240, 0.09, 'sawtooth', 0.05, 0);
    this.tone(140, 0.08, 'triangle', 0.04, 0.03);
  }

  playCast(): void {
    this.tone(440, 0.12, 'sine', 0.06, 0);
    this.tone(660, 0.14, 'triangle', 0.05, 0.04);
  }

  playHit(): void {
    this.tone(130, 0.07, 'square', 0.04, 0);
  }

  playCrit(): void {
    this.tone(360, 0.09, 'sawtooth', 0.07, 0);
    this.tone(720, 0.14, 'triangle', 0.07, 0.03);
  }

  playDash(): void {
    this.tone(320, 0.1, 'sine', 0.05, 0);
    this.tone(520, 0.08, 'sine', 0.04, 0.03);
  }

  playCaptureThrow(): void {
    this.tone(480, 0.12, 'sine', 0.06, 0);
    this.tone(680, 0.14, 'sine', 0.05, 0.06);
  }

  playCaptureSuccess(): void {
    this.tone(523, 0.1, 'triangle', 0.08, 0);
    this.tone(659, 0.1, 'triangle', 0.08, 0.09);
    this.tone(784, 0.14, 'triangle', 0.08, 0.18);
    this.tone(1046, 0.26, 'sine', 0.09, 0.27);
  }

  playHarvest(): void {
    this.tone(660, 0.08, 'sine', 0.06, 0);
    this.tone(990, 0.14, 'triangle', 0.07, 0.06);
  }

  playForge(): void {
    this.tone(220, 0.1, 'square', 0.06, 0);
    this.tone(880, 0.18, 'triangle', 0.07, 0.07);
  }

  playTrade(): void {
    this.tone(988, 0.08, 'sine', 0.07, 0);
    this.tone(1318, 0.16, 'sine', 0.07, 0.06);
  }

  playLevelUp(): void {
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.tone(f, 0.18, 'triangle', 0.08, idx * 0.08);
    });
  }
}

export const sfx = new SoundEngine();
