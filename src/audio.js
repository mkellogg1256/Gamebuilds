// Procedural soundscape for The Cairn and the Candle.
// Everything is synthesized with WebAudio: wind, hearth-crackle, low drone and tactile foley.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ready = false;
    this.muted = false;
    this.act = 1;
    this.ending = false;
    this.musicClock = 0;
    this.chimeStep = 0;
    this.windBase = 0.07;
  }

  start() {
    if (this.ctx) { this.ctx.resume?.().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = this.ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 22; comp.ratio.value = 5; comp.attack.value = 0.006; comp.release.value = 0.22;
      comp.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.82;
      this.master.connect(comp);

      // shared noise loop
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.0990460; b1 = 0.96300 * b1 + w * 0.2965164; b2 = 0.57000 * b2 + w * 1.0526913;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.22;
      }
      this.noiseBuf = buf;

      // --- wind bed: two detuned bandpass noise layers ---
      this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
      this.windGain.connect(this.master);
      for (const [freq, q, gain, lfoRate] of [[420, 0.7, 0.9, 0.07], [880, 1.4, 0.35, 0.11]]) {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
        const g = ctx.createGain(); g.gain.value = gain;
        const lfo = ctx.createOscillator(); lfo.frequency.value = lfoRate; const lg = ctx.createGain(); lg.gain.value = freq * 0.34;
        lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
        src.connect(bp); bp.connect(g); g.connect(this.windGain); src.start();
      }

      // --- fire crackle layer ---
      this.fireGain = ctx.createGain(); this.fireGain.gain.value = 0; this.fireGain.connect(this.master);
      {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 1300; hp.Q.value = 0.8;
        const g = ctx.createGain(); g.gain.value = 0.5;
        src.connect(hp); hp.connect(g); g.connect(this.fireGain); src.start();
      }

      // --- drone: three voices with slow breathing ---
      this.droneGain = ctx.createGain(); this.droneGain.gain.value = 0;
      this.droneFilter = ctx.createBiquadFilter(); this.droneFilter.type = 'lowpass'; this.droneFilter.frequency.value = 380; this.droneFilter.Q.value = 0.6;
      this.droneGain.connect(this.droneFilter); this.droneFilter.connect(this.master);
      this.droneOsc = [];
      for (let i = 0; i < 3; i++) {
        const o = ctx.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine';
        const g = ctx.createGain(); g.gain.value = [0.5, 0.28, 0.12][i];
        o.connect(g); g.connect(this.droneGain);
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.035 + i * 0.022; const lg = ctx.createGain(); lg.gain.value = [0.15, 0.1, 0.06][i];
        lfo.connect(lg); lg.connect(g.gain); lfo.start();
        o.start(); this.droneOsc.push(o);
      }
      // breath noise through drone filter
      {
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const g = ctx.createGain(); g.gain.value = 0.22;
        src.connect(g); g.connect(this.droneFilter); src.start();
      }
      this.ready = true;
      this.nextChimeAt = 2.8;
      this.setAct(this.act, this.ending);
      this.windGain.gain.linearRampToValueAtTime(this.windBase, ctx.currentTime + 2.5);
      this.droneGain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 4.0);
    } catch (e) { console.warn('Audio unavailable', e); this.ready = false; }
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) this.master.gain.linearRampToValueAtTime(this.muted ? 0 : 0.82, this.ctx.currentTime + 0.15);
  }

  setAct(act, ending = false) {
    this.act = act; this.ending = ending;
    if (!this.ready) return;
    const chords = ending ? [146.83, 185.0, 220.0] : [
      [73.42, 110.0, 146.83],       // autumn: D A D, warm and open
      [73.42, 98.0, 130.81],        // winter: D G C, hollow
      [65.41, 98.0, 138.59],        // fog: C G C#, uneasy
      [61.74, 92.5, 123.47],        // cairn: B F# B, dark
    ][Math.max(0, Math.min(3, act - 1))];
    const now = this.ctx.currentTime;
    this.droneOsc.forEach((o, i) => o.frequency.linearRampToValueAtTime(chords[i], now + 3.2));
    this.droneFilter.frequency.linearRampToValueAtTime(ending ? 1400 : (act === 4 ? 260 : 380), now + 2.5);
  }

  update(dt, o = {}) {
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    const wind = o.wind ?? 0.5, gray = o.gray ?? 0.1, nearFire = o.nearFire ?? 0;
    this.windGain.gain.setTargetAtTime(this.windBase * (0.6 + wind * 1.15), now, 0.5);
    this.fireGain.gain.setTargetAtTime(nearFire * 0.15, now, 0.35);
    this.droneGain.gain.setTargetAtTime(this.ending ? 0.2 : (0.12 + gray * 0.08), now, 0.8);
    // sparse modal chimes / distant bells
    this.musicClock += dt;
    if (this.musicClock > this.nextChimeAt) {
      const scales = this.ending ? [293.66, 329.63, 369.99, 440.0, 587.33] : [
        [293.66, 329.63, 369.99, 440.0, 523.25],
        [261.63, 293.66, 349.23, 392.0, 466.16],
        [246.94, 277.18, 329.63, 369.99, 415.3],
        [233.08, 277.18, 311.13, 369.99, 466.16],
      ][Math.max(0, Math.min(3, this.act - 1))];
      const note = scales[(this.chimeStep * 2 + (this.chimeStep % 2)) % scales.length];
      this.chimeStep++;
      this._bell(note, 0.05 + Math.random() * 0.025, 5.5);
      if (Math.random() < 0.3 && !this.ending) this._bell(note * 1.5, 0.025, 4.0);
      this.nextChimeAt = this.musicClock + (this.ending ? 4.5 : 6.5 + Math.random() * 5.5);
    }
  }

  // ---------- low-level synths ----------
  _bell(freq, gain = 0.05, dur = 3.2, when = 0, type = 'sine') {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2.006;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + 0.018); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(gain * 0.28, t + 0.015); g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.55);
    o.connect(g); o2.connect(g2); g.connect(this.master); g2.connect(this.master);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  _noise({ gain = 0.1, dur = 0.2, type = 'bandpass', freq = 800, q = 0.9, slideTo = null, when = 0, attack = 0.008 }) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 2); src.stop(t + dur + 0.05);
  }

  _tone({ freq = 220, to = null, type = 'sine', gain = 0.1, dur = 0.25, when = 0, attack = 0.01 }) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  // ---------- game foley ----------
  ui() { this._tone({ freq: 520, to: 380, type: 'sine', gain: 0.045, dur: 0.09 }); }
  pickup() { this._bell(587.33, 0.055, 1.1); this._bell(880, 0.045, 1.4, 0.09); }
  quest() { [392, 493.88, 587.33, 783.99].forEach((f, i) => this._bell(f, 0.055, 2.6, i * 0.11)); }
  oath() { [293.66, 369.99, 440, 587.33, 739.99].forEach((f, i) => this._bell(f, 0.075, 3.8, i * 0.14)); this._noise({ gain: .06, dur: 1.4, freq: 400, slideTo: 2200, q: 0.6 }); }
  step(surface = 'grass') {
    const base = surface === 'ice' ? 1600 : surface === 'snow' ? 900 : surface === 'stone' ? 480 : 300;
    this._noise({ gain: surface === 'ice' ? 0.035 : 0.055, dur: surface === 'snow' ? 0.16 : 0.09, freq: base + Math.random() * 240, q: 0.8, type: 'lowpass' });
    if (surface !== 'ice') this._tone({ freq: 62 + Math.random() * 14, to: 42, type: 'sine', gain: 0.035, dur: 0.07 });
  }
  swing(combo = 0) { this._noise({ gain: 0.11, dur: 0.22, freq: 600 + combo * 130, slideTo: 1900 + combo * 200, q: 1.1 }); }
  hit(isCrit = false) {
    this._noise({ gain: 0.17, dur: 0.14, freq: 700, slideTo: 180, q: 0.7, type: 'lowpass' });
    this._tone({ freq: isCrit ? 150 : 105, to: 46, type: 'triangle', gain: 0.16, dur: 0.17 });
    if (isCrit) this._bell(1318.5, 0.04, 0.6);
  }
  block() {
    this._noise({ gain: 0.15, dur: 0.16, freq: 1700, q: 4, type: 'bandpass' });
    this._tone({ freq: 330, to: 260, type: 'square', gain: 0.05, dur: 0.12 });
    this._bell(740, 0.04, 0.8, 0, 'triangle');
  }
  hurt() { this._tone({ freq: 170, to: 72, type: 'sawtooth', gain: 0.09, dur: 0.26 }); this._noise({ gain: 0.12, dur: 0.2, freq: 380, type: 'lowpass' }); }
  dodge() { this._noise({ gain: 0.075, dur: 0.24, freq: 320, slideTo: 1300, q: 0.8 }); }
  wolf(howl = false) {
    if (howl) {
      this._tone({ freq: 290, to: 430, type: 'sawtooth', gain: 0.032, dur: 1.25, attack: 0.22 });
      this._tone({ freq: 435, to: 310, type: 'sine', gain: 0.05, dur: 1.45, attack: 0.25 });
    } else {
      this._tone({ freq: 78, to: 58, type: 'sawtooth', gain: 0.075, dur: 0.36 });
      this._noise({ gain: 0.07, dur: 0.34, freq: 190, q: 1.3 });
    }
  }
  grunt() { this._tone({ freq: 112, to: 80, type: 'sawtooth', gain: 0.055, dur: 0.22 }); this._noise({ gain: 0.055, dur: 0.18, freq: 420, type: 'lowpass' }); }
  swingBig() { this._noise({ gain: 0.13, dur: 0.3, freq: 280, slideTo: 900, q: 0.9 }); }
  tremor() { this._tone({ freq: 54, to: 34, type: 'sine', gain: 0.18, dur: 1.3, attack: 0.1 }); this._noise({ gain: 0.08, dur: 1.1, freq: 120, type: 'lowpass' }); }
  lit() {
    this._noise({ gain: 0.17, dur: 1.1, freq: 220, slideTo: 2400, q: 0.55, attack: 0.08 });
    [146.83, 220, 293.66, 369.99, 440, 587.33].forEach((f, i) => this._bell(f, 0.075, 5.0, 0.28 + i * 0.13));
    this._tone({ freq: 73.42, to: 146.83, type: 'sine', gain: 0.16, dur: 2.2, attack: 0.16 });
  }
  attune() { [246.94, 369.99, 493.88, 739.99].forEach((f, i) => this._bell(f, 0.05, 3.0, i * 0.12)); this._noise({ gain: .04, dur: 1.2, freq: 1400, q: 2.4 }); }
  seal() {
    this._tone({ freq: 61.74, to: 92.5, type: 'sine', gain: 0.24, dur: 5.5, attack: 0.8 });
    this._tone({ freq: 123.47, to: 185, type: 'triangle', gain: 0.12, dur: 5.0, attack: 1.0 });
    this._noise({ gain: 0.14, dur: 4.2, freq: 180, slideTo: 3200, q: 0.5, attack: 1.0 });
    [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => this._bell(f, 0.085, 6.0, 1.2 + i * 0.24));
  }
  death() { this._tone({ freq: 146.83, to: 55, type: 'sine', gain: 0.15, dur: 2.6, attack: 0.2 }); this._noise({ gain: 0.08, dur: 2.0, freq: 300, type: 'lowpass' }); }
  travel() { this._noise({ gain: 0.1, dur: 1.5, freq: 260, slideTo: 520, q: 0.7, attack: 0.3 }); this._bell(220, 0.04, 2.4); }
}
