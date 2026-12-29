/** All sound effects and ambient music are synthesized in the browser. No audio downloads needed. */
export class AudioFX {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private musicTimer = 0;
  private step = 0;
  enabled = true;
  volume = 0.65;

  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? this.volume : 0;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // ambient wind
      const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.4;
      const g = this.ctx.createGain(); g.gain.value = 0.035;
      src.connect(f); f.connect(g); g.connect(this.master); src.start();
      this.windGain = g; this.windFilter = f;
    } catch { this.ctx = null; }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? this.volume : 0, this.ctx.currentTime, 0.05);
  }
  setVolume(v: number): void {
    this.volume = v;
    if (this.master && this.ctx && this.enabled) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo = 0, delay = 0): void {
    if (!this.ctx || !this.master || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.03);
  }
  private noise(dur: number, vol: number, filterType: BiquadFilterType, freq: number, q = 0.8, delay = 0, slideTo = 0): void {
    if (!this.ctx || !this.master || !this.noiseBuf || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = this.ctx.createBiquadFilter(); f.type = filterType; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t, Math.random()); src.stop(t + dur + 0.03);
  }

  click(): void { this.tone(620, 0.05, 'triangle', 0.05, 820); }
  pickup(): void { this.tone(660, 0.07, 'sine', 0.07, 990); this.tone(990, 0.09, 'sine', 0.05, 1320, 0.05); }
  mineHit(hard: boolean): void { this.noise(0.07, hard ? 0.13 : 0.09, 'bandpass', hard ? 1400 : 700, 1.4); this.tone(hard ? 180 : 120, 0.06, 'square', 0.03, 90); }
  breakBlock(hard: boolean): void { this.noise(0.18, 0.18, 'lowpass', hard ? 1900 : 900, 0.7, 0, 240); this.tone(hard ? 130 : 90, 0.14, 'triangle', 0.08, 55); }
  chop(): void { this.noise(0.12, 0.16, 'bandpass', 520, 1.0); this.tone(150, 0.1, 'triangle', 0.08, 85); }
  place(): void { this.tone(210, 0.08, 'triangle', 0.1, 150); this.noise(0.06, 0.07, 'lowpass', 700); }
  swing(): void { this.noise(0.14, 0.08, 'bandpass', 900, 0.8, 0, 380); }
  hit(): void { this.tone(160, 0.09, 'square', 0.08, 70); this.noise(0.08, 0.14, 'lowpass', 1000); }
  hurt(): void { this.tone(240, 0.16, 'sawtooth', 0.09, 110); this.noise(0.08, 0.08, 'lowpass', 600); }
  eat(): void { for (let i = 0; i < 3; i++) this.noise(0.06, 0.07, 'bandpass', 500 + i * 90, 2, i * 0.11); this.tone(520, 0.12, 'sine', 0.05, 760, 0.24); }
  craft(): void { const notes = [523, 659, 784, 1047]; notes.forEach((n, i) => this.tone(n, 0.2, 'triangle', 0.07, 0, i * 0.07)); }
  levelUp(): void { [523, 659, 784, 1047, 1319].forEach((n, i) => this.tone(n, 0.32, 'triangle', 0.08, 0, i * 0.09)); }
  error(): void { this.tone(180, 0.12, 'sawtooth', 0.06, 130); this.tone(140, 0.16, 'sawtooth', 0.05, 100, 0.09); }
  zombie(): void { this.tone(86 + Math.random() * 30, 0.55, 'sawtooth', 0.08, 52); this.noise(0.5, 0.05, 'bandpass', 340 + Math.random() * 180, 1.6); }
  palCry(element: string): void {
    const map: Record<string, number> = { grass: 430, water: 560, fire: 360, earth: 230, electric: 740, ice: 640, dark: 280, flying: 820, neutral: 470 };
    const f = map[element] || 480;
    this.tone(f, 0.16, 'triangle', 0.075, f * 1.45); this.tone(f * 1.4, 0.2, 'sine', 0.06, f * 1.9, 0.1);
  }
  captureTick(): void { this.tone(480, 0.09, 'sine', 0.07, 600); }
  capture(ok: boolean): void {
    if (ok) { [660, 880, 1100, 1320].forEach((n, i) => this.tone(n, 0.24, 'triangle', 0.085, 0, i * 0.08)); this.noise(0.3, 0.04, 'highpass', 3000, 0.8, 0.15); }
    else { this.tone(330, 0.18, 'square', 0.07, 160); this.tone(170, 0.25, 'sawtooth', 0.06, 90, 0.14); }
  }
  explode(): void { this.noise(0.7, 0.32, 'lowpass', 900, 0.6, 0, 50); this.tone(90, 0.5, 'sawtooth', 0.14, 34); }
  raid(): void { for (let i = 0; i < 3; i++) { this.tone(196, 0.55, 'sawtooth', 0.08, 185, i * 0.7); this.tone(147, 0.6, 'sawtooth', 0.07, 138, i * 0.7 + 0.02); } }
  shot(): void { this.tone(740, 0.07, 'square', 0.05, 240); this.noise(0.08, 0.1, 'highpass', 1600); }
  throwSphere(): void { this.noise(0.22, 0.07, 'bandpass', 800, 1.2, 0, 2200); this.tone(420, 0.2, 'sine', 0.06, 880); }
  door(): void { this.tone(140, 0.14, 'triangle', 0.08, 90); this.noise(0.1, 0.05, 'bandpass', 420); }

  /** Ambient soundtrack scheduler: soft evolving chords, brighter by day, eerie at night. */
  update(dt: number, night: boolean, underground: boolean): void {
    if (!this.ctx || !this.master) return;
    if (this.windGain) this.windGain.gain.value = (this.enabled ? 1 : 0) * (underground ? 0.018 : night ? 0.04 : 0.03);
    if (this.windFilter) this.windFilter.frequency.value = underground ? 180 : night ? 320 : 460;
    if (!this.enabled) return;
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 7.5 + Math.random() * 5;
      this.step++;
      const dayChords = [[261.63, 329.63, 392.0, 523.25], [220.0, 277.18, 329.63, 440.0], [174.61, 220.0, 261.63, 349.23], [196.0, 246.94, 293.66, 392.0]];
      const nightChords = [[130.81, 164.81, 196.0], [110.0, 138.59, 164.81], [98.0, 123.47, 146.83], [146.83, 174.61, 220.0]];
      const chord = (night || underground ? nightChords : dayChords)[this.step % (night || underground ? nightChords.length : dayChords.length)];
      chord.forEach((f, i) => {
        this.tone(f, 3.4, 'sine', 0.023, 0, i * 0.22);
        if (i === 0) this.tone(f / 2, 3.8, 'triangle', 0.02, 0, 0);
      });
      if (night) this.tone(chord[chord.length - 1] * 2, 1.2, 'sine', 0.013, chord[chord.length - 1] * 1.5, 1.5);
    }
  }
}
