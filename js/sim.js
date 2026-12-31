// Cybernetic Meadow: simulation. Pure logic, no DOM or WebGL, so it also runs headless in Node.
import {
  DAY_LEN, DAYS_PER_SEASON, MAX_R, START_R, SEASONS, WEATHER, WEATHER_TABLE, DIFFICULTY, ITEMS, PLANT_IDS,
  FAUNA, FAUNA_IDS, RESEARCH, RESEARCH_BY_ID, SEASON_OBJECTIVES, SPECIES_TOTAL, LEXICON, COMPLEXITY, TIER_LEVEL,
} from './data.js';

export const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const SQ3 = Math.sqrt(3);
export const hexToXZ = (q, r) => [SQ3 * (q + r / 2), 1.5 * r];
export const hexDist = (q1, r1, q2, r2) => (Math.abs(q1 - q2) + Math.abs(q1 + r1 - q2 - r2) + Math.abs(r1 - r2)) / 2;
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const FALL = [1, 0.65, 0.35, 0.2];
export const BANDS = [[0.35, 0.75], [0.15, 1.01], [0.5, 1.01], [0.7, 1.01]];
export const HOME_NAMES = ['Water', 'Energy', 'Soil', 'Quiet'];
export const BIOMASS_CAP = 300;

// ---------------------------------------------------------------- noise (terrain only)
function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
function vnoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, seed) => 0.6 * vnoise(x, y, seed) + 0.3 * vnoise(x * 2.1, y * 2.1, seed + 7) + 0.1 * vnoise(x * 4.3, y * 4.3, seed + 13);

// ---------------------------------------------------------------- new state
export function makeState({ seed = (Math.random() * 1e9) | 0, difficulty = 'standard' } = {}) {
  const D = DIFFICULTY[difficulty] || DIFFICULTY.standard;
  const cells = [];
  for (let q = -MAX_R; q <= MAX_R; q++) {
    for (let r = Math.max(-MAX_R, -q - MAX_R); r <= Math.min(MAX_R, -q + MAX_R); r++) {
      const ring = hexDist(0, 0, q, r);
      const [x, z] = hexToXZ(q, r);
      const n1 = fbm(x * 0.22 + 3.1, z * 0.22 - 1.7, seed);
      const n2 = fbm(x * 0.33 - 7, z * 0.33 + 2, seed + 11);
      const n3 = fbm(x * 0.17 + 5, z * 0.17 + 9, seed + 23);
      const base = ring >= 2 && n2 > 0.64 ? 'rock' : 'rubble';
      const bench = ring >= 5 ? Math.min(4, Math.floor((ring - 3) / 2)) : 0;
      const h = 0.05 + (n1 - 0.5) * 0.2 + bench * 0.34 + (base === 'rock' ? 0.14 : 0);
      cells.push({
        i: cells.length, q, r, ring, x, z, h, base,
        moist: 0.15 + (n2 - 0.5) * 0.1,
        fert: 0.03 + n1 * 0.1,
        tox: Math.min(0.92, Math.max(0.18, 0.3 + (n3 - 0.5) * 0.32 + ring * 0.03 + bench * 0.08)),
        stri: Math.min(0.95, Math.max(0.2, 0.4 + (n1 - 0.5) * 0.25 + bench * 0.15 + (ring <= 1 ? -0.05 : 0))),
        shade: 0, noise: 0, tend: 0, warm: 0, plant: null, mach: 0, struct: null,
      });
    }
  }
  // a damp hollow (an old seep) three tiles out
  const d = DIRS[Math.abs(seed) % 6];
  const hq = d[0] * 3, hr = d[1] * 3;
  for (const c of cells) {
    const dd = hexDist(c.q, c.r, hq, hr);
    if (dd <= 1) {
      c.base = 'rubble'; c.moist = dd === 0 ? 0.55 : 0.42; c.fert += 0.1; c.tox = Math.max(0.15, c.tox - 0.12); c.h -= 0.07; c.stri = 0.22;
    }
  }
  const startWeather = ['clear', 'overcast', 'rain', 'fog'];
  return {
    v: 2, seed, rng: (seed ^ 0x9e3779b9) | 0, difficulty,
    time: DAY_LEN * 0.27, day: 0, tod: 0.27, season: 0, year: 1,
    radius: START_R,
    res: { energy: Math.round(70 * D.start), biomass: Math.round(30 * D.start), resin: Math.round(95 * D.start), signal: 0 },
    cx: { level: 1 },
    cap: 120,
    cells, machines: [], nextId: 1,
    research: { base: true },
    fauna: Object.fromEntries(FAUNA_IDS.map((id) => [id, { pop: 0, cap: 0, seen: false, t: 0 }])),
    weather: { cur: 'clear', queue: startWeather.slice(1), slotT: 0, mix: { cloud: 0.05, rain: 0, fog: 0, wind: 0.25, temp: 0.05 } },
    obj: { done: {}, failed: {}, seasons: [] },
    home: { v: [0, 0, 0, 0], inBand: [false, false, false, false], inBandCount: 0 },
    mut: 0, mutPeak: 0, autoT: 0,
    stats: {
      placed: 0, planted: 0, built: 0, harvested: 0, signalTotal: 0, deaths: 0, frostDeaths: 0, frostSeason: 0,
      playTime: 0, mutDays: [], seasonMut: [0, 0], lastSeasonMut: 0, speciesPeak: 0,
    },
    endings: [], endless: false,
    royal: { pressure: 1.5, nextT: DAY_LEN * 3.5, decoded: 0, surveys: 0 },
    words: {}, poems: [], verse: [], notes: {}, flags: {},
    tut: { step: 0, done: false, skipped: false },
  };
}

function emptyCounts() {
  return {
    living: 0, plants: {}, mature: {}, machines: {}, machinesOn: 0, structs: {}, structsBuilt: 0, blueprints: 0, ponds: 0,
    birchYoung: 0, noiseLiving: 0, food: 0, species: 0, faunaSpecies: 0, fauna: {}, faunaTotal: 0, attuned1: 0, attuned2: 0,
    totalMach: 0, perches: 0, land: 0, night: false, tendedLiving: 0, coupledMach: 0, coupling: 0, coverage: 0,
    beacons: 0, relays: 0, striLiving: 0, striAvg: 0, smoothShare: 0, royalMach: 0, nomadMach: 0,
    soilTiles: 0, plantSpecies: 0, archBuilt: 0, nomad3: 0,
  };
}

// ---------------------------------------------------------------- Sim
export class Sim {
  constructor(state) {
    this.s = state;
    this.handlers = {};
    this.env = {};
    this.counts = emptyCounts();
    this.slowAcc = 0;
    this.rate = { energy: 0, biomass: 0, resin: 0, signal: 0 };
    this.spent = { energy: 0, biomass: 0, resin: 0, signal: 0 };
    this.lastRes = { ...state.res };
    this.brownout = false;
    this.brownoutT = 0;
    this.pollination = 0;
    this.hintT = {};
    this.buildCaches();
    this.computeEnv();
    this.recomputeFields();
    this.recount();
    this.computeHome();
  }

  static create(opts) { return new Sim(makeState(opts)); }
  static load(json) {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    if (!s || !Array.isArray(s.cells)) throw new Error('Unrecognised save');
    if (s.v !== 2) throw new Error('This save is from an earlier version of the game (smaller map). Start a new protocol.');
    const fresh = makeState({ seed: s.seed, difficulty: s.difficulty });
    for (const k of Object.keys(fresh)) if (s[k] === undefined) s[k] = fresh[k];
    for (const k of Object.keys(fresh.stats)) if (s.stats[k] === undefined) s.stats[k] = fresh.stats[k];
    s.cells.forEach((c, i) => { if (c.stri === undefined) c.stri = fresh.cells[i] ? fresh.cells[i].stri : 0.4; });
    return new Sim(s);
  }
  serialize() { return JSON.stringify(this.s); }

  on(ev, fn) { (this.handlers[ev] ||= []).push(fn); return this; }
  emit(ev, d) { const hs = this.handlers[ev]; if (hs) for (const f of hs) f(d); }

  rand() {
    const s = this.s;
    s.rng = (s.rng + 0x6d2b79f5) | 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  pick(arr) { return arr[Math.floor(this.rand() * arr.length)]; }

  buildCaches() {
    const cells = this.s.cells;
    this.byKey = new Map(cells.map((c) => [c.q + ',' + c.r, c.i]));
    this.nbr = cells.map((c) => DIRS.map(([dq, dr]) => this.byKey.get(c.q + dq + ',' + (c.r + dr))).filter((v) => v !== undefined));
    this.rangeCache = new Map();
    this.machById = new Map(this.s.machines.map((m) => [m.id, m]));
  }
  within(i, R) {
    const key = i * 16 + R;
    let out = this.rangeCache.get(key);
    if (out) return out;
    out = [];
    const c = this.s.cells[i];
    for (let dq = -R; dq <= R; dq++) {
      for (let dr = Math.max(-R, -dq - R); dr <= Math.min(R, -dq + R); dr++) {
        const j = this.byKey.get(c.q + dq + ',' + (c.r + dr));
        if (j !== undefined) out.push({ i: j, d: hexDist(0, 0, dq, dr) });
      }
    }
    this.rangeCache.set(key, out);
    return out;
  }
  cellAt(q, r) { const i = this.byKey.get(q + ',' + r); return i === undefined ? null : this.s.cells[i]; }
  unlocked(c) { return c.ring <= this.s.radius; }
  has(id) { return !!this.s.research[id]; }
  get D() { return DIFFICULTY[this.s.difficulty] || DIFFICULTY.standard; }
  machineAt(i) { const c = this.s.cells[i]; return c && c.mach ? this.machById.get(c.mach) : null; }
  isUnlocked(itemId) { const d = ITEMS[itemId]; return !d.unlock || this.has(d.unlock); }
  // royal machines run a fixed program at +30%; decoding costs output at level I and returns it by level III
  eff(m) { return (m.dmg ? 0.4 : 1) * [1.3, 1.1, 1.25, 1.4][m.lvl || 0]; }
  noiseMul(m) { return [1.3, 0.85, 0.65, 0.45][m.lvl || 0]; }
  isRoyal(m) { return m.type === 'beacon'; }
  researchCost(r) { return Math.round(r.cost * this.D.research); }

  // ---------------------------------------------------------------- time
  step(dt) {
    const s = this.s;
    s.time += dt;
    s.stats.playTime += dt;
    const day = Math.floor(s.time / DAY_LEN);
    s.tod = (s.time % DAY_LEN) / DAY_LEN;
    if (day !== s.day) { s.day = day; this.onNewDay(); }
    this.updateWeather(dt);
    this.computeEnv();
    this.updateMachines(dt);
    this.updateFields(dt);
    this.updatePlants(dt);
    this.slowAcc += dt;
    while (this.slowAcc >= 1) { this.slowAcc -= 1; this.slowTick(); }
  }

  seasonAt(time) { return Math.floor(time / DAY_LEN / DAYS_PER_SEASON) % 4; }

  computeEnv() {
    const s = this.s, se = SEASONS[s.season], W = WEATHER[s.weather.cur], mx = s.weather.mix, e = this.env;
    const rise = 0.5 - se.dayFrac / 2;
    const u = (s.tod - rise) / se.dayFrac;
    const day = u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
    e.daylight = day;
    e.night = day <= 0.02;
    e.sun = day * se.sun * (1 - 0.75 * mx.cloud);
    e.temp = se.temp + mx.temp + (day - 0.4) * 0.12;
    e.frost = (!!W.frost && day < 0.3) || e.temp < 0.02;
    e.evap = se.evap * (W.evap || 1) * this.D.evap;
    e.rain = mx.rain; e.snow = !!W.snow; e.fog = mx.fog; e.wind = mx.wind; e.cloud = mx.cloud;
    e.growth = se.growth * this.D.growth;
    e.storm = !!W.storm;
    e.weather = s.weather.cur;
    // Gaian regulation: living cover and variety soften heat and frost and recycle rain (Daisyworld research doubles it)
    const c = this.counts || {};
    const g = Math.min(1, (c.coverage || 0) * (0.5 + 0.5 * Math.min(1, (c.species || 0) / 10))) * (this.has('daisyworld') ? 1 : 0.5);
    this.gaia = g;
    if (e.evap > 1) e.evap = 1 + (e.evap - 1) * (1 - 0.6 * g);
    e.evap *= 1 - 0.15 * g;
    e.frostMul = 1 - 0.5 * g;
    e.rainMul = 1 + 0.3 * g;
  }

  rollWeather(seasonIdx, prev) {
    const table = WEATHER_TABLE[SEASONS[seasonIdx].id];
    if (prev && table[prev] && prev !== 'storm' && this.rand() < 0.3) return prev;
    let tot = 0;
    for (const k in table) tot += table[k];
    let x = this.rand() * tot;
    for (const k in table) { x -= table[k]; if (x <= 0) return k; }
    return 'clear';
  }

  updateWeather(dt) {
    const s = this.s, w = s.weather, slot = DAY_LEN / 2;
    w.slotT += dt;
    if (w.slotT >= slot) {
      w.slotT -= slot;
      const prev = w.cur;
      w.cur = w.queue.shift();
      const slotStart = s.time - w.slotT;
      const ahead = slotStart + (w.queue.length + 1) * slot + 1;
      w.queue.push(this.rollWeather(this.seasonAt(ahead), w.queue[w.queue.length - 1] || w.cur));
      if (w.cur !== prev) { this.emit('weather', w.cur); this.dropWord(w.cur, -1, 0.5); }
      const nxt = w.queue[0];
      if ((nxt === 'frost' || nxt === 'snow') && w.cur !== 'frost' && w.cur !== 'snow') this.hint('frost', 'Frost is forecast. Clover, ferns and wildflowers lose health on frosty nights unless a Warm Mist Shroud covers them.');
      if (nxt === 'heat' && w.cur !== 'heat') this.hint('heat', 'A heatwave is forecast. Evaporation rises by 60%. Moss, ferns and secretions hold water in the ground.');
      if (nxt === 'storm' && w.cur !== 'storm') this.hint('storm', 'A storm is coming. Lightning can damage machines and secretions. Hair Towers take the strikes.');
    }
    const W = WEATHER[w.cur], k = Math.min(1, dt * 0.12);
    for (const key of ['cloud', 'rain', 'fog', 'wind', 'temp']) w.mix[key] += ((W[key] || 0) - w.mix[key]) * k;
  }

  onNewDay() {
    const s = this.s;
    s.stats.mutDays.push(Math.round(s.mut));
    const newSeason = Math.floor(s.day / DAYS_PER_SEASON) % 4;
    const newYear = Math.floor(s.day / (DAYS_PER_SEASON * 4)) + 1;
    if (newSeason !== s.season || newYear !== s.year) {
      const summary = this.endSeason();
      s.season = newSeason;
      const yearEnded = newYear !== s.year;
      s.year = newYear;
      s.stats.frostSeason = 0;
      if (yearEnded && s.year === 2 && !s.endless) {
        const ending = this.assess();
        s.endings.push(ending.id);
        this.emit('ending', { ...ending, summary });
      } else {
        this.emit('season', { summary, season: newSeason, year: s.year });
      }
    }
    // royal science expands steadily; a meadow with every variable in band and no beacon standing pushes it back
    s.royal.pressure = Math.min(6, s.royal.pressure + 0.2);
    if (s.home.inBandCount === 4 && this.counts.beacons === 0) s.royal.pressure = Math.max(1, s.royal.pressure - 0.5);
    // events
    if (s.day >= 3 && s.season !== 3 && this.rand() < 0.22) {
      const cands = s.cells.filter((c) => this.unlocked(c) && c.ring >= 2 && c.base === 'rubble' && !c.mach);
      if (cands.length) {
        const c = this.pick(cands);
        c.tox = Math.min(1, c.tox + 0.3);
        for (const j of this.nbr[c.i]) { const o = s.cells[j]; if (o.base !== 'pond') o.tox = Math.min(1, o.tox + 0.14); }
        this.emit('event', { type: 'seep', i: c.i, text: 'Toxic seep: old fill has leached into the ground. Moss, reeds and scrubbers will draw it out.' });
      }
    }
    this.emit('day', s.day);
  }

  endSeason() {
    const s = this.s, c = this.counts;
    const set = s.year === 1 && !s.endless ? SEASON_OBJECTIVES[s.season] : null;
    const results = [];
    if (set) {
      for (const it of set.items) {
        if (it.end && !s.obj.done[it.id] && !s.obj.failed[it.id]) {
          if (it.val(c, s) >= it.target) this.completeObjective(it, set);
          else { s.obj.failed[it.id] = true; this.emit('objFail', it); }
        }
        if (!s.obj.done[it.id] && !s.obj.failed[it.id]) { s.obj.failed[it.id] = true; }
        results.push({ text: it.text, done: !!s.obj.done[it.id] });
      }
    }
    const [sum, n] = s.stats.seasonMut;
    const avg = n ? sum / n : s.mut;
    s.stats.lastSeasonMut = avg;
    s.stats.seasonMut = [0, 0];
    const verse = this.composeVerse();
    const summary = {
      verse,
      season: s.season, year: s.year, title: set ? set.title : 'Free tending', results, mutAvg: Math.round(avg),
      species: c.species, living: c.living, structs: c.structsBuilt, machines: c.totalMach, frost: s.stats.frostSeason,
    };
    s.obj.seasons.push(summary);
    return summary;
  }

  assess() {
    const s = this.s, c = this.counts;
    const avg = s.stats.lastSeasonMut;
    const cov = c.land ? c.living / c.land : 0;
    let id = 'fallow';
    if (avg >= 50 && c.species >= 8 && c.striAvg < 0.5) id = 'mutual';
    else if (c.striAvg >= 0.5) id = 'captured';
    else if (cov >= 0.45) id = 'overgrown';
    else if (c.totalMach >= 8) id = 'engine';
    return { id, mutAvg: Math.round(avg), coverage: cov, species: c.species, stats: { ...s.stats } };
  }

  // ---------------------------------------------------------------- machines
  demand(m) {
    const d = this.demandRaw(m);
    return d && this.has('concrete') && m.lvl >= 2 ? d * 0.6 : d;
  }
  demandRaw(m) {
    const def = ITEMS[m.type], R = this.s.res, e = this.env;
    switch (m.type) {
      case 'condenser': return this.has('reflex1') && m.locMoist > 0.62 ? 0 : def.use;
      case 'sensor': return def.use;
      case 'grazer': return m.hasTarget ? def.use : def.use * 0.2;
      case 'secretor': {
        if (m.target >= 0) return def.use;
        const reserve = this.has('reflex2') ? 15 : 6;
        if (m.convert && R.biomass > reserve) return def.use * 0.7;
        return 0;
      }
      case 'scrubber': return this.has('reflex2') && m.locTox < 0.08 ? 0 : def.use;
      case 'hive': return def.use;
      case 'seeder': return def.use;
      case 'shroud': return this.has('reflex2') && !(e.frost || e.temp < 0.3) ? 0 : def.use;
      default: return 0;
    }
  }

  updateMachines(dt) {
    const s = this.s, e = this.env, R = s.res, cells = s.cells;
    let prod = 0;
    const consumers = [];
    for (const m of s.machines) {
      const def = ITEMS[m.type];
      m.active = false;
      if (m.type === 'beacon' || m.type === 'relay') { m.on = true; m.pow = true; m.active = true; m.work = 1; continue; }
      if (!m.on) { m.pow = false; m.work = 0; m.out = 0; continue; }
      const eff = this.eff(m);
      if (m.type === 'membrane') {
        const p = def.power * e.sun * eff; prod += p; m.out = p; m.work = e.sun; m.pow = true; m.active = p > 0.05;
      } else if (m.type === 'spire') {
        const p = def.power * Math.pow(e.wind, 1.3) * eff; prod += p; m.out = p; m.work = e.wind; m.pow = true; m.active = true;
      } else if (m.type === 'digester') {
        m.pow = true;
        const want = !this.has('reflex1') || R.energy < s.cap * 0.5;
        if (want && R.biomass > 0.05 && R.energy < s.cap - 0.5) {
          const b = Math.min(R.biomass, def.burn * dt);
          R.biomass -= b;
          const p = (b / dt) * (def.yieldE / def.burn) * eff;
          prod += p; m.out = p; m.work = 1; m.active = true;
          for (const { i, d } of this.within(m.cell, 1)) { const c = cells[i]; if (d && c.base !== 'pond') c.fert = Math.min(1, c.fert + 0.00045 * dt); }
        } else { m.out = 0; m.work = 0; }
      } else if (m.type === 'battery') {
        m.pow = true; m.work = R.energy / s.cap;
      } else {
        m.need = this.demand(m);
        if (m.need > 0) consumers.push(m);
        else { m.pow = true; m.work = 0; }
      }
    }
    let avail = R.energy + prod * dt;
    consumers.sort((a, b) => ITEMS[a.type].prio - ITEMS[b.type].prio);
    let used = 0, short = false;
    for (const m of consumers) {
      const need = m.need * dt;
      if (avail >= need) { avail -= need; used += m.need; m.pow = true; m.active = true; }
      else { m.pow = false; short = true; m.work = 0; }
    }
    R.energy = Math.min(s.cap, avail);
    this.energyIn = prod; this.energyOut = used;
    if (short) { this.brownout = true; this.brownoutT = 2; }
    for (const m of consumers) if (m.active) this.runMachine(m, dt);
  }

  runMachine(m, dt) {
    const s = this.s, e = this.env, R = s.res, cells = s.cells, def = ITEMS[m.type], eff = this.eff(m);
    switch (m.type) {
      case 'condenser': {
        const k = def.rate * eff * (1 + e.fog) * dt;
        for (const { i, d } of this.within(m.cell, 2)) {
          if (!d) continue;
          const c = cells[i];
          if (c.ring > s.radius || c.base === 'pond') continue;
          c.moist = Math.min(1, c.moist + k * FALL[d]);
        }
        m.work = 1;
        break;
      }
      case 'sensor': m.work = 1; break;
      case 'grazer': {
        m.work = m.hasTarget ? 1 : 0.1;
        m.t += dt * eff;
        if (m.t >= def.interval) { m.t = 0; this.graze(m); }
        break;
      }
      case 'secretor': {
        if (m.target >= 0) {
          const c = cells[m.target], st = c.struct;
          if (!st || st.b >= 1) { m.target = -1; break; }
          st.b = Math.min(1, st.b + (dt * eff) / ITEMS[st.type].work);
          m.work = 1;
          if (st.b >= 1) this.structDone(c);
        } else {
          const reserve = this.has('reflex2') ? 15 : 6;
          const b = Math.min(R.biomass - reserve, 0.5 * dt * eff);
          if (b > 0) { R.biomass -= b; R.resin += b; m.work = 0.6; } else m.work = 0;
        }
        break;
      }
      case 'scrubber': {
        for (const { i, d } of this.within(m.cell, 2)) {
          const c = cells[i];
          if (c.ring > s.radius) continue;
          c.tox = Math.max(0, c.tox - def.rate * FALL[d] * eff * dt);
        }
        m.work = 1;
        break;
      }
      case 'hive': m.work = 1; break;
      case 'seeder': {
        m.work = 1;
        m.t += dt * eff;
        if (m.t >= def.interval) { m.t = 0; this.seedTile(m); }
        break;
      }
      case 'shroud': {
        for (const { i, d } of this.within(m.cell, 2)) {
          const c = cells[i];
          if (!d || c.ring > s.radius || c.base === 'pond') continue;
          c.moist = Math.min(1, c.moist + 0.0011 * FALL[d] * dt);
        }
        m.work = 1;
        break;
      }
    }
  }

  graze(m) {
    const s = this.s, cells = s.cells, r2 = this.has('reflex2');
    let best = -1, bestScore = 0;
    for (const { i } of this.within(m.cell, 2)) {
      const c = cells[i], p = c.plant;
      if (!p || c.ring > s.radius) continue;
      const def = ITEMS[p.type];
      if (def.tree || p.type === 'lichen' || p.g < 0.85) continue;
      if (p.hp < (r2 ? 0.6 : 0.15)) continue;
      if (r2 && p.type === 'flower' && (this.counts.plants.flower || 0) <= 3) continue;
      const score = def.yield * p.hp * p.g + this.rand() * 0.1;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    if (best < 0) { m.hasTarget = false; return; }
    const p = cells[best].plant, def = ITEMS[p.type];
    const amt = def.yield * (0.5 + 0.5 * p.hp) * (1 + 0.1 * m.lvl);
    s.res.biomass = Math.min(BIOMASS_CAP, s.res.biomass + amt);
    s.stats.harvested += amt;
    p.g = 0.42;
    this.dropWord(p.type === 'grass' ? 'grass' : p.type, best, 0.12);
    m.hasTarget = true;
    m.target = best;
    this.emit('harvest', { i: best, amt, m: m.id, type: p.type });
  }

  seedTile(m) {
    const s = this.s, cells = s.cells;
    const cands = this.within(m.cell, 2).filter(({ i }) => {
      const c = cells[i];
      return c.ring <= s.radius && !c.plant && !c.mach && c.base !== 'pond';
    });
    if (!cands.length) return;
    const c = cells[this.pick(cands).i];
    let best = null, bestS = 0.55;
    for (const id of PLANT_IDS) {
      const def = ITEMS[id];
      if (def.wild || def.tree || !this.isUnlocked(id) || !this.substrateOk(def, c)) continue;
      if (s.res.biomass < (def.cost.biomass || 0)) continue;
      const sv = this.suit(def, c) * (def.pollen ? 1.08 : 1);
      if (sv > bestS) { bestS = sv; best = id; }
    }
    if (!best) return;
    s.res.biomass -= ITEMS[best].cost.biomass;
    this.spent.biomass += ITEMS[best].cost.biomass;
    c.plant = { type: best, g: 0.06, hp: 0.7, age: 0 };
    s.stats.planted++;
    this.emit('seeded', { i: c.i, type: best, m: m.id });
  }

  structDone(c) {
    this.s.stats.built++;
    this.dropWord('secretion', c.i, 0.5);
    this.recomputeFields();
    this.emit('structDone', { i: c.i, type: c.struct.type });
  }

  // ---------------------------------------------------------------- fields
  updateFields(dt) {
    const s = this.s, e = this.env, cells = s.cells, R = s.radius;
    const rainAdd = (e.snow ? 0.0012 : 0.004) * e.rain * (e.rainMul || 1);
    for (const c of cells) {
      if (c.ring > R) continue;
      if (c.base === 'pond') { c.moist = 1; continue; }
      const p = c.plant, pd = p ? ITEMS[p.type] : null;
      let retain = 0;
      if (pd && pd.fx.retain) retain += pd.fx.retain * Math.min(1, p.g + 0.2);
      if (c.struct && c.struct.b >= 1) retain += ITEMS[c.struct.type].retain;
      if (retain > 0.8) retain = 0.8;
      const evap = 0.0036 * e.evap * (0.22 + e.sun) * (1 - c.shade * 0.6) * (1 - retain) * (1 - e.fog * 0.5) * c.moist;
      const use = pd && pd.fx.use ? pd.fx.use * p.g : 0;
      const gw = (0.17 - c.moist) * 0.0009;
      c.moist += dt * (rainAdd - evap - use + gw);
      if (pd) {
        const k = Math.min(1, p.g) * p.hp;
        if (pd.fx.fert) c.fert += pd.fx.fert * k * dt;
        if (pd.fx.tox) c.tox += pd.fx.tox * k * dt;
      }
      c.fert -= c.fert * 0.00004 * dt;
      c.moist = clamp01(c.moist); c.fert = clamp01(c.fert); c.tox = clamp01(c.tox);
    }
    // diffusion along hex edges; gutters and ponds conduct faster
    for (const c of cells) {
      if (c.ring > R) continue;
      const gc = (c.struct && c.struct.type === 'gutter' && c.struct.b >= 1) || c.base === 'pond';
      for (const j of this.nbr[c.i]) {
        if (j < c.i) continue;
        const o = cells[j];
        if (o.ring > R) continue;
        const go = (o.struct && o.struct.type === 'gutter' && o.struct.b >= 1) || o.base === 'pond';
        let D = 0.012;
        if (gc && go) D = 0.1;
        else if (c.base === 'pond' || o.base === 'pond') D = 0.03;
        const f = D * (o.moist - c.moist) * dt;
        c.moist += f; o.moist -= f;
      }
    }
  }

  // ---------------------------------------------------------------- plants
  substrateOk(def, c) {
    if (def.on.includes(c.base)) return true;
    return !!(c.struct && c.struct.b >= 1 && c.struct.type !== 'gutter' && def.on.includes('resin'));
  }

  suit(def, c) {
    let f = 1;
    const m = c.moist;
    if (m < def.moist[0]) f *= clamp01((m - (def.moist[0] - 0.16)) / 0.16);
    else if (m > def.moist[1]) f *= clamp01((def.moist[1] + 0.2 - m) / 0.2);
    if (c.fert < def.fert) f *= clamp01((c.fert - (def.fert - 0.16)) / 0.16);
    if (c.tox > def.tox) f *= clamp01((def.tox + 0.16 - c.tox) / 0.16);
    if (def.light === 'shade') f *= c.shade >= 0.3 ? 1 : 0.35 + c.shade * 2.1;
    else if (def.light === 'sun' && c.shade > 0.3) f *= Math.max(0.3, 1 - (c.shade - 0.3) * 1.6);
    if (!this.substrateOk(def, c)) f *= 0.1;
    return f;
  }

  // the single most limiting factor, for tooltips
  limits(def, c) {
    const out = [];
    const pct = (v) => Math.round(v * 100) + '%';
    if (c.moist < def.moist[0]) out.push({ f: clamp01((c.moist - (def.moist[0] - 0.16)) / 0.16), t: `Too dry: needs ${pct(def.moist[0])} moisture, has ${pct(c.moist)}` });
    else if (c.moist > def.moist[1]) out.push({ f: clamp01((def.moist[1] + 0.2 - c.moist) / 0.2), t: `Too wet: wants under ${pct(def.moist[1])} moisture` });
    if (c.fert < def.fert) out.push({ f: clamp01((c.fert - (def.fert - 0.16)) / 0.16), t: `Poor soil: needs ${pct(def.fert)} fertility, has ${pct(c.fert)}` });
    if (c.tox > def.tox) out.push({ f: clamp01((def.tox + 0.16 - c.tox) / 0.16), t: `Toxic: tolerates ${pct(def.tox)}, has ${pct(c.tox)}` });
    if (def.light === 'shade' && c.shade < 0.3) out.push({ f: 0.35 + c.shade * 2.1, t: 'Too bright: wants 30% shade (Lattice, Membrane, Birch)' });
    if (def.light === 'sun' && c.shade > 0.3) out.push({ f: Math.max(0.3, 1 - (c.shade - 0.3) * 1.6), t: 'Too shaded' });
    out.sort((a, b) => a.f - b.f);
    return out;
  }

  updatePlants(dt) {
    const s = this.s, e = this.env, cells = s.cells, R = s.radius;
    const pol = this.pollination, frostMul = this.D.frost, r2 = this.has('reflex2');
    for (const c of cells) {
      const p = c.plant;
      if (!p || c.ring > R) continue;
      const def = ITEMS[p.type];
      const suit = this.suit(def, c);
      p.s = suit;
      const tend = 1 + c.tend;
      let g = def.grow * e.growth * suit * tend;
      if (def.pollen || p.type === 'clover') g *= 1 + 0.4 * pol;
      if (def.climb && c.struct && c.struct.b >= 1 && c.struct.type === 'lattice') g *= 1.25;
      if (c.gh) g *= 1.3;
      if (p.g < 1) {
        p.g = Math.min(1, p.g + g * dt);
        if (p.g >= 1) { this.emit('mature', { i: c.i, type: p.type }); this.dropWord(p.type, c.i, 0.05); }
      }
      const rate = suit < p.hp ? 0.03 : 0.045 * tend;
      p.hp += (suit - p.hp) * rate * dt;
      if (e.frost && !def.frost && c.warm < 0.5) {
        let dmg = 0.014 * frostMul * (e.frostMul || 1);
        if (r2 && c.tend > 0) dmg *= 0.5;
        p.hp -= dmg * dt;
        p.fr = 1;
      } else p.fr = 0;
      p.age += dt;
      if (p.hp < 0.06) this.killPlant(c, p.fr ? 'frost' : 'conditions');
    }
  }

  killPlant(c, cause) {
    const p = c.plant;
    if (!p) return;
    c.plant = null;
    c.fert = Math.min(1, c.fert + 0.02);
    if (p.type !== 'grass') {
      this.s.stats.deaths++;
      if (cause === 'frost') { this.s.stats.frostDeaths++; this.s.stats.frostSeason++; }
    }
    this.emit('plantDied', { i: c.i, type: p.type, cause });
  }

  // ---------------------------------------------------------------- slow tick (1 s)
  slowTick() {
    const s = this.s;
    this.recomputeFields();
    this.recount();
    this.machineLocal();
    this.updateStriation();
    if (s.time >= s.royal.nextT && !(s.endings.includes('autonomy') && this.rand() < 0.5)) this.survey();
    this.spread();
    this.spawnGrass();
    this.passiveEffects();
    this.updateFauna();
    this.produceSignal();
    this.computeHome();
    this.computeMut();
    this.checkObjectives();
    this.checkComplexity();
    this.soilFormation();
    this.storm();
    this.updateRates();
    if (this.brownoutT > 0) { this.brownoutT -= 1; if (this.brownoutT <= 0) this.brownout = false; }
    if (this.brownout) this.hint('brownout', 'Machines are short of energy. Add Solar Membranes, switch something off, or research Digestion for night power.');
    if (s.res.biomass < 3 && !(this.counts.machines.grazer > 0)) this.hint('biomass', 'Biomass is nearly gone. A Grazer cuts mature plants within 2 tiles and returns biomass.');
    if (s.res.resin < 8 && !(this.counts.machines.secretor > 0)) this.hint('resin', 'Resin is low. A Secretor turns biomass into resin.');
  }

  hint(id, text) {
    const now = this.s.time;
    if (this.hintT[id] && now - this.hintT[id] < DAY_LEN * 3) return;
    this.hintT[id] = now;
    this.emit('hint', { id, text });
  }

  recomputeFields() {
    const s = this.s, cells = s.cells;
    const chorus = this.has('chorus') ? 0.8 : 1;
    for (const c of cells) { c.noise = 0; c.tend = 0; c.warm = 0; c.shade = 0; c.gh = 0; c.common = 0; }
    this.readingCells = [];
    for (const c of cells) {
      const st = c.struct;
      if (!st || st.b < 1 || !ITEMS[st.type].arch) continue;
      if (st.type === 'pavilion') for (const { i, d } of this.within(c.i, 2)) { const t = 0.36 * [1, 1, 0.6][d]; if (t > cells[i].tend) cells[i].tend = t; }
      if (st.type === 'greenhouse') for (const { i } of this.within(c.i, 1)) { cells[i].warm = 1; cells[i].gh = 1; }
      if (st.type === 'commons') for (const { i } of this.within(c.i, 2)) cells[i].common = 1;
      if (st.type === 'reading') this.readingCells.push(c);
    }
    for (const m of s.machines) {
      const def = ITEMS[m.type], c0 = cells[m.cell];
      if (m.type === 'membrane') {
        c0.shade += 0.5;
        for (const j of this.nbr[m.cell]) cells[j].shade += 0.22;
      }
      if (!m.on) continue;
      const loud = m.active || m.type === 'spire' || m.type === 'membrane' || m.type === 'beacon';
      const n = def.noise * (m.type === 'beacon' || m.type === 'relay' ? 1 : this.noiseMul(m)) * chorus * (m.dmg ? 1.5 : 1) * (loud ? 1 : 0.35);
      if (n > 0) for (const { i, d } of this.within(m.cell, 2)) cells[i].noise += n * [1, 0.5, 0.25][d];
      if (m.pow && m.lvl >= 1 && m.type !== 'beacon') for (const { i, d } of this.within(m.cell, 2)) { const t = 0.12 * m.lvl * [1, 1, 0.6][d]; if (t > cells[i].tend) cells[i].tend = t; }
      if (m.type === 'shroud' && m.active) for (const { i, d } of this.within(m.cell, 2)) { const w = d < 2 ? 1 : 0.6; if (w > cells[i].warm) cells[i].warm = w; }
    }
    for (const c of cells) {
      const p = c.plant;
      if (p && p.type === 'birch') {
        c.shade += 0.3 * p.g;
        for (const j of this.nbr[c.i]) cells[j].shade += 0.32 * p.g;
      }
      const st = c.struct;
      if (st && st.b >= 1) {
        if (st.type === 'lattice') c.shade += 0.15;
        else if (st.type === 'shell') c.shade += 0.25;
        else if (st.type === 'tower') { c.shade += 0.2; for (const j of this.nbr[c.i]) cells[j].shade += 0.12; }
        else if (st.type === 'hall') { c.shade += 0.35; for (const j of this.nbr[c.i]) cells[j].shade += 0.15; }
        else if (st.type === 'pavilion' || st.type === 'reading') c.shade += 0.3;
        else if (st.type === 'greenhouse') c.shade += 0.1;
        else if (st.type === 'commons') { c.shade += 0.25; for (const j of this.nbr[c.i]) cells[j].shade += 0.08; }
      }
    }
    for (const c of cells) { if (c.shade > 0.9) c.shade = 0.9; if (c.noise > 1) c.noise = 1; }
  }

  recount() {
    const s = this.s, cells = s.cells, c = emptyCounts();
    c.night = !!this.env.night;
    let noiseSum = 0, noiseAll = 0, striSum = 0, striAll = 0, smooth = 0;
    this.foodCells = [];
    this.matureCells = [];
    for (const cell of cells) {
      if (cell.ring > s.radius) continue;
      if (cell.base === 'soil') c.soilTiles++;
      if (cell.base === 'pond') c.ponds++; else { c.land++; noiseAll += cell.noise; striAll += cell.stri; if (cell.stri < 0.5) smooth++; }
      const p = cell.plant;
      if (p) {
        c.living++;
        c.plants[p.type] = (c.plants[p.type] || 0) + 1;
        if (p.g >= 1) c.mature[p.type] = (c.mature[p.type] || 0) + 1;
        if (p.type === 'birch') { if (p.g >= 0.5) c.birchYoung++; if (p.g >= 0.5) c.perches += 2; }
        if (ITEMS[p.type].food && p.g >= 0.75) { c.food++; this.foodCells.push(cell.i); }
        if (p.g >= 1 && !ITEMS[p.type].tree) this.matureCells.push(cell.i);
        noiseSum += cell.noise;
        striSum += cell.stri;
        if (cell.tend > 0) c.tendedLiving++;
      }
      const st = cell.struct;
      if (st) {
        if (st.b >= 1) { c.structsBuilt++; c.structs[st.type] = (c.structs[st.type] || 0) + 1; c.perches += ITEMS[st.type].perch || 0; if (ITEMS[st.type].arch) c.archBuilt++; }
        else c.blueprints++;
      }
    }
    for (const m of s.machines) {
      c.machines[m.type] = (c.machines[m.type] || 0) + 1;
      if (m.type === 'beacon') { c.beacons++; continue; }
      if (m.type === 'relay') c.relays++;
      c.totalMach++;
      if (m.lvl === 0) c.royalMach++;
      if (m.lvl >= 2) c.nomadMach++;
      if (m.lvl >= 3) c.nomad3++;
      if (m.on && m.pow) { c.machinesOn++; if (m.lvl >= 1) c.coupledMach++; }
      if (m.lvl >= 1) c.attuned1++;
      if (m.lvl >= 2) c.attuned2++;
    }
    for (const id of FAUNA_IDS) {
      const pop = s.fauna[id].pop;
      c.fauna[id] = pop;
      c.faunaTotal += pop;
      if (pop > 0) c.faunaSpecies++;
    }
    c.noiseLiving = c.living ? noiseSum / c.living : c.land ? noiseAll / c.land : 0;
    c.noiseAll = c.land ? noiseAll / c.land : 0;
    c.striAvg = c.land ? striAll / c.land : 0;
    c.striLiving = c.living ? striSum / c.living : c.striAvg;
    c.smoothShare = c.land ? smooth / c.land : 0;
    c.plantSpecies = Object.keys(c.plants).length;
    c.species = c.plantSpecies + c.faunaSpecies;
    c.coverage = c.land ? c.living / c.land : 0;
    const tendFrac = c.living ? c.tendedLiving / c.living : 0;
    const coupledM = c.totalMach ? c.coupledMach / c.totalMach : 0;
    c.coupling = 0.5 * tendFrac + 0.5 * coupledM;
    if (c.species > s.stats.speciesPeak) s.stats.speciesPeak = c.species;
    this.counts = c;
  }

  machineLocal() {
    const s = this.s, cells = s.cells;
    const sensors = s.machines.filter((m) => m.type === 'sensor' && m.on && m.pow);
    this.sensorCells = sensors.map((m) => cells[m.cell]);
    this.beaconCells = s.machines.filter((m) => m.type === 'beacon').map((m) => cells[m.cell]);
    this.varietyNow = this.variety();
    const mult = this.has('attune2') ? 1.5 : 1;
    for (const m of s.machines) {
      const R2 = this.within(m.cell, 2);
      let moist = 0, tox = 0, n = 0, life = 0;
      for (const { i } of R2) {
        const c = cells[i];
        if (c.ring > s.radius) continue;
        n++; moist += c.moist; tox += c.tox;
        if (c.plant && c.plant.hp > 0.3) life++;
      }
      m.locMoist = n ? moist / n : 0;
      m.locTox = n ? tox / n : 0;
      m.life = life;
      const c0 = cells[m.cell];
      m.inSensor = this.sensorCells.some((sc) => hexDist(sc.q, sc.r, c0.q, c0.r) <= 2);
      if (m.type === 'secretor') m.target = this.secretorTarget(m);
      if (m.type === 'beacon') { this.decodeBeacon(m, R2); continue; }
      if (m.type === 'relay') continue;
      // decoding (life and sensors teach the machine) against capture (striated ground and beacons)
      const gain = m.on && m.pow ? 0.0016 * Math.min(10, life) * (m.inSensor ? 1 : 0.33) * mult : 0;
      let stri = c0.stri, sn = 1;
      for (const j of this.nbr[m.cell]) { stri += cells[j].stri; sn++; }
      const nearB = this.beaconCells.filter((bc) => hexDist(bc.q, bc.r, c0.q, c0.r) <= 2).length;
      let cap = 0.006 * (stri / sn) + 0.03 * nearB;
      if (this.has('open') && m.lvl >= 2) cap *= 0.4;
      m.capture = cap; m.gain = gain;
      m.xp = Math.max(0, m.xp + gain - cap);
      const lvl = m.xp >= 5 ? 3 : m.xp >= 2.6 ? 2 : m.xp >= 1 ? 1 : 0;
      if (lvl > m.lvl) { m.lvl = lvl; this.emit('attune', { m: m.id, i: m.cell, lvl }); this.dropWord('machine', m.cell, 0.5); }
      else if (lvl < m.lvl) { m.lvl = lvl; this.emit('captured', { m: m.id, i: m.cell, lvl, beacon: nearB > 0 }); }
    }
  }

  variety() {
    const c = this.counts, s = this.s;
    const types = new Set(s.machines.filter((m) => m.type !== 'beacon' && m.lvl >= 2).map((m) => m.type));
    const meadow = c.species * (this.has('variety') ? 2 : 1) + types.size;
    const royal = 3 * c.beacons + 2 * s.royal.pressure;
    return { meadow, royal, f: Math.max(0.4, Math.min(2.5, meadow / Math.max(1, royal))) };
  }

  decodeBeacon(m, R2) {
    const s = this.s, cells = s.cells;
    let contrib = 0, sensor = false;
    for (const { i } of R2) {
      const c = cells[i];
      if (c.plant && c.plant.hp > 0.4) contrib += 0.25;
      if (c.mach && c.mach !== m.id) {
        const o = this.machById.get(c.mach);
        if (!o || o.type === 'beacon') continue;
        contrib += o.lvl;
        if (o.type === 'sensor' && o.on && o.pow) sensor = true;
      }
    }
    if (sensor) contrib += 2;
    const V = this.varietyNow || this.variety();
    m.contrib = contrib;
    m.dec = Math.min(1, (m.dec || 0) + 0.0018 * contrib * V.f * (this.has('nomadsci') ? 1.5 : 1));
    m.age = (m.age || 0) + 1;
    if (m.dec >= 1) {
      m.type = 'relay'; m.lvl = 3; m.xp = 5; m.dec = 1;
      s.royal.decoded++;
      s.royal.pressure = Math.min(6, s.royal.pressure + 0.5);
      this.grant({ signal: 10 });
      this.recomputeFields();
      this.emit('decoded', { m: m.id, i: m.cell });
      this.dropWord('royal', m.cell, 1);
      this.dropWord('nomad', m.cell, 1);
      return;
    }
    if (m.age > DAY_LEN * 2.5 && m.dec < 0.5) {
      m.age = 0;
      const opts = R2.filter(({ i, d }) => d > 0 && this.canHostBeacon(cells[i]));
      if (opts.length) { const j = this.pick(opts).i; this.addBeacon(j); this.emit('beaconSpread', { from: m.cell, i: j }); }
    }
  }

  canHostBeacon(c) { return c.ring <= this.s.radius && !c.mach && c.base !== 'pond' && !c.common && !(c.struct && (c.struct.b >= 1 || ITEMS[c.struct.type].arch)); }
  addBeacon(i) {
    const s = this.s, c = s.cells[i];
    c.plant = null; c.struct = null;
    const m = { id: s.nextId++, type: 'beacon', cell: i, on: true, pow: true, active: true, xp: 0, lvl: 0, dmg: false, t: 0, work: 1, out: 0, need: 0, target: -1, hasTarget: false, convert: false, born: s.time, dec: 0, age: 0 };
    s.machines.push(m);
    this.machById.set(m.id, m);
    c.mach = m.id;
    this.emit('beacon', { i, m: m.id });
    return m;
  }

  survey() {
    const s = this.s, cells = s.cells, R = s.royal;
    const k = Math.min(3, 1 + Math.floor(R.pressure / 3));
    const cands = cells.filter((c) => this.canHostBeacon(c) && c.ring >= 1);
    const placed = [];
    for (let n = 0; n < k && cands.length; n++) {
      // weighted towards already striated ground
      let tot = 0;
      for (const c of cands) tot += 0.2 + c.stri;
      let x = this.rand() * tot, pickI = 0;
      for (let j = 0; j < cands.length; j++) { x -= 0.2 + cands[j].stri; if (x <= 0) { pickI = j; break; } }
      const c = cands.splice(pickI, 1)[0];
      this.addBeacon(c.i);
      placed.push(c.i);
    }
    R.surveys++;
    const V = this.variety();
    R.nextT = s.time + DAY_LEN * Math.max(2, 3.4 - R.pressure * 0.2) * (V.f > 1.5 ? 1.4 : 1);
    this.recomputeFields();
    this.recount();
    if (placed.length) this.emit('survey', { cells: placed, k: placed.length, first: R.surveys === 1 });
  }

  overcode(id) {
    const m = this.machById.get(id);
    if (!m || m.type === 'beacon' || m.type === 'relay') return false;
    m.xp = 0; m.lvl = 0;
    this.recomputeFields();
    this.emit('overcoded', { m: id, i: m.cell });
    return true;
  }

  // striated ↔ smooth: royal machines and beacons grid the ground; life, secretions and nomadic machines smooth it
  updateStriation() {
    const s = this.s, cells = s.cells, R = s.radius;
    const lifeK = this.has('nomadsci') ? 2 : 1;
    const dialogic = this.has('dialogic');
    let pairs = 0;
    for (const c of cells) {
      if (c.ring > R) continue;
      if (c.base === 'pond') { c.stri = 0; continue; }
      const p = c.plant;
      if (p) c.stri -= 0.0005 * Math.min(1, p.g) * p.hp * lifeK;
      if (c.struct && c.struct.b >= 1) c.stri -= 0.001;
      if (c.common) c.stri -= 0.004;
      if (c.struct && c.struct.b >= 1 && c.struct.type === 'hall') for (const { i, d } of this.within(c.i, 2)) cells[i].stri -= 0.002 * FALL[d];
    }
    for (const m of s.machines) {
      const c0 = cells[m.cell];
      if (m.type === 'beacon') { for (const { i, d } of this.within(m.cell, 2)) cells[i].stri += 0.006 * FALL[d]; continue; }
      if (m.type === 'relay') { for (const { i, d } of this.within(m.cell, 2)) cells[i].stri -= 0.002 * FALL[d]; continue; }
      if (!m.on) continue;
      if (m.lvl === 0) {
        const paired = this.nbr[m.cell].some((j) => { const o = cells[j].mach && this.machById.get(cells[j].mach); return o && o.type !== 'beacon' && o.lvl >= 2; });
        if (paired) pairs++;
        if (dialogic && paired) continue;
        c0.stri += 0.002;
        for (const j of this.nbr[m.cell]) cells[j].stri += 0.001;
      } else {
        for (const { i, d } of this.within(m.cell, 2)) cells[i].stri -= 0.0003 * m.lvl * FALL[d];
      }
    }
    // transduction: smooth tiles smooth their neighbours
    const low = [];
    for (const c of cells) if (c.ring <= R && c.base !== 'pond' && c.stri < 0.25) low.push(c);
    for (const c of low) for (const j of this.nbr[c.i]) { const o = cells[j]; if (o.stri > c.stri) o.stri -= 0.00015; }
    for (const c of cells) c.stri = c.stri < 0 ? 0 : c.stri > 1 ? 1 : c.stri;
    this.dialogicPairs = dialogic ? pairs : 0;
  }

  secretorTarget(m) {
    const cells = this.s.cells;
    let best = -1, bd = 99;
    for (const { i, d } of this.within(m.cell, 3)) {
      const st = cells[i].struct;
      if (st && st.b < 1 && cells[i].ring <= this.s.radius && d < bd) { bd = d; best = i; }
    }
    return best;
  }
  secretorInRange(i) {
    const c = this.s.cells[i];
    return this.s.machines.some((m) => m.type === 'secretor' && hexDist(this.s.cells[m.cell].q, this.s.cells[m.cell].r, c.q, c.r) <= 3);
  }

  spread() {
    const s = this.s, cells = s.cells, pol = this.pollination;
    for (const i of this.matureCells) {
      const c = cells[i], p = c.plant;
      if (!p || p.hp < 0.5) continue;
      const def = ITEMS[p.type];
      if (!def.spread) continue;
      const chance = def.spread * (def.pollen ? 0.5 + pol : 1) * this.env.growth;
      if (this.rand() >= chance) continue;
      this.trySeed(p.type, this.pick(this.nbr[i]), 'spread');
    }
  }

  trySeed(type, j, why) {
    const s = this.s, o = s.cells[j], def = ITEMS[type];
    if (!o || o.ring > s.radius || o.plant || o.mach) return false;
    if (o.stri > 0.55) return false;
    if (o.base === 'pond' && type !== 'reed') return false;
    if (!this.substrateOk(def, o)) return false;
    if (this.suit(def, o) < 0.45) return false;
    o.plant = { type, g: 0.06, hp: 0.6, age: 0 };
    this.emit('sprout', { i: j, type, why });
    return true;
  }

  spawnGrass() {
    const s = this.s, cells = s.cells, grass = ITEMS.grass;
    for (let k = 0; k < 4; k++) {
      const c = cells[Math.floor(this.rand() * cells.length)];
      if (c.ring > s.radius || c.mach || c.base === 'pond' || c.base === 'rock') continue;
      if (c.plant) {
        // succession: on formed soil, mature moss gives way to grass
        if (c.plant.type === 'moss' && c.plant.g >= 1 && c.base === 'soil' && this.suit(grass, c) >= 0.6 && this.rand() < 0.12) {
          c.plant = { type: 'grass', g: 0.2, hp: 0.8, age: 0 };
          this.emit('sprout', { i: c.i, type: 'grass', why: 'succession' });
        }
        continue;
      }
      if (c.struct && c.struct.type !== 'lattice') continue;
      if (c.stri > 0.55) continue;
      if (this.suit(grass, c) >= 0.6 && this.rand() < 0.35) {
        c.plant = { type: 'grass', g: 0.05, hp: 0.7, age: 0 };
        this.emit('sprout', { i: c.i, type: 'grass', why: 'wild' });
      }
    }
  }

  passiveEffects() {
    const s = this.s, cells = s.cells, e = this.env;
    for (const c of cells) {
      if (c.ring > s.radius) continue;
      const p = c.plant;
      if (p && p.type === 'reed') {
        const k = 0.0016 * Math.min(1, p.g) * p.hp;
        for (const j of this.nbr[c.i]) { const o = cells[j]; o.tox = Math.max(0, o.tox - k); }
      }
      if (p && p.type === 'birch' && s.season === 2) c.fert = Math.min(1, c.fert + 0.0008 * p.g);
      const st = c.struct;
      if (st && st.type === 'hall' && st.b >= 1) {
        for (const { i, d } of this.within(c.i, 2)) { const o = cells[i]; if (o.base !== 'pond' && o.ring <= s.radius) o.moist = Math.min(1, o.moist + ITEMS.hall.fog * (0.4 + e.fog) * FALL[d]); }
      }
      if (st && st.type === 'tower' && st.b >= 1) {
        for (const { i, d } of this.within(c.i, 1)) {
          const o = cells[i];
          if (o.base !== 'pond' && o.ring <= s.radius) o.moist = Math.min(1, o.moist + ITEMS.tower.fog * (0.4 + e.fog) * FALL[d]);
        }
      }
    }
  }

  updateFauna() {
    const s = this.s, c = this.counts, cells = s.cells;
    const chorus = this.has('chorus') ? 1.5 : 1;
    for (const id of FAUNA_IDS) {
      const F = FAUNA[id], st = s.fauna[id];
      const h = F.habitat(c, this);
      st.cap = Math.min(Math.ceil(F.max * chorus), Math.ceil(h.cap * chorus));
      st.t += 1;
      if (st.pop < st.cap && st.t >= (st.pop === 0 ? 8 : 5)) {
        st.pop++; st.t = 0;
        if (!st.seen) { st.seen = true; this.emit('species', { id }); this.dropWord(id, -1, 1); }
        else if (st.pop === 1 && !F.night) this.emit('returned', { id });
      } else if (st.pop > st.cap && st.t >= 4) {
        st.pop--; st.t = 0;
        if (st.pop === 0 && !F.night) this.emit('left', { id });
      } else if (st.pop === st.cap) st.t = 0;
    }
    const fa = s.fauna;
    this.pollination = Math.min(1, (fa.bee.pop + (c.night ? fa.moth.pop * 0.5 : 0)) / 8);
    // grazing mammals
    const graze = (n, prob, dg, df) => {
      for (let k = 0; k < n; k++) {
        if (this.rand() >= prob || !this.foodCells.length) continue;
        const i = this.pick(this.foodCells), cell = cells[i], p = cell.plant;
        if (!p) continue;
        p.g = Math.max(0.3, p.g - dg);
        cell.fert = Math.min(1, cell.fert + df);
        this.emit('grazed', { i });
      }
    };
    graze(fa.hare.pop, 0.2, 0.12, 0.004);
    graze(fa.deer.pop, 0.25, 0.18, 0.007);
    if (fa.fox.pop > 0 && fa.hare.pop > 2 && this.rand() < 0.012 * fa.fox.pop) {
      fa.hare.pop--;
      this.emit('predation', {});
    }
    for (let k = 0; k < fa.bird.pop; k++) {
      if (this.rand() >= 0.05 || !this.matureCells.length) continue;
      const src = cells[this.pick(this.matureCells)];
      if (!src.plant) continue;
      const opts = this.within(src.i, 3);
      const j = this.pick(opts).i;
      if (this.trySeed(src.plant.type, j, 'bird')) this.emit('birdseed', { from: src.i, to: j });
    }
  }

  produceSignal() {
    const s = this.s, cells = s.cells, c = this.counts;
    let gain = 0;
    const read = this.readBy || (this.readBy = new Int32Array(cells.length));
    read.fill(-1);
    const sensors = s.machines.filter((m) => m.type === 'sensor' && m.on && m.pow);
    const rc = this.readingCells || [];
    for (const m of sensors) {
      const sc = cells[m.cell];
      m.rb = rc.some((r) => hexDist(r.q, r.r, sc.q, sc.r) <= 2) ? 1.5 : 1;
    }
    for (const m of sensors) {
      const eff = this.eff(m);
      for (const { i } of this.within(m.cell, 2)) {
        if (read[i] >= 0 && this.eff(this.machById.get(read[i])) >= eff) continue;
        read[i] = m.id;
      }
    }
    const divMul = 1 + 0.08 * c.species;
    for (const m of sensors) m.sigNow = 0;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i], p = cell.plant;
      if (!p || cell.ring > s.radius) continue;
      const by = read[i];
      let g = 0;
      if (by >= 0) {
        const m = this.machById.get(by);
        g = 0.017 * p.hp * Math.min(1, p.g + 0.3) * divMul * this.eff(m) * (m.rb || 1);
        m.sigNow += g;
      }
      if (p.type === 'lichen' && p.g >= 1) g += ITEMS.lichen.signal * p.hp * (by >= 0 ? 2 : 1);
      gain += g;
    }
    for (const m of s.machines) if (m.type === 'relay') gain += 0.025;
    for (const c0 of cells) if (c0.struct && c0.struct.type === 'pavilion' && c0.struct.b >= 1) gain += 0.04;
    gain += 0.02 * (this.dialogicPairs || 0);
    if (sensors.length) {
      const faunaN = c.faunaTotal - (c.night ? 0 : s.fauna.moth.pop);
      const fg = 0.012 * Math.min(25, faunaN);
      gain += fg;
      sensors[0].sigNow += fg;
    }
    for (const m of sensors) {
      m.sig = (m.sig || 0) + m.sigNow;
      if (m.sig >= 4) { this.emit('signalFloat', { i: m.cell, amt: m.sig }); m.sig = 0; }
    }
    s.res.signal += gain;
    s.stats.signalTotal += gain;
  }

  computeHome() {
    const s = this.s, cells = s.cells, c = this.counts;
    let w = 0, soil = 0, n = 0;
    for (const cell of cells) {
      if (cell.ring > s.radius || cell.base === 'pond') continue;
      n++; w += cell.moist; soil += clamp01(0.55 * cell.fert + 0.45 * (1 - cell.tox));
    }
    const v = [n ? w / n : 0, this.brownout ? 0 : s.res.energy / s.cap, n ? soil / n : 0, 1 - (c.noiseLiving || 0)];
    const inBand = v.map((x, k) => x >= BANDS[k][0] && x <= BANDS[k][1]);
    s.home = { v, inBand, inBandCount: inBand.filter(Boolean).length };
  }

  computeMut() {
    const s = this.s, c = this.counts;
    // weighted geometric mean: a weak component drags the whole score down; diversity counts double
    const covF = Math.min(1, c.coverage / 0.8);
    const div = c.species / SPECIES_TOTAL;
    const stab = (s.home.inBandCount + 1) / 5;
    const smooth = 1 - c.striAvg;
    const target = 100 * Math.pow(covF, 0.15) * Math.pow(c.coupling, 0.2) * Math.pow(stab, 0.15) * Math.pow(div, 0.3) * Math.pow(smooth, 0.2);
    this.mutParts = { cover: covF, coupling: c.coupling, stability: stab, diversity: div, smooth };
    this.mutTarget = target;
    const before = s.mut;
    s.mut += (target - s.mut) * 0.04;
    if (s.mut > s.mutPeak) s.mutPeak = s.mut;
    for (const t of [25, 50, 75]) if (before < t && s.mut >= t) this.emit('mutMilestone', t);
    s.stats.seasonMut[0] += s.mut; s.stats.seasonMut[1] += 1;
    if (this.has('autonomy') && !s.endings.includes('autonomy')) {
      if (s.mut >= 80 && c.beacons === 0 && (s.cx.level || 1) >= 7) s.autoT += 1; else s.autoT = Math.max(0, s.autoT - 2);
      if (s.autoT >= DAY_LEN) {
        s.endings.push('autonomy');
        this.emit('ending', { id: 'autonomy', mutAvg: Math.round(s.mut), coverage: c.coverage, species: c.species, stats: { ...s.stats } });
      }
    }
  }

  nextRung() { return COMPLEXITY.find((x) => x.lvl === (this.s.cx.level || 1) + 1) || null; }
  rungProgress(rung) {
    const c = this.counts, s = this.s;
    return rung.tasks.map((t) => { const v = t.v(c, s, this); return { t: t.t, v, n: t.n, ok: v >= t.n }; });
  }
  checkComplexity() {
    const s = this.s, rung = this.nextRung();
    if (!rung) return;
    if (!this.rungProgress(rung).every((x) => x.ok)) return;
    s.cx.level = rung.lvl;
    const grew = rung.radius > s.radius;
    if (grew) { s.radius = rung.radius; this.recount(); }
    this.grant({ signal: 10 * rung.lvl });
    this.emit('complexity', { level: rung.lvl, name: rung.name, radius: s.radius, grew, tier: rung.tier });
    if (grew) this.emit('land', { radius: s.radius });
  }
  tierAllowed() { let t = 0; TIER_LEVEL.forEach((lv, k) => { if ((this.s.cx.level || 1) >= lv) t = k; }); return t; }

  currentObjectives() {
    const s = this.s;
    if (s.endless || s.year > 1) return null;
    return SEASON_OBJECTIVES[s.season];
  }

  checkObjectives() {
    const s = this.s, c = this.counts, set = this.currentObjectives();
    if (!set) return;
    for (const it of set.items) {
      if (s.obj.done[it.id] || s.obj.failed[it.id]) continue;
      if (it.fail && it.fail(c, s)) { s.obj.failed[it.id] = true; this.emit('objFail', it); continue; }
      if (!it.end && it.val(c, s) >= it.target) this.completeObjective(it, set);
    }
  }

  completeObjective(it, set) {
    const s = this.s;
    s.obj.done[it.id] = true;
    this.grant(it.reward);
    this.emit('objDone', it);
    if (set.items.every((x) => s.obj.done[x.id])) {
      this.grant(set.bonus);
      this.emit('seasonComplete', set);
    }
  }

  grant(r) {
    if (!r) return;
    const R = this.s.res;
    for (const k in r) {
      if (k === 'energy') R.energy = Math.min(this.s.cap, R.energy + r[k]);
      else R[k] += r[k];
      if (k === 'signal') this.s.stats.signalTotal += r[k];
      this.spent[k] -= r[k];
    }
  }

  soilFormation() {
    for (const c of this.s.cells) {
      if (c.ring > this.s.radius || c.base !== 'rubble') continue;
      if (c.fert > 0.32 && c.tox < 0.3) { c.base = 'soil'; this.emit('soil', { i: c.i }); }
    }
  }

  storm() {
    const s = this.s;
    if (!this.env.storm) return;
    if (this.rand() < 0.3) this.emit('lightning', {});
    if (this.rand() >= 0.035 * this.D.storm) return;
    const towers = s.cells.filter((c) => c.struct && c.struct.type === 'tower' && c.struct.b >= 1);
    if (towers.length && this.rand() < 0.65) { this.emit('strike', { i: this.pick(towers).i, absorbed: true }); return; }
    const targets = [];
    for (const m of s.machines) if (!m.dmg && m.type !== 'beacon' && m.type !== 'relay') targets.push({ m });
    for (const c of s.cells) if (c.struct && c.struct.b >= 1 && c.struct.type !== 'tower') targets.push({ c });
    if (!targets.length) return;
    const t = this.pick(targets);
    if (t.m) {
      t.m.dmg = true;
      this.emit('strike', { i: t.m.cell });
      this.emit('damage', { i: t.m.cell, text: `Lightning damaged a ${ITEMS[t.m.type].name}. It runs at 40% until repaired.` });
    } else {
      t.c.struct.hp -= 0.5;
      this.emit('strike', { i: t.c.i });
      if (t.c.struct.hp <= 0) {
        const name = ITEMS[t.c.struct.type].name;
        t.c.struct = null;
        this.recomputeFields();
        this.emit('destroyed', { i: t.c.i, text: `Lightning destroyed a ${name}.` });
      } else this.emit('damage', { i: t.c.i, text: `Lightning scorched a ${ITEMS[t.c.struct.type].name}.` });
    }
  }

  updateRates() {
    const R = this.s.res, L = this.lastRes;
    for (const k of ['energy', 'biomass', 'resin', 'signal']) {
      const d = R[k] - L[k] + this.spent[k];
      this.rate[k] += (d - this.rate[k]) * 0.35;
      L[k] = R[k];
      this.spent[k] = 0;
    }
  }

  // ---------------------------------------------------------------- words and poems
  dropWord(src, i, chance) {
    const list = LEXICON[src];
    if (!list || this.rand() >= chance) return;
    const w = this.pick(list);
    const s = this.s;
    s.words[w] = (s.words[w] || 0) + 1;
    if (i < 0) {
      const living = s.cells.filter((c) => c.plant && c.ring <= s.radius);
      i = living.length ? this.pick(living).i : 0;
    }
    this.emit('word', { w, i, src });
  }
  // lines: array of arrays of { w, fn } ; reward computed by the caller from the analysis
  inscribe(lines, reward, title) {
    const s = this.s, need = {};
    for (const l of lines) for (const t of l) if (!t.fn) need[t.w] = (need[t.w] || 0) + 1;
    for (const w in need) if ((s.words[w] || 0) < need[w]) return false;
    for (const w in need) { s.words[w] -= need[w]; if (s.words[w] <= 0) delete s.words[w]; }
    const poem = { lines: lines.map((l) => l.map((t) => t.w).join(' ')), day: s.day, season: s.season, year: s.year, reward, title };
    s.poems.push(poem);
    this.grant({ signal: reward });
    this.emit('poem', poem);
    return true;
  }
  // the meadow writes a stanza each season from what lives in it (a small combinatorial machine)
  composeVerse() {
    const s = this.s, c = this.counts;
    const R = () => this.rand();
    const pick = (a) => a[Math.floor(R() * a.length)];
    const plants = Object.keys(c.plants).filter((k) => LEXICON[k]);
    const fauna = Object.keys(c.fauna).filter((k) => c.fauna[k] > 0 && LEXICON[k]);
    const w = (k) => pick(LEXICON[k] || ['ground']);
    const season = ['spring', 'summer', 'autumn', 'winter'][s.season];
    const p1 = plants.length ? w(pick(plants)) : 'rubble', p2 = plants.length ? w(pick(plants)) : 'stone';
    const an = fauna.length ? w(pick(fauna)) : null;
    const mach = w('machine'), wx = w(s.weather.cur) || 'air';
    const regime = c.nomadMach > c.royalMach ? w('nomad') : w('royal');
    const frames = [
      [`In ${season} the ${p1} holds the ${wx},`, `the ${mach} reads the ${p2} and learns,`, an ? `a ${an} crosses where the ${regime} was,` : `the ground waits under its ${regime},`, `and what is tended tends.`],
      [`${p1[0].toUpperCase() + p1.slice(1)} on the bench, ${p2} in the seam,`, `${mach} in the ${wx}, ${an || 'nothing'} in the grass;`, `the grid says ${w('royal')}, the felt says ${w('nomad')},`, `the meadow answers both.`],
      [`Where the quarry was cut in lines`, `the ${p1} comes back without them;`, `${an ? 'the ' + an : 'no animal yet'}, the ${mach}, the ${wx}:`, `each one a reading of the others.`],
    ];
    const lines = pick(frames);
    s.verse.push({ season: s.season, year: s.year, lines });
    return lines;
  }

  archNeeds(def, c) {
    const n = def.needs || {}, cells = this.s.cells;
    const nb = this.nbr[c.i].map((j) => cells[j]);
    if (n.adjStruct && nb.filter((o) => o.struct && o.struct.b >= 1).length < n.adjStruct) return `Needs ${n.adjStruct} finished secretions next to it.`;
    if (n.adjAny && !nb.some((o) => o.mach || (o.struct && o.struct.b >= 1))) return 'Needs a machine or finished secretion next to it.';
    if (n.adjLiving && nb.filter((o) => o.plant).length < n.adjLiving) return `Needs ${n.adjLiving} living tiles next to it.`;
    if (n.adjType && !nb.some((o) => o.struct && o.struct.b >= 1 && o.struct.type === n.adjType)) return `Needs a finished ${ITEMS[n.adjType].name} next to it.`;
    if (n.sensorNear && !this.s.machines.some((m) => m.type === 'sensor' && hexDist(cells[m.cell].q, cells[m.cell].r, c.q, c.r) <= n.sensorNear)) return `Needs a Sensor Hair within ${n.sensorNear}.`;
    return null;
  }

  // ---------------------------------------------------------------- player actions
  affordable(cost) {
    if (!cost) return true;
    const R = this.s.res;
    for (const k in cost) if ((R[k] || 0) < cost[k]) return false;
    return true;
  }
  pay(cost) {
    if (!cost) return;
    const R = this.s.res;
    for (const k in cost) { R[k] -= cost[k]; this.spent[k] += cost[k]; }
  }
  costText(cost) {
    return Object.entries(cost || {}).map(([k, v]) => `${v} ${k}`).join(', ');
  }

  check(itemId, i) {
    const s = this.s, def = ITEMS[itemId], c = s.cells[i];
    if (!def || !c) return { ok: false, reason: '' };
    if (c.ring > s.radius) return { ok: false, reason: 'Locked bench. It opens as the meadow climbs the complexity scale.' };
    if (itemId === 'inspect') return { ok: true };
    if (!this.isUnlocked(itemId)) return { ok: false, reason: 'Not researched yet.' };
    const occName = c.plant ? ITEMS[c.plant.type].name : '';
    if (itemId === 'recycle') {
      if (c.mach && this.machineAt(i).type === 'beacon') return { ok: false, reason: 'A royal beacon cannot be removed. Decode it: put sensors, living tiles and decoded machines within 2.' };
      if (c.mach) return { ok: true, what: ITEMS[this.machineAt(i).type].name };
      if (c.struct) return { ok: true, what: ITEMS[c.struct.type].name };
      if (c.plant) return { ok: true, what: occName };
      return { ok: false, reason: 'Nothing here to recycle.' };
    }
    let res = { ok: true };
    if (c.mach && this.machineAt(i).type === 'beacon') return { ok: false, reason: 'A Survey beacon stands here. Decode it first.' };
    if (def.cat === 'life') {
      if (c.mach) return { ok: false, reason: 'A machine stands here.' };
      if (c.plant && c.plant.type !== 'grass') return { ok: false, reason: `${occName} already grows here.` };
      if (c.base === 'pond' && itemId !== 'reed') return { ok: false, reason: 'Open water. Only reeds grow here.' };
      if (!this.substrateOk(def, c)) return { ok: false, reason: `${def.name} only grows on ${def.on.map((x) => (x === 'resin' ? 'secreted resin' : x)).join(', ')}.` };
      res.suit = this.suit(def, c);
      const lim = this.limits(def, c);
      if (lim.length && lim[0].f < 0.75) res.warn = lim[0].t;
    } else if (def.cat === 'machine') {
      if (c.mach) return { ok: false, reason: 'A machine already stands here.' };
      if (c.base === 'pond') return { ok: false, reason: 'Open water.' };
      if (c.struct) return { ok: false, reason: 'A secretion stands here.' };
      if (c.plant && !['grass', 'moss'].includes(c.plant.type)) return { ok: false, reason: `${occName} grows here. Recycle it first.` };
    } else if (def.cat === 'struct' || def.cat === 'arch') {
      if (c.mach) return { ok: false, reason: 'A machine stands here.' };
      if (c.base === 'pond') return { ok: false, reason: 'Open water.' };
      if (c.struct) return { ok: false, reason: 'A secretion already stands here.' };
      if (itemId !== 'lattice' && c.plant && !['grass', 'moss'].includes(c.plant.type)) return { ok: false, reason: `${occName} grows here. Only a Lattice can be secreted over it.` };
      if (!this.secretorInRange(i)) return { ok: false, reason: 'Needs a Secretor within 3 tiles.' };
      if (def.arch) { const why = this.archNeeds(def, c); if (why) return { ok: false, reason: why }; }
    } else if (itemId === 'pond') {
      if (c.base === 'pond') return { ok: false, reason: 'Already a pond.' };
      if (c.base === 'rock') return { ok: false, reason: 'Bedrock cannot be dug.' };
      if (c.mach) return { ok: false, reason: 'A machine stands here.' };
    }
    if (!this.affordable(def.cost)) return { ...res, ok: false, reason: `Needs ${this.costText(def.cost)}.` };
    return res;
  }

  place(itemId, i) {
    const s = this.s, def = ITEMS[itemId], c = s.cells[i];
    const chk = this.check(itemId, i);
    if (!chk.ok) return chk;
    if (itemId === 'inspect') return chk;
    if (itemId === 'recycle') return this.recycle(i);
    this.pay(def.cost);
    s.stats.placed++;
    if (def.cat === 'life') {
      c.plant = { type: itemId, g: 0.1, hp: 0.65, age: 0 };
      s.stats.planted++;
    } else if (def.cat === 'machine') {
      if (c.plant) c.plant = null;
      const m = {
        id: s.nextId++, type: itemId, cell: i, on: true, pow: true, active: false, xp: 0, lvl: 0, dmg: false,
        t: 0, work: 0, out: 0, need: 0, target: -1, hasTarget: true, convert: true, born: s.time,
      };
      s.machines.push(m);
      this.machById.set(m.id, m);
      c.mach = m.id;
      if (itemId === 'battery') s.cap += def.cap;
    } else if (def.cat === 'struct' || def.cat === 'arch') {
      if (itemId !== 'lattice' && c.plant) c.plant = null;
      c.struct = { type: itemId, b: 0, hp: 1 };
    } else if (itemId === 'pond') {
      c.base = 'pond'; c.plant = null; c.struct = null; c.moist = 1; c.h -= 0.12;
    }
    this.recomputeFields();
    this.recount();
    this.emit('placed', { item: itemId, i });
    return chk;
  }

  recycle(i) {
    const s = this.s, c = s.cells[i];
    if (c.mach) {
      const m = this.machineAt(i), def = ITEMS[m.type];
      const refund = {};
      for (const k in def.cost || {}) if (k !== 'energy') refund[k] = Math.floor(def.cost[k] / 2);
      this.grant(refund);
      s.machines.splice(s.machines.indexOf(m), 1);
      this.machById.delete(m.id);
      c.mach = 0;
      if (m.type === 'battery') { s.cap -= def.cap; s.res.energy = Math.min(s.res.energy, s.cap); }
      this.recomputeFields(); this.recount();
      this.emit('removed', { i, kind: 'machine', type: m.type, refund });
      return { ok: true };
    }
    if (c.struct) {
      const def = ITEMS[c.struct.type];
      const refund = { resin: Math.floor((def.cost.resin * Math.max(0.25, c.struct.b)) / 2) };
      this.grant(refund);
      const type = c.struct.type;
      c.struct = null;
      this.recomputeFields(); this.recount();
      this.emit('removed', { i, kind: 'struct', type, refund });
      return { ok: true };
    }
    if (c.plant) {
      const type = c.plant.type;
      c.plant = null;
      this.recount();
      this.emit('removed', { i, kind: 'plant', type, refund: {} });
      return { ok: true };
    }
    return { ok: false, reason: 'Nothing here.' };
  }

  toggle(id) {
    const m = this.machById.get(id);
    if (!m || m.type === 'beacon' || m.type === 'relay') return;
    m.on = !m.on;
    this.recomputeFields();
    this.emit('toggled', { m: id, on: m.on, i: m.cell });
  }
  setConvert(id, v) { const m = this.machById.get(id); if (m) m.convert = v; }
  repairCost(m) { return { resin: Math.ceil(((ITEMS[m.type].cost || {}).resin || 20) * 0.3) }; }
  repair(id) {
    const m = this.machById.get(id);
    if (!m || !m.dmg) return false;
    const cost = this.repairCost(m);
    if (!this.affordable(cost)) return false;
    this.pay(cost);
    m.dmg = false;
    this.emit('repaired', { m: id, i: m.cell });
    return true;
  }

  researchState(id) {
    const s = this.s, r = RESEARCH_BY_ID[id];
    if (s.research[id]) return 'done';
    if (!(r.req || []).every((x) => s.research[x])) return 'locked';
    if (r.tier > this.tierAllowed()) return 'locked';
    if (s.res.signal < this.researchCost(r)) return 'short';
    if (r.extra && !this.affordable(r.extra)) return 'short';
    return 'ready';
  }
  research(id) {
    const s = this.s, r = RESEARCH_BY_ID[id];
    if (this.researchState(id) !== 'ready') return false;
    this.pay({ signal: this.researchCost(r), ...(r.extra || {}) });
    s.research[id] = true;
    if (r.radius) { s.radius = Math.max(s.radius, r.radius); this.recount(); this.emit('land', { radius: s.radius }); }
    this.emit('research', { id });
    return true;
  }

  forecast() {
    const w = this.s.weather;
    return [w.cur, ...w.queue.slice(0, 3)];
  }

  // human-readable status of a plant
  plantStatus(c) {
    const p = c.plant;
    if (!p) return '';
    const def = ITEMS[p.type];
    if (p.fr) return 'Frost-bitten';
    const lim = this.limits(def, c);
    if (lim.length && lim[0].f < 0.6) return lim[0].t;
    if (p.g < 1) return 'Growing';
    return p.hp > 0.75 ? 'Thriving' : 'Mature';
  }
}

export { RESEARCH };
