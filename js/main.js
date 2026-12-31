// Cybernetic Meadow: boot, game loop, saves, settings, title-screen showcase.
import { Sim } from './sim.js';
import { Renderer } from './render.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { STEP, DAY_LEN, ITEMS, CATS, FAUNA_IDS, SEASONS, DAYS_PER_SEASON, DIFFICULTY, RESEARCH } from './data.js';

const SETTINGS_KEY = 'cm.settings';
const SAVE_PREFIX = 'cm.save.';
const SLOTS = [['auto', 'Autosave'], ['1', 'Slot 1'], ['2', 'Slot 2'], ['3', 'Slot 3']];
const DEFAULTS = { master: 0.8, music: 0.55, sfx: 0.75, amb: 0.7, quality: 'high', uiScale: 1, reduceMotion: false, hints: true, autosave: true, muted: false };
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch { /* storage unavailable */ } },
};

class Game {
  constructor() {
    let saved = {};
    try { saved = JSON.parse(store.get(SETTINGS_KEY) || '{}') || {}; } catch { saved = {}; }
    this.settings = { ...DEFAULTS, ...saved };
    this.audio = new Audio();
    this.renderer = new Renderer(document.getElementById('gl'), document.getElementById('floats'));
    this.renderer.onThunder = (near) => this.audio.sfx('thunder', { near });
    this.ui = new UI(this);
    this.mode = 'title';
    this.paused = false;
    this.speed = 1;
    this.acc = 0;
    this.sim = null;
    this.last = performance.now();
    this.perf = { t: 0, frames: 0, checked: false };
    this.errors = 0;
  }

  boot() {
    this.showcase = makeShowcase();
    this.renderer.setSim(this.showcase);
    const ids = [...CATS.flatMap((c) => c.items).filter((id) => !['inspect', 'recycle'].includes(id)), 'beacon', 'relay', ...FAUNA_IDS];
    const thumbs = this.renderer.makeThumbs(ids);
    this.ui.init(thumbs);
    this.applySettings(false);
    this.toTitle();
    requestAnimationFrame((t) => this.frame(t));
    setTimeout(() => document.getElementById('loading').classList.add('done'), 150);
    document.addEventListener('visibilitychange', () => {
      if (!this.audio.ctx) return;
      if (document.hidden) this.audio.ctx.suspend(); else this.audio.ctx.resume();
    });
    window.addEventListener('beforeunload', () => this.autosave());
    window.addEventListener('resize', () => this.applyZoom());
  }

  // ---------------------------------------------------------------- settings
  applySettings(persist = true) {
    const S = this.settings;
    this.audio.setVolumes({ master: S.master, music: S.music, sfx: S.sfx, amb: S.amb });
    this.audio.setMuted(S.muted);
    if (this.renderer.quality !== S.quality) this.renderer.setQuality(S.quality);
    this.renderer.reduceMotion = !!S.reduceMotion;
    this.applyZoom();
    if (persist) this.saveSettings();
  }
  // interface scale = user setting × fit to the window (the HUD is laid out for about 1440×860)
  applyZoom() {
    const fit = Math.max(0.55, Math.min(1, window.innerWidth / 1440, window.innerHeight / 860));
    this.zoom = (this.settings.uiScale || 1) * fit;
    document.documentElement.style.setProperty('--zoom', this.zoom.toFixed(3));
  }
  saveSettings() { store.set(SETTINGS_KEY, JSON.stringify(this.settings)); }

  // ---------------------------------------------------------------- flow
  toTitle() {
    this.mode = 'title';
    this.sim = null;
    this.renderer.setSim(this.showcase);
    this.renderer.mode = 'title';
    this.renderer.ctl.autoRotate = true;
    this.renderer.ctl.autoRotateSpeed = 0.25;
    this.renderer.cam.position.set(13, 9, 15);
    this.renderer.ctl.target.set(-2.5, 0.4, 0);
    this.ui.showTitle();
  }
  quitToTitle() { this.autosave(); this.ui.closeAll(); this.toTitle(); }

  newGame({ difficulty = 'standard', tutorial = true } = {}) {
    const sim = Sim.create({ difficulty });
    if (!tutorial) sim.s.tut.done = true;
    this.start(sim);
    this.ui.banner('Year 1', 'Spring');
    this.audio.sfx('season');
  }
  start(sim) {
    this.ui.closeAll();
    this.sim = sim;
    this.renderer.setSim(sim);
    this.renderer.mode = 'play';
    this.renderer.ctl.autoRotate = false;
    this.renderer.resetCamera();
    this.ui.bindSim(sim);
    this.ui.showHUD();
    this.mode = 'play';
    this.paused = false;
    this.speed = 1;
    this.acc = 0;
    this.perf = { t: 0, frames: 0, checked: false };
  }

  setSpeed(n) { this.speed = n; this.paused = false; }
  togglePause() { this.paused = !this.paused; this.audio.sfx('click'); }

  // ---------------------------------------------------------------- saves
  slotKey(k) { return SAVE_PREFIX + k; }
  readSlot(k) {
    const raw = store.get(this.slotKey(k));
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }
  listSlots() { return SLOTS.map(([key, name]) => ({ key, name, meta: this.readSlot(key)?.meta || null })); }
  latestSave() {
    let best = null;
    for (const sl of this.listSlots()) if (sl.meta && (!best || sl.meta.at > best.meta.at)) best = sl;
    return best ? { key: best.key, label: `${best.name} · ${best.meta.label}` } : null;
  }
  saveSlot(key) {
    if (!this.sim) return false;
    const s = this.sim.s;
    const meta = { at: Date.now(), label: `Year ${s.year} · ${SEASONS[s.season].name} day ${(s.day % DAYS_PER_SEASON) + 1}`, mut: Math.round(s.mut), diff: DIFFICULTY[s.difficulty].name };
    const ok = store.set(this.slotKey(key), JSON.stringify({ meta, data: s }));
    if (!ok) this.ui.toast({ kind: 'bad', icon: 'alert', title: 'Could not save', text: 'Browser storage is unavailable or full.' });
    return ok;
  }
  autosave() { if (this.mode === 'play' && this.sim && this.settings.autosave) this.saveSlot('auto'); }
  loadSlot(key) {
    const rec = this.readSlot(key);
    if (!rec) { this.ui.toast({ kind: 'bad', icon: 'alert', title: 'Save not found' }); return; }
    try {
      const sim = Sim.load(rec.data);
      this.start(sim);
      this.ui.toast({ kind: 'good', icon: 'save', title: 'Loaded', text: rec.meta.label, ttl: 3000 });
    } catch (e) {
      console.warn(e);
      this.ui.toast({ kind: 'bad', icon: 'alert', title: 'Could not load this save', text: String(e.message || e) });
    }
  }
  deleteSlot(key) { store.del(this.slotKey(key)); }

  // ---------------------------------------------------------------- loop
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    try {
      let sim = this.sim;
      if (this.mode === 'play' && sim) {
        if (!this.paused && !this.ui.modalOpen()) {
          this.acc += dt * this.speed;
          let n = 0;
          while (this.acc >= STEP && n < 32) { sim.step(STEP); this.acc -= STEP; n++; }
          if (n >= 32) this.acc = 0;
        }
        this.checkPerf(dt);
      } else {
        sim = this.showcase;
        const s = sim.s;
        s.tod = 0.655 + Math.sin(now / 40000) * 0.02;
        sim.computeEnv();
      }
      this.renderer.update(dt, sim.env);
      this.ui.frame(dt);
      const c = sim.counts;
      this.audio.update({
        season: sim.s.season, wind: sim.env.wind || 0.2, rain: sim.env.rain || 0, snow: !!sim.env.snow, storm: !!sim.env.storm, daylight: sim.env.daylight || 0,
        mut: sim.s.mut || 0, life: c.living || 0, mach: c.machinesOn || 0, fauna: c.fauna || {}, playing: this.mode === 'play' && !this.paused, title: this.mode !== 'play',
      });
    } catch (e) {
      if (this.errors++ < 3) console.error(e);
    }
  }

  checkPerf(dt) {
    const p = this.perf;
    if (p.checked) return;
    p.t += dt; p.frames++;
    if (p.t > 8) {
      p.checked = true;
      const fps = p.frames / p.t;
      if (fps < 28 && this.settings.quality === 'high') {
        this.settings.quality = 'medium';
        this.applySettings();
        this.ui.toast({ kind: 'info', icon: 'alert', title: 'Graphics set to Medium', text: `The game was running at ${Math.round(fps)} fps. Change this in Settings.` });
      }
    }
  }
}

// ---------------------------------------------------------------- title-screen showcase: a grown meadow, built directly
function makeShowcase() {
  const sim = Sim.create({ seed: 20261113 });
  const s = sim.s;
  s.radius = 6;
  for (const r of RESEARCH) s.research[r.id] = true;
  s.res = { energy: 1e6, biomass: 1e6, resin: 1e6, signal: 1e6 };
  s.cap = 1e6;
  s.time = DAY_LEN * 8.65; s.day = 8; s.season = 1; s.tod = 0.65;
  s.weather.cur = 'clear'; s.weather.mix = { cloud: 0.15, rain: 0, fog: 0.15, wind: 0.35, temp: 0.05 };
  for (const c of s.cells) {
    if (c.ring > 6) continue;
    c.moist = 0.55; c.fert = 0.5; c.tox = 0.08; c.stri = c.ring >= 5 ? 0.7 : 0.05;
    if (c.base === 'rubble') c.base = 'soil';
  }
  const at = (q, r) => sim.cellAt(q, r)?.i;
  const put = (id, q, r) => { const i = at(q, r); if (i !== undefined) sim.place(id, i); };
  put('pond', 2, -3); put('pond', 3, -3); put('pond', 3, -4);
  put('secretor', -2, 2);
  put('tower', -3, 1); put('lattice', 0, 2); put('lattice', 1, 2); put('lattice', -1, 3); put('shell', 4, -1); put('gutter', 1, -2); put('gutter', 2, -2);
  put('membrane', 1, -1); put('membrane', -2, 0); put('membrane', 0, -3); put('condenser', 0, 0); put('sensor', -1, 1); put('sensor', 2, 1);
  put('grazer', 3, 0); put('spire', -4, 3); put('hive', 1, 3); put('digester', -3, -1); put('battery', -4, 0); put('scrubber', 4, -3);
  for (const [q, r] of [[-1, -3], [-2, -2], [4, 1], [-5, 4], [2, 3], [-3, 4], [5, -2]]) put('birch', q, r);
  for (const [q, r] of [[0, 2], [1, 2], [-1, 3], [-2, 3], [0, 3]]) { const c = sim.cellAt(q, r); if (c && !c.plant) put('fern', q, r); }
  for (const [q, r] of [[2, -4], [4, -4], [1, -3], [4, -3 + 1]]) put('reed', q, r);
  for (const c of s.cells) {
    if (c.ring > 6 || c.mach || c.plant || c.base === 'pond') continue;
    if (c.base === 'rock') { put(Math.random() < 0.5 ? 'lichen' : 'moss', c.q, c.r); continue; }
    const r = (Math.sin(c.q * 12.9898 + c.r * 78.233) * 43758.5453) % 1;
    const v = Math.abs(r);
    put(v < 0.5 ? 'clover' : v < 0.72 ? 'flower' : v < 0.8 ? 'moss' : 'clover', c.q, c.r);
    if (!c.plant) c.plant = { type: 'grass', g: 1, hp: 0.95, age: 0 };
  }
  const bc = sim.cellAt(-5, 1) || sim.cellAt(-4, 1);
  if (bc) { bc.plant = null; const bm = sim.addBeacon(bc.i); bm.dec = 0.4; }
  for (const c of s.cells) {
    if (c.plant) { c.plant.g = 1; c.plant.hp = 0.95; }
    if (c.struct) c.struct.b = 1;
  }
  for (const m of s.machines) { m.lvl = 2; m.xp = 3; m.active = true; m.pow = true; m.work = 1; m.out = 1; m.hasTarget = true; }
  Object.assign(s.fauna.bee, { pop: 6 }); Object.assign(s.fauna.hare, { pop: 4 }); Object.assign(s.fauna.bird, { pop: 5 });
  Object.assign(s.fauna.deer, { pop: 2 }); Object.assign(s.fauna.fox, { pop: 1 }); Object.assign(s.fauna.frog, { pop: 3 });
  sim.recomputeFields();
  sim.recount();
  sim.computeEnv();
  s.mut = 82;
  return sim;
}

const game = new Game();
window.__game = game;
game.boot();
