// Cybernetic Meadow: generated audio. Ambience (wind, rain, machine hum, creatures), a generative score
// quantised to the season's chord progression, and synthesised effects. Nothing is loaded from files.

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const PROG = {
  0: [[50, [0, 4, 7, 14]], [47, [0, 3, 7, 10]], [43, [0, 4, 7, 11]], [45, [0, 5, 7, 9]]],
  1: [[52, [0, 4, 7, 11]], [49, [0, 3, 7, 10]], [45, [0, 4, 7, 14]], [47, [0, 5, 7, 10]]],
  2: [[45, [0, 3, 7, 10]], [41, [0, 4, 7, 11]], [43, [0, 4, 7, 9]], [40, [0, 3, 7, 10]]],
  3: [[38, [0, 7, 14, 15]], [41, [0, 7, 12, 16]], [36, [0, 7, 14, 16]], [43, [0, 5, 7, 14]]],
};

export class Audio {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.8, music: 0.55, sfx: 0.75, amb: 0.7 };
    this.muted = false;
    this.state = { season: 0, wind: 0.2, rain: 0, daylight: 1, mut: 0, life: 0, mach: 0, fauna: {}, playing: false, title: true, storm: false };
    this.queue = [];
    this.lastSfx = {};
    this.chordIdx = 0;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    this.master.connect(comp).connect(ctx.destination);
    this.music = ctx.createGain(); this.sfxBus = ctx.createGain(); this.amb = ctx.createGain();
    this.music.connect(this.master); this.sfxBus.connect(this.master); this.amb.connect(this.master);
    // reverb
    this.verb = ctx.createConvolver();
    this.verb.buffer = this.impulse(3.2, 2.4);
    this.verbIn = ctx.createGain(); this.verbIn.gain.value = 0.6;
    this.verbIn.connect(this.verb).connect(this.master);
    // noise
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    // wind
    this.wind = this.loopNoise('bandpass', 380, 0.7, this.amb);
    this.windLfo = ctx.createOscillator(); this.windLfo.frequency.value = 0.07;
    const lg = ctx.createGain(); lg.gain.value = 220;
    this.windLfo.connect(lg).connect(this.wind.filter.frequency); this.windLfo.start();
    // rain
    this.rain = this.loopNoise('highpass', 1400, 0.4, this.amb);
    // machine hum
    this.hum = ctx.createGain(); this.hum.gain.value = 0; this.hum.connect(this.amb);
    for (const [f, g] of [[55, 0.6], [110, 0.3], [165.3, 0.12]]) { const o = ctx.createOscillator(); o.frequency.value = f; const gg = ctx.createGain(); gg.gain.value = g; o.connect(gg).connect(this.hum); o.start(); }
    // bee buzz
    this.buzz = ctx.createGain(); this.buzz.gain.value = 0;
    const bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 520; bf.Q.value = 3;
    this.buzz.connect(this.amb);
    bf.connect(this.buzz);
    for (const f of [196, 199.5]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(bf); o.start(); }
    // pad
    this.pad = ctx.createGain(); this.pad.gain.value = 0;
    this.padFilter = ctx.createBiquadFilter(); this.padFilter.type = 'lowpass'; this.padFilter.frequency.value = 900; this.padFilter.Q.value = 0.5;
    this.pad.connect(this.padFilter); this.padFilter.connect(this.music); this.padFilter.connect(this.verbIn);
    this.padVoices = [];
    for (let k = 0; k < 4; k++) {
      const g = ctx.createGain(); g.gain.value = 0.0; g.connect(this.pad);
      const oscs = [ctx.createOscillator(), ctx.createOscillator()];
      oscs[0].type = 'triangle'; oscs[1].type = 'sine'; oscs[1].detune.value = 7;
      oscs.forEach((o) => { o.connect(g); o.start(); });
      this.padVoices.push({ g, oscs });
    }
    this.applyVolumes();
    this.nextNote = ctx.currentTime + 0.2;
    this.beat = 0;
    this.timer = setInterval(() => this.schedule(), 40);
    this.setChord(0, true);
  }

  impulse(sec, decay) {
    const ctx = this.ctx, n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  loopNoise(type, freq, q, out) {
    const ctx = this.ctx, src = ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(out);
    src.start();
    return { src, filter, gain };
  }

  setVolumes(v) { Object.assign(this.vol, v); this.applyVolumes(); }
  setMuted(m) { this.muted = m; this.applyVolumes(); }
  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, t, 0.05);
    this.music.gain.setTargetAtTime(this.vol.music, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.vol.sfx, t, 0.05);
    this.amb.gain.setTargetAtTime(this.vol.amb, t, 0.05);
    this.verbIn.gain.setTargetAtTime(0.5 * Math.max(this.vol.music, 0.3), t, 0.05);
  }

  // called each frame by the game with a summary of the world
  update(st) {
    Object.assign(this.state, st);
    if (!this.ctx) return;
    const t = this.ctx.currentTime, S = this.state;
    this.wind.gain.gain.setTargetAtTime(0.015 + S.wind * (S.storm ? 0.14 : 0.07), t, 0.8);
    this.wind.filter.Q.value = 0.6 + S.wind;
    this.rain.gain.gain.setTargetAtTime(S.snow ? S.rain * 0.02 : Math.min(1, S.rain) * 0.09, t, 0.8);
    this.hum.gain.setTargetAtTime(S.title ? 0 : Math.min(0.045, S.mach * 0.0035), t, 1);
    const bees = (S.fauna && S.fauna.bee) || 0;
    this.buzz.gain.setTargetAtTime(S.daylight > 0.2 ? Math.min(0.012, bees * 0.0012) : 0, t, 1);
    const padLevel = S.title ? 0.06 : 0.035 + Math.min(0.03, S.mut * 0.0004);
    this.pad.gain.setTargetAtTime(padLevel, t, 2);
    this.padFilter.frequency.setTargetAtTime(500 + S.daylight * 700 + S.mut * 6, t, 2);
  }

  setChord(idx, immediate) {
    const prog = PROG[this.state.season] || PROG[0];
    const [root, iv] = prog[idx % prog.length];
    this.chord = { root, iv };
    const t = this.ctx.currentTime;
    this.padVoices.forEach((v, k) => {
      const m = root - 12 + iv[k] + (k >= 2 ? 0 : 12);
      v.oscs.forEach((o) => o.frequency.setTargetAtTime(mtof(m), t, immediate ? 0.01 : 1.2));
      v.g.gain.setTargetAtTime(k === 0 ? 0.5 : 0.35, t, 1.5);
    });
  }

  schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const S = this.state;
    const spb = 60 / (S.daylight > 0.3 ? 70 : 58);
    const eighth = spb / 2;
    while (this.nextNote < ctx.currentTime + 0.15) {
      const t = this.nextNote;
      const b = this.beat++;
      if (b % 16 === 0) { this.chordIdx = (this.chordIdx + 1) % 4; this.setChord(this.chordIdx); }
      // queued musical events land on the grid
      if (this.queue.length && b % 1 === 0) {
        const ev = this.queue.shift();
        this.playMotif(ev, t);
      } else {
        const activity = S.title ? 0.25 : 0.06 + (S.mut / 100) * 0.3;
        if (Math.random() < activity * (b % 2 === 0 ? 1 : 0.5)) {
          const machine = Math.random() < S.mach / Math.max(1, S.mach + S.life);
          const deg = this.chord.iv[Math.floor(Math.random() * this.chord.iv.length)];
          const oct = S.daylight > 0.3 ? 24 : 12;
          const m = this.chord.root + oct + deg + (Math.random() < 0.25 ? 12 : 0);
          if (machine && !S.title) this.blip(mtof(m), t, 0.035);
          else this.pluck(mtof(m), t, 0.05, 1.6);
        }
      }
      // creatures
      if (!S.title && S.playing) {
        if (S.daylight > 0.25 && (S.fauna.bird || 0) > 0 && Math.random() < 0.03 + S.fauna.bird * 0.008) this.chirp(t);
        if (S.daylight < 0.1 && (S.fauna.frog || 0) > 0 && Math.random() < 0.04 + S.fauna.frog * 0.01) this.croak(t);
        if (S.daylight < 0.1 && (S.season === 1 || S.season === 2) && S.life > 20 && Math.random() < 0.05) this.cricket(t);
      }
      this.nextNote += eighth;
    }
  }

  // ---------------------------------------------------------------- voices
  env(g, t, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  pluck(f, t, vol = 0.06, dec = 1.2, bus) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'sine'; o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f * 2.003;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    lp.type = 'lowpass'; lp.frequency.value = 2600;
    o.connect(g); o2.connect(g2).connect(g); g.connect(lp);
    lp.connect(bus || this.music); lp.connect(this.verbIn);
    this.env(g, t, 0.006, vol, dec);
    o.start(t); o2.start(t); o.stop(t + dec + 0.1); o2.stop(t + dec + 0.1);
  }
  blip(f, t, vol = 0.03) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = 'square'; o.frequency.value = f;
    lp.type = 'lowpass'; lp.frequency.value = 1300; lp.Q.value = 5;
    o.connect(lp).connect(g); g.connect(this.music); g.connect(this.verbIn);
    this.env(g, t, 0.004, vol, 0.28);
    o.start(t); o.stop(t + 0.4);
  }
  bell(f, t, vol = 0.06, dec = 2.5, bus) {
    const ctx = this.ctx;
    for (const [r, a] of [[1, 1], [2.76, 0.4], [5.4, 0.18], [0.5, 0.3]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * r;
      o.connect(g); g.connect(bus || this.sfxBus); g.connect(this.verbIn);
      this.env(g, t, 0.004, vol * a, dec / Math.sqrt(r));
      o.start(t); o.stop(t + dec + 0.2);
    }
  }
  noiseHit(t, type, freq, q, vol, dec, sweepTo, bus) {
    const ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noiseBuf;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dec);
    src.connect(f).connect(g); g.connect(bus || this.sfxBus);
    this.env(g, t, 0.005, vol, dec);
    src.start(t, Math.random() * 1.5); src.stop(t + dec + 0.1);
  }
  chirp(t) {
    const ctx = this.ctx, n = 2 + Math.floor(Math.random() * 3), base = 2600 + Math.random() * 900;
    for (let k = 0; k < n; k++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), tt = t + k * 0.11;
      o.frequency.setValueAtTime(base, tt); o.frequency.exponentialRampToValueAtTime(base * 1.45, tt + 0.07);
      o.connect(g); g.connect(this.amb); g.connect(this.verbIn);
      this.env(g, tt, 0.005, 0.012, 0.07);
      o.start(tt); o.stop(tt + 0.12);
    }
  }
  croak(t) {
    const ctx = this.ctx, o = ctx.createOscillator(), am = ctx.createOscillator(), amg = ctx.createGain(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
    o.type = 'square'; o.frequency.value = 140 + Math.random() * 60;
    am.frequency.value = 28; amg.gain.value = 0.5;
    bp.type = 'bandpass'; bp.frequency.value = 650; bp.Q.value = 4;
    am.connect(amg).connect(g.gain);
    o.connect(bp).connect(g); g.connect(this.amb);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.03, t + 0.03); g.gain.linearRampToValueAtTime(0.0001, t + 0.3);
    o.start(t); am.start(t); o.stop(t + 0.35); am.stop(t + 0.35);
  }
  cricket(t) {
    const ctx = this.ctx;
    for (let k = 0; k < 3; k++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), tt = t + k * 0.06;
      o.frequency.value = 4300; o.connect(g); g.connect(this.amb);
      this.env(g, tt, 0.003, 0.006, 0.03);
      o.start(tt); o.stop(tt + 0.05);
    }
  }

  // ---------------------------------------------------------------- events from the game
  note(kind) { if (this.ctx && this.queue.length < 6) this.queue.push(kind); }
  playMotif(kind, t) {
    const c = this.chord, r = c.root + 24;
    const tone = (k) => mtof(r + c.iv[k % c.iv.length] + (k >= c.iv.length ? 12 : 0));
    switch (kind) {
      case 'mature': this.pluck(tone(Math.floor(Math.random() * 4)), t, 0.04, 1.4); break;
      case 'sprout': this.pluck(tone(Math.floor(Math.random() * 4)) * 2, t, 0.025, 0.8); break;
      case 'harvest': this.blip(tone(0), t, 0.02); break;
      case 'species': [0, 2, 4, 5].forEach((k, j) => this.pluck(tone(k), t + j * 0.14, 0.06, 2)); break;
      default: this.pluck(tone(1), t, 0.04, 1.2);
    }
  }

  sfx(name, opt = {}) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const gap = { hover: 0.04, click: 0.03, harvest: 0.25, plant: 0.06, sprout: 0.2, invalid: 0.15, place: 0.05 }[name] || 0;
    if (gap && this.lastSfx[name] && now - this.lastSfx[name] < gap) return;
    this.lastSfx[name] = now;
    const t = now + 0.005;
    const c = this.chord || { root: 50, iv: [0, 4, 7, 11] };
    const tone = (k, o = 24) => mtof(c.root + o + c.iv[k % c.iv.length]);
    switch (name) {
      case 'hover': { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = 2200; o.connect(g).connect(this.sfxBus); this.env(g, t, 0.002, 0.008, 0.03); o.start(t); o.stop(t + 0.05); break; }
      case 'click': { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = 1400; o.type = 'triangle'; o.connect(g).connect(this.sfxBus); this.env(g, t, 0.002, 0.03, 0.05); o.start(t); o.stop(t + 0.08); break; }
      case 'place': {
        const o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.18);
        o.connect(g).connect(this.sfxBus); this.env(g, t, 0.003, 0.22, 0.22); o.start(t); o.stop(t + 0.3);
        this.noiseHit(t, 'highpass', 2500, 0.7, 0.05, 0.05);
        this.pluck(tone(0), t + 0.04, 0.05, 1.0, this.sfxBus);
        break;
      }
      case 'plant': this.pluck(tone(Math.floor(Math.random() * 4), 36), t, 0.05, 0.9, this.sfxBus); this.noiseHit(t, 'bandpass', 1800, 2, 0.02, 0.08); break;
      case 'struct': this.noiseHit(t, 'bandpass', 260, 3, 0.12, 0.45, 1300); break;
      case 'structDone': [0, 1, 2].forEach((k, j) => this.bell(tone(k), t + j * 0.05, 0.03, 1.6)); break;
      case 'invalid': { const o = this.ctx.createOscillator(), g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter(); o.type = 'square'; o.frequency.value = 98; lp.type = 'lowpass'; lp.frequency.value = 600; o.connect(lp).connect(g).connect(this.sfxBus); this.env(g, t, 0.004, 0.05, 0.14); o.start(t); o.stop(t + 0.2); break; }
      case 'remove': [3, 1, 0].forEach((k, j) => this.pluck(tone(k), t + j * 0.07, 0.04, 0.6, this.sfxBus)); this.noiseHit(t, 'lowpass', 900, 0.7, 0.08, 0.25); break;
      case 'research': [0, 1, 2, 3, 4].forEach((k, j) => this.pluck(tone(k, 24 + (j > 3 ? 12 : 0)), t + j * 0.08, 0.06, 1.6, this.sfxBus)); this.bell(tone(0, 36), t + 0.4, 0.05, 3); break;
      case 'objective': [0, 2, 4].forEach((k, j) => this.bell(tone(k, 36), t + j * 0.09, 0.05, 2.4)); break;
      case 'season': this.bell(mtof(c.root + 12), t, 0.12, 6); this.bell(mtof(c.root + 19), t + 0.2, 0.06, 5); break;
      case 'species': [0, 2, 1, 3].forEach((k, j) => this.pluck(tone(k, 36), t + j * 0.12, 0.06, 2.2, this.sfxBus)); break;
      case 'attune': { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.setValueAtTime(tone(0), t); o.frequency.exponentialRampToValueAtTime(tone(0) * 2, t + 0.5); o.connect(g); g.connect(this.sfxBus); g.connect(this.verbIn); this.env(g, t, 0.02, 0.04, 0.8); o.start(t); o.stop(t + 0.9); break; }
      case 'thunder': this.noiseHit(t, 'lowpass', opt.near ? 900 : 380, 0.5, opt.near ? 0.5 : 0.28, opt.near ? 2.8 : 3.4, 60); break;
      case 'harvest': this.noiseHit(t, 'highpass', 3200, 0.8, 0.018, 0.05); break;
      case 'repair': for (let k = 0; k < 4; k++) this.noiseHit(t + k * 0.07, 'bandpass', 2400, 4, 0.06, 0.04); break;
      case 'brownout': { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.6); const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; o.connect(lp).connect(g).connect(this.sfxBus); this.env(g, t, 0.01, 0.04, 0.6); o.start(t); o.stop(t + 0.7); break; }
      case 'open': this.pluck(tone(2, 36), t, 0.03, 0.4, this.sfxBus); break;
      case 'close': this.pluck(tone(0, 36), t, 0.025, 0.3, this.sfxBus); break;
      case 'ending': [0, 1, 2, 3].forEach((k, j) => { this.bell(tone(k, 24), t + j * 0.35, 0.06, 6); this.pluck(tone(k, 36), t + j * 0.35, 0.05, 3, this.sfxBus); }); break;
      case 'warn': this.bell(mtof(c.root + 30), t, 0.05, 1.2); break;
      case 'survey': { const o = this.ctx.createOscillator(), g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(c.root - 12), t); o.frequency.linearRampToValueAtTime(mtof(c.root - 11), t + 1.2); lp.type = 'lowpass'; lp.frequency.value = 500; o.connect(lp).connect(g); g.connect(this.sfxBus); g.connect(this.verbIn); this.env(g, t, 0.05, 0.09, 1.6); o.start(t); o.stop(t + 1.8); this.bell(mtof(c.root + 6), t + 0.1, 0.05, 2.5); break; }
      case 'decoded': [0, 2, 4, 5, 7].forEach((k, j) => this.pluck(tone(k % 4, 36 + (k > 3 ? 12 : 0)), t + j * 0.07, 0.06, 2, this.sfxBus)); this.bell(tone(0, 48), t + 0.4, 0.04, 3); break;
      case 'captured': [2, 1, 0].forEach((k, j) => this.blip(tone(k, 12), t + j * 0.09, 0.03)); break;
      case 'note': this.bell(tone(2, 36), t, 0.04, 1.8); this.pluck(tone(0, 48), t + 0.12, 0.03, 1.2, this.sfxBus); break;
      case 'pond': this.noiseHit(t, 'lowpass', 500, 1, 0.2, 0.5, 120); this.noiseHit(t + 0.2, 'bandpass', 900, 5, 0.04, 0.6, 2400); break;
    }
  }
}
