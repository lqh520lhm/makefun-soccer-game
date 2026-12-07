// Synthesised sound effects with plain WebAudio — no audio files.
// Everything is a short oscillator / noise burst, created on first use
// (browsers need a user gesture before AudioContext runs).
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._noiseBuf = null;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  toggleMute() { this.muted = !this.muted; return this.muted; }

  _tone(freq, dur, type, vol, slideTo) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, vol, filterFreq) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    if (!this._noiseBuf) {
      const len = ctx.sampleRate * 1;
      this._noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this._noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  kick() { this._tone(140, 0.09, 'sine', 0.5, 60); } // boot on ball
  pass() { this._tone(520, 0.05, 'triangle', 0.25, 380); } // short tick
  shoot() { this._noise(0.28, 0.35, 1400); } // whoosh
  tackle() { this._noise(0.12, 0.3, 500); }
  bounce() { this._tone(90, 0.05, 'sine', 0.2, 70); }
  save() { this._noise(0.2, 0.3, 900); this._tone(220, 0.15, 'sine', 0.3, 110); }

  goal() {
    // Referee whistle (two short blasts, one after the other) + crowd roar.
    this._tone(2350, 0.3, 'square', 0.12);
    setTimeout(() => this._tone(2350, 0.45, 'square', 0.12), 320);
    this._noise(1.4, 0.5, 800);
  }

  whistle(times = 1) {
    for (let i = 0; i < times; i++) {
      setTimeout(() => this._tone(2350, 0.28, 'square', 0.14), i * 320);
    }
  }
}
