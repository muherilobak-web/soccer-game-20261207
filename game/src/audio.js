// audio.js — Semua suara dibuat dari kode dengan gelombang suara peramban:
// peluit, tendangan, dentang tiang, sorak penonton, dan dengung tribun.
// Tidak ada berkas suara dari luar.

export function createAudio() {
  const engine = {
    ctx: null,
    master: null,
    crowdGain: null,
    muted: false,
    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return true;
      }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
        this.startCrowdBed();
        return true;
      } catch (e) {
        return false;
      }
    },
    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.value = m ? 0 : 0.5;
    },
    tone(freq, dur, type, vol, slideTo) {
      if (!this.ctx || this.muted) return;
      const t0 = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol || 0.3, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(this.master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    },
    noise(dur, vol, filterFreq, filterType) {
      if (!this.ctx || this.muted) return;
      const t0 = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType || 'bandpass';
      filter.frequency.value = filterFreq || 1200;
      filter.Q.value = 0.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol || 0.3, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter); filter.connect(g); g.connect(this.master);
      src.start(t0); src.stop(t0 + dur);
    },
    // Dengung tribun yang pelan dan terus-menerus.
    startCrowdBed() {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
      const src = this.ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      const g = this.ctx.createGain();
      g.gain.value = 0.035;
      src.connect(filter); filter.connect(g); g.connect(this.master);
      src.start();
      this.crowdGain = g;
    },
    kick(power) {
      this.tone(150, 0.12, 'sine', 0.5, 55);
      this.noise(0.08, 0.25, 900, 'lowpass');
    },
    post() {
      this.tone(1180, 0.35, 'triangle', 0.32, 1160);
      this.tone(1760, 0.28, 'sine', 0.18, 1740);
      this.tone(880, 0.4, 'sine', 0.14, 860);
    },
    whistle(long) {
      const d = long ? 1.4 : 0.45;
      this.tone(2350, d, 'square', 0.12);
      this.tone(2380, d, 'square', 0.08);
      if (long) {
        setTimeout(() => this.tone(2350, 0.5, 'square', 0.12), 500);
      }
    },
    cheer(big) {
      this.noise(big ? 2.2 : 1.1, big ? 0.5 : 0.3, 1000, 'bandpass');
      if (big) {
        this.tone(660, 0.5, 'sine', 0.1, 990);
        this.tone(880, 0.5, 'sine', 0.08, 1320);
      }
    },
    click() {
      this.tone(700, 0.06, 'sine', 0.2, 500);
    },
  };
  return engine;
}
