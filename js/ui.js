// Cybernetic Meadow: interface: HUD, build bar, inspector, tooltips, toasts, tutorial, menus, research tree, field guide.
import {
  ITEMS, CATS, FAUNA, FAUNA_IDS, RESEARCH, RESEARCH_BY_ID, BRANCHES, SEASONS, WEATHER, DAY_LEN, DAYS_PER_SEASON,
  DIFFICULTY, ENDINGS, ABOUT, BASES, SEASON_OBJECTIVES, SPECIES_TOTAL, PLANT_IDS, THEORY,
  NOTES, DISCIPLINES, FUNCTION_WORDS, WORD_SRC, COMPLEXITY, TIER_LEVEL,
} from './data.js';
import { analyse } from './poetry.js';
import { BANDS, HOME_NAMES, hexDist, BIOMASS_CAP } from './sim.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v) => Math.round(v * 100) + '%';
const fmt = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '–');
const roman = ['', 'I', 'II', 'III'];
const REGIME = ['Royal', 'Learning', 'Adapting', 'Nomadic'];

const P = {
  energy: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  biomass: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z"/><path d="M5 19l8-8"/>',
  resin: '<path d="M12 3.5c3 4 6 7.2 6 10.5a6 6 0 0 1-12 0c0-3.3 3-6.5 6-10.5z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/>',
  signal: '<path d="M3 12h3l2-5 3 10 3-8 2 3h5"/>',
  tree: '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="12" r="2"/><path d="M8 6h2a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8M13 12h3"/>',
  guide: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  pause: '<path d="M9 6v12M15 6v12"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  sound: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  inspect: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  recycle: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15"/><path d="M4 20v-5h5"/>',
  clear: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  overcast: '<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z"/>',
  rain: '<path d="M7 14.5h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 14.5z"/><path d="M9 17.5l-1 3M13 17.5l-1 3M17 17.5l-1 3"/>',
  fog: '<path d="M4 8h16M3 12h18M5 16h14M8 20h8"/>',
  storm: '<path d="M7 14h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 14z"/><path d="M12.5 14l-2.5 4h3.5l-2.5 4"/>',
  heat: '<circle cx="12" cy="12" r="5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" stroke-width="2.2"/>',
  frost: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5L12 6l2.5-1.5M9.5 19.5L12 18l2.5 1.5"/>',
  snow: '<path d="M7 13h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 13z"/><circle cx="8" cy="17" r=".8" fill="currentColor"/><circle cx="12" cy="19.5" r=".8" fill="currentColor"/><circle cx="16" cy="17" r=".8" fill="currentColor"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  power: '<path d="M12 3v8"/><path d="M6.5 6.5a8 8 0 1 0 11 0"/>',
  wrench: '<path d="M15 4a5 5 0 0 0-4.6 6.8L4 17.2V20h2.8l6.4-6.4A5 5 0 0 0 20 9l-3 1-2-2 1-3z"/>',
  focus: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z"/>',
  bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  save: '<path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  quill: '<path d="M20 4c-7 1-12 6-14 14l-2 2"/><path d="M6 18c3 0 6-1 8-3M9 13h5M12 9h5"/>',
  compass: '<circle cx="12" cy="12" r="8"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
};
function icon(name, extra = '') { return `<svg class="i ${extra}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`; }
function iconEl(name) { const t = document.createElement('template'); t.innerHTML = icon(name); return t.content.firstChild; }
const WX_ICON = { clear: 'clear', overcast: 'overcast', rain: 'rain', fog: 'fog', storm: 'storm', heat: 'heat', frost: 'frost', snow: 'snow' };
const RES_C = { energy: 'var(--c-energy)', biomass: 'var(--c-biomass)', resin: 'var(--c-resin)', signal: 'var(--c-signal)' };
const OVERLAYS = [['none', 'No overlay'], ['stri', 'Gridded ground'], ['moist', 'Moisture'], ['fert', 'Fertility'], ['tox', 'Toxicity'], ['shade', 'Shade'], ['noise', 'Noise'], ['tend', 'Tended']];
const OV_GRAD = { stri: ['#4f6a4a', '#c06a48'], moist: ['#6b5a3a', '#2f6f9a'], fert: ['#4a4a46', '#6fa34a'], tox: ['#3d5a48', '#c9a83a'], shade: ['#c9c39a', '#2a3a3a'], noise: ['#2c3a34', '#e0604f'], tend: ['#3a3f3c', '#58d0b0'] };
const costHTML = (cost, sim) => Object.entries(cost || {}).map(([k, v]) => `<span class="${sim && (sim.s.res[k] || 0) < v ? 'no' : ''}" style="color:${sim && (sim.s.res[k] || 0) < v ? '' : RES_C[k]}">${v} ${k}</span>`).join('');

// ---------------------------------------------------------------- tutorial
const TUT = [
  { title: 'A quarry floor', text: 'This plot is the floor of an abandoned quarry: dry, poor and toxic. You will build a meadow on it in which machines and living things adjust to each other.', sub: 'Left-drag to orbit · right-drag to pan · scroll to zoom · WASD to move · Q/E to turn.', next: true },
  { title: 'Read the ground', text: 'Click any tile to inspect it. Every tile has moisture, fertility and toxicity. Plants grow only where those suit them.', wait: (u) => u.inspectedOnce },
  { title: 'Energy', text: 'Machines need energy. Open Machines and place a Solar Membrane on any open tile.', wait: (u, c) => (c.machines.membrane || 0) >= 1, hl: '[data-item="membrane"]', cat: 'machine' },
  { title: 'Water', text: 'Place a Fog Condenser near the centre. It pulls water out of the air and wets the ground within 2 tiles. Highlighted tiles are good spots.', wait: (u, c) => (c.machines.condenser || 0) >= 1, hl: '[data-item="condenser"]', cat: 'machine', hint: 'center' },
  { title: 'Pioneer cover', text: 'Open Life and plant Moss on 3 tiles beside the condenser. Hold the mouse button and drag to plant several at once.', sub: 'With a plant selected, tiles are tinted by fit: green is good, amber is marginal.', wait: (u, c) => (c.plants.moss || 0) >= 3, hl: '[data-item="moss"]', cat: 'life' },
  { title: 'Reading life', text: 'Place a Sensor Hair next to the moss. It reads every living tile within 2 and produces Signal, which pays for research. Machines inside its range attune three times faster.', wait: (u, c) => (c.machines.sensor || 0) >= 1, hl: '[data-item="sensor"]', cat: 'machine', hint: 'nearLife' },
  { title: 'Fix the soil', text: 'Plant Clover on 2 tiles. It adds fertility to the ground and is food for grazers and, later, hares. It needs toxicity under 50%.', wait: (u, c) => (c.plants.clover || 0) >= 2, hl: '[data-item="clover"]', cat: 'life' },
  { title: 'Harvest', text: 'Place a Grazer among your plants. Its rover cuts mature plants within 2 tiles and brings back biomass. Cut plants regrow.', wait: (u, c) => (c.machines.grazer || 0) >= 1, hl: '[data-item="grazer"]', cat: 'machine', hint: 'nearLife' },
  { title: 'Secretion', text: 'Place a Secretor. It turns biomass into resin, one for one, and extrudes structures on tiles within 3.', wait: (u, c) => (c.machines.secretor || 0) >= 1, hl: '[data-item="secretor"]', cat: 'machine', hint: 'center' },
  { title: 'Build by secretion', text: 'Open Secretions and place a Lattice inside the Secretor’s range (tinted). The arm extrudes it over about ten seconds. Ferns and wildflowers climb lattices; birds perch on them.', wait: (u, c) => (c.structs.lattice || 0) + c.blueprints >= 1, hl: '[data-item="lattice"]', cat: 'struct' },
  { title: 'Royal and nomadic', text: 'Every machine starts Royal (rust ring): it runs a fixed program: strong, but loud, and it lays a grid over the ground around it. With plants around it, a machine learns: Learning, then Adapting, then Nomadic (teal ring). A Nomadic machine is quiet, adjusts to the ground, opens it up again and helps nearby plants grow.', sub: 'Gridded ground pulls machines back to Royal. From day 4 the Survey drops beacons that do the same; put a Sensor Hair and plants next to a beacon to take it over.', next: true },
  { title: 'The Homeostat', text: 'Top right: four essential variables: Water, Energy, Soil and Quiet. Keep each needle inside its green band. Mutuality, below, rises with living cover, species diversity, machine–life coupling and how many needles are in band.', next: true, hl: '#homeostat' },
  { title: 'Time', text: 'Bottom left: Space pauses; 2× and 4× speed up growth. A day lasts one minute at 1×, and a season six days.', next: true, hl: '#speed' },
  { title: 'Research', text: 'Once you have 18 Signal, open the Protocol Tree (R) and unlock something. Root Storage and Shade Flora are cheap first picks.', wait: (u, c, s) => Object.keys(s.research).length >= 2, hl: '#btn-research' },
  { title: 'The year', text: 'Each season sets three objectives (top left), and the Next step card below them always suggests one useful move. After winter the meadow is assessed. The Field Guide (G) lists what each animal needs.', sub: 'The Notebook (N) collects short field notes as you play, and the words your meadow drops. You can make poems from them. None of it is required.', next: true, hl: '#objectives' },
];

// ---------------------------------------------------------------- UI
export class UI {
  constructor(game) {
    this.g = game;
    this.tool = null;
    this.cat = 'life';
    this.sel = -1;
    this.hover = -1;
    this.thumbs = {};
    this.modals = [];
    this.refreshT = 0;
    this.keys = new Set();
    this.inspectedOnce = false;
    this.suitT = 0;
    this.toastSeen = {};
    this.lastRes = {};
  }

  get sim() { return this.g.sim; }
  get R() { return this.g.renderer; }
  modalOpen() { return this.modals.length > 0; }

  init(thumbs) {
    this.thumbs = thumbs;
    this.buildMenu();
    this.buildCtl();
    this.buildBuildBar();
    this.buildHomeostat();
    this.buildRes();
    this.bindInput();
  }
  thumb(id) { return this.thumbs[id] || ''; }

  // ---------------------------------------------------------------- static HUD parts
  buildMenu() {
    const m = $('#menu');
    m.innerHTML = '';
    const b = (id, ic, label, key, fn) => h('button', { class: 'iconbtn', id, title: `${label} (${key})`, 'aria-label': label, html: icon(ic), onclick: () => { this.g.audio.sfx('click'); fn(); } });
    m.append(
      b('btn-research', 'tree', 'Protocol Tree', 'R', () => this.openResearch()),
      b('btn-notebook', 'quill', 'Notebook: field notes and poems', 'N', () => this.openNotebook()),
      b('btn-guide', 'guide', 'Field Guide', 'G', () => this.openGuide()),
      b('btn-sound', this.g.settings.muted ? 'mute' : 'sound', 'Sound', 'M', () => this.toggleMute()),
      b('btn-menu', 'menu', 'Menu', 'Esc', () => this.openPause()),
    );
  }
  toggleMute() {
    const s = this.g.settings;
    s.muted = !s.muted;
    this.g.audio.setMuted(s.muted);
    this.g.saveSettings();
    $('#btn-sound').innerHTML = icon(s.muted ? 'mute' : 'sound');
  }
  buildCtl() {
    const c = $('#ctl');
    c.innerHTML = '';
    const sp = h('div', { id: 'speed' });
    const btn = (n, label, html) => h('button', { 'data-speed': n, title: label, 'aria-label': label, html, onclick: () => { this.g.audio.sfx('click'); if (n === 0) this.g.togglePause(); else this.g.setSpeed(n); } });
    sp.append(btn(0, 'Pause (Space)', icon('pause')), btn(1, 'Normal speed', '1×'), btn(2, 'Fast', '2×'), btn(4, 'Fastest', '4×'));
    const sel = h('select', { id: 'overlay', 'aria-label': 'Field overlay', onchange: (e) => this.setOverlay(e.target.value) }, ...OVERLAYS.map(([v, l]) => h('option', { value: v }, l)));
    const legend = h('div', { class: 'legend', id: 'legend', hidden: true });
    c.append(sp, h('div', { class: 'ovl' }, h('span', {}, 'View'), sel), legend);
  }
  setOverlay(v) {
    this.R.setOverlay(v);
    $('#overlay').value = v;
    const lg = $('#legend');
    if (v === 'none') lg.hidden = true;
    else { lg.hidden = false; lg.style.background = `linear-gradient(90deg, ${OV_GRAD[v][0]}, ${OV_GRAD[v][1]})`; }
  }
  buildBuildBar() {
    const b = $('#build');
    b.innerHTML = '';
    const tabs = h('div', { class: 'tabs', role: 'tablist' });
    for (const c of CATS) tabs.append(h('button', { class: 'tab', role: 'tab', 'data-cat': c.id, 'aria-selected': String(c.id === this.cat), onclick: () => { this.g.audio.sfx('click'); this.setCat(c.id); } }, c.name, h('span', { class: 'n' }, String(c.items.length))));
    tabs.append(h('div', { class: 'hint', html: '<span class="kbd">Tab</span> category <span class="kbd">1–9</span> item <span class="kbd">Esc</span> cancel · right-drag orbits while building' }));
    const cards = h('div', { class: 'cards', id: 'cards' });
    b.append(tabs, cards);
    this.renderCards();
  }
  setCat(id) {
    this.cat = id;
    $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.cat === id)));
    this.renderCards();
  }
  renderCards() {
    const wrap = $('#cards');
    wrap.innerHTML = '';
    const cat = CATS.find((c) => c.id === this.cat);
    cat.items.forEach((id, k) => {
      const def = ITEMS[id];
      const img = this.thumb(id) ? h('img', { src: this.thumb(id), alt: '' }) : h('div', { class: 'ico', html: icon(id === 'inspect' ? 'inspect' : id === 'recycle' ? 'recycle' : 'leaf') });
      const card = h('button', { class: 'card', 'data-item': id, 'aria-pressed': String(this.tool === id), 'aria-label': def.name,
        onclick: () => this.selectTool(this.tool === id ? null : id),
        onmouseenter: (e) => { this.g.audio.sfx('hover'); this.showItemTip(id, e.currentTarget); },
        onmouseleave: () => this.hideTip(),
      }, h('span', { class: 'hk' }, String(k + 1)), img, h('span', { class: 'nm' }, def.name), h('span', { class: 'cost', html: def.cost ? costHTML(def.cost) : '<span>&nbsp;</span>' }));
      wrap.append(card);
    });
    this.refreshCards();
  }
  refreshCards() {
    if (!this.sim) return;
    $$('#cards .card').forEach((c) => {
      const id = c.dataset.item, def = ITEMS[id];
      const unlocked = this.sim.isUnlocked(id);
      c.classList.toggle('locked', !unlocked);
      c.setAttribute('aria-pressed', String(this.tool === id));
      const cost = c.querySelector('.cost');
      if (def.cost) {
        const html = costHTML(def.cost, this.sim);
        if (cost.innerHTML !== html) cost.innerHTML = html;
      }
    });
  }
  buildRes() {
    const r = $('#res');
    r.innerHTML = '';
    for (const k of ['energy', 'biomass', 'resin', 'signal']) {
      r.append(h('div', { class: 'rpill', 'data-res': k, title: k[0].toUpperCase() + k.slice(1), html: `<span style="color:${RES_C[k]}">${icon(k)}</span><b>0</b><span>±0.0/s</span>`,
        onmouseenter: (e) => this.showResTip(k, e.currentTarget), onmouseleave: () => this.hideTip() }));
    }
  }
  buildHomeostat() {
    const el = $('#homeostat');
    const gauge = (k) => {
      const [lo, hi] = BANDS[k];
      const P2 = (v) => { const a = Math.PI * (1 - Math.min(1, Math.max(0, v))); return [50 + 40 * Math.cos(a), 46 - 40 * Math.sin(a)]; };
      const [x0, y0] = P2(lo), [x1, y1] = P2(Math.min(1, hi));
      const ticks = [0, 0.25, 0.5, 0.75, 1].map((v) => { const a = Math.PI * (1 - v); return `<line x1="${50 + 34 * Math.cos(a)}" y1="${46 - 34 * Math.sin(a)}" x2="${50 + 38 * Math.cos(a)}" y2="${46 - 38 * Math.sin(a)}" stroke="#4a5a4c" stroke-width="1"/>`; }).join('');
      return `<div class="gauge" data-g="${k}"><svg viewBox="0 0 100 52"><path d="M10 46 A40 40 0 0 1 90 46" fill="none" stroke="#26322a" stroke-width="7" stroke-linecap="round"/>
        <path d="M${x0} ${y0} A40 40 0 0 1 ${x1} ${y1}" fill="none" stroke="#3f6a3a" stroke-width="7"/>${ticks}
        <g class="needle"><line x1="50" y1="46" x2="15" y2="46" stroke="#e8f2c8" stroke-width="2.2" stroke-linecap="round"/></g><circle cx="50" cy="46" r="3.5" fill="#e8f2c8"/></svg>
        <div class="lb"><b>${HOME_NAMES[k]}</b><span>–</span></div></div>`;
    };
    el.innerHTML = `<div class="ph"><h2>Homeostat</h2><span class="eyebrow">Essential variables</span></div>
      <div class="pb"><div class="gauges">${[0, 1, 2, 3].map(gauge).join('')}</div>
      <div class="mut" id="mut" title="Mutuality"><div class="big mono">0<small>/100</small></div><div class="mparts"></div></div>
      <div class="survey" id="survey"></div>
      <div id="auto" hidden style="margin-top:8px"></div></div>`;
    $$('.gauge', el).forEach((g) => {
      const k = +g.dataset.g;
      g.addEventListener('mouseenter', () => this.showTip(g, `<b>${HOME_NAMES[k]}</b>${this.homeText(k)}`));
      g.addEventListener('mouseleave', () => this.hideTip());
    });
    $('#mut').addEventListener('mouseenter', (e) => this.showTip(e.currentTarget, `<b>Mutuality</b><p>The game’s main measure. It combines living cover, species diversity (counted double), coupling between machines and life (machines attuned, plants tended), and how many essential variables are in band. Any weak part drags the whole score down.</p><p>Hold 80 for a full day after researching the Autonomous Meadow to finish the protocol.</p>`));
    $('#mut').addEventListener('mouseleave', () => this.hideTip());
    $('#survey').addEventListener('mouseenter', (e) => this.showTip(e.currentTarget, `<b>The Survey</b><p>Every few days the Survey drops beacons. A beacon grids the ground within 2 tiles and turns nearby machines back to Royal. It cannot be removed: take it over with a Sensor Hair, plants and learning machines within 2. A taken beacon becomes your Nomad Relay.</p><p>Pressure rises a little each day and by half a point per beacon you take; it falls when all four gauges are in band and no beacon stands. Variety is your species and learned machine types against the Survey’s beacons and pressure: more variety takes beacons faster.</p>`));
    $('#survey').addEventListener('mouseleave', () => this.hideTip());
  }
  homeText(k) {
    return [
      '<p>Average soil moisture over open ground. Band 35–75%. Raise with condensers, rain, ponds, gutters, moss and ferns. Plants dry out below the band.</p>',
      '<p>Stored energy as a share of capacity. Band above 15%, and no machine short of power. Membranes stop at night: add batteries, digesters or wind spires.</p>',
      '<p>Fertility and absence of toxins, averaged over open ground. Band above 50%. Raise with moss, clover, reeds, scrubbers and digesters.</p>',
      '<p>One minus the average machine noise where plants live. Band above 70%. Attuned machines are quieter. Animals avoid noise.</p>',
    ][k];
  }

  // ---------------------------------------------------------------- binding a sim
  bindSim(sim) {
    const on = (ev, fn) => sim.on(ev, fn);
    const A = this.g.audio;
    on('survey', ({ k, first, cells }) => {
      A.sfx('survey');
      this.banner('Royal science', first ? 'The Survey arrives' : `Survey: ${k} beacon${k > 1 ? 's' : ''}`);
      this.toast({ kind: 'bad', img: this.thumb('beacon'), title: first ? 'The Survey has dropped a beacon' : `The Survey dropped ${k} beacon${k > 1 ? 's' : ''}`, text: first ? 'It grids the ground within 2 tiles and turns nearby machines back to Royal. You cannot remove it. Take it over: put a Sensor Hair and plants within 2 of it. Click to look.' : 'Take them over before they spread. Click to look.', ttl: first ? 14000 : 7000, onclick: () => { this.R.focus(cells[0]); this.select(cells[0]); } });
    });
    on('decoded', ({ i }) => { A.sfx('decoded'); this.toast({ kind: 'good', img: this.thumb('relay'), title: 'Beacon taken over', text: 'It is now a Nomad Relay: it opens gridded ground within 2 and produces Signal. +10 signal. The Survey will push a little harder.', onclick: () => this.R.focus(i) }); if (this.sel === i) this.inspSig = ''; });
    on('beaconSpread', ({ i }) => { A.sfx('warn'); this.toast({ kind: 'bad', img: this.thumb('beacon'), title: 'A beacon spread', text: 'An undecoded beacon placed another next to it.', onclick: () => this.R.focus(i) }); });
    on('captured', ({ m, lvl, beacon }) => { A.sfx('captured'); const now = performance.now(); if (!this.capT || now - this.capT > 8000) { this.capT = now; const mm = sim.machById.get(m); this.toast({ kind: 'warn', icon: 'alert', title: `${mm ? ITEMS[mm.type].name : 'Machine'} pulled back: now ${REGIME[lvl]}`, text: beacon ? 'A Survey beacon is turning it back to Royal.' : 'Gridded ground is turning it back to Royal. Plant around it.', ttl: 5000 }); } });
    on('overcoded', () => A.sfx('captured'));
    on('species', ({ id }) => { this.toast({ kind: 'good', img: this.thumb(id), title: `New species: ${FAUNA[id].name}`, text: FAUNA[id].desc }); A.sfx('species'); A.note('species'); });
    on('returned', ({ id }) => this.toast({ kind: 'info', img: this.thumb(id), title: `${FAUNA[id].name} returned`, ttl: 3500 }));
    on('left', ({ id }) => this.toast({ kind: 'warn', img: this.thumb(id), title: `${FAUNA[id].name} left the meadow`, text: 'Their habitat no longer holds. See the Field Guide.', ttl: 5000 }));
    on('objDone', (it) => { this.toast({ kind: 'good', icon: 'check', title: 'Objective complete', text: `${it.text} · ${this.rewardText(it.reward)}` }); A.sfx('objective'); this.flashObj(it.id); });
    on('objFail', (it) => this.toast({ kind: 'bad', icon: 'x', title: 'Objective missed', text: it.text }));
    on('seasonComplete', (set) => { this.toast({ kind: 'good', icon: 'check', title: `${set.title}: all objectives met`, text: `Bonus ${this.rewardText(set.bonus)}` }); });
    on('research', ({ id }) => { const r = RESEARCH_BY_ID[id]; this.toast({ kind: 'good', icon: 'tree', title: `Protocol unlocked: ${r.name}`, text: r.desc }); A.sfx('research'); this.renderCards(); });
    on('attune', ({ m, lvl }) => { A.sfx('attune'); if (lvl >= 2 || !this.toastSeen.attune) { this.toastSeen.attune = true; const mm = sim.machById.get(m); this.toast({ kind: 'info', icon: 'signal', title: `${mm ? ITEMS[mm.type].name : 'Machine'} is now ${REGIME[lvl]}`, text: lvl === 1 ? 'It reads the tiles around it, runs quieter, opens gridded ground and helps plants within 2 grow. Output dips while Learning and is highest when Nomadic.' : '', ttl: 4500 }); } });
    on('event', ({ text, i }) => { this.toast({ kind: 'warn', icon: 'alert', title: 'Event', text, onclick: () => this.R.focus(i) }); A.sfx('warn'); });
    on('damage', ({ text, i }) => { this.toast({ kind: 'bad', icon: 'bolt', title: 'Storm damage', text, onclick: () => { this.R.focus(i); this.select(i); } }); });
    on('destroyed', ({ text }) => this.toast({ kind: 'bad', icon: 'bolt', title: 'Destroyed', text }));
    on('hint', ({ id, text }) => { if (this.g.settings.hints) this.toast({ kind: 'tip', icon: 'bulb', title: 'Tip', text, ttl: 9000 }); if (id === 'brownout') A.sfx('brownout'); });
    on('mutMilestone', (t) => { this.toast({ kind: 'good', icon: 'signal', title: `Mutuality ${t}`, text: t >= 75 ? 'The meadow is close to running itself.' : t >= 50 ? 'Machines and life are coupled across most of the plot.' : 'The first couplings between machines and life are holding.' }); A.sfx('objective'); });
    on('soil', () => { if (!this.toastSeen.soil) { this.toastSeen.soil = true; this.toast({ kind: 'good', icon: 'leaf', title: 'Soil has formed', text: 'Rubble with fertility over 32% and toxicity under 30% turns to soil. Grass seeds itself there, and birches need it.' }); } });
    on('predation', () => { if (!this.toastSeen.pred) { this.toastSeen.pred = true; this.toast({ kind: 'info', img: this.thumb('fox'), title: 'A fox took a hare', text: 'Foxes keep hares from stripping the cover.' }); } });
    on('land', () => {});
    on('weather', (w) => { if (['storm', 'heat', 'frost', 'snow'].includes(w)) this.toast({ kind: 'warn', icon: WX_ICON[w], title: WEATHER[w].name, text: { storm: 'Lightning may strike machines and secretions.', heat: 'Evaporation is up 60%.', frost: 'Tender plants lose health in the cold hours.', snow: 'Snow: frost all day, little sun.' }[w], ttl: 4500 }); });
    on('placed', ({ item }) => { const c = ITEMS[item].cat; A.sfx(c === 'life' ? 'plant' : c === 'struct' ? 'struct' : item === 'pond' ? 'pond' : 'place'); });
    on('removed', () => A.sfx('remove'));
    on('structDone', () => A.sfx('structDone'));
    on('repaired', () => A.sfx('repair'));
    on('mature', () => A.note('mature'));
    on('harvest', () => A.sfx('harvest'));
    on('season', (d) => { this.note('season:' + d.season); this.onSeason(d); });
    on('complexity', ({ level, name, grew, radius }) => {
      this.note('complexity:' + level);
      A.sfx('research');
      this.banner(`Complexity ${level}`, name);
      const tierLv = TIER_LEVEL.indexOf(level);
      this.toast({ kind: 'good', icon: 'tree', title: `Complexity ${level}: ${name}`, text: `${COMPLEXITY[level - 1].desc}${tierLv > 0 ? ` Research tier ${['', 'I', 'II', 'III', 'IV'][tierLv]} is open.` : ''}${grew ? ` A quarry bench is reclaimed (radius ${radius}).` : ''} +${10 * level} signal.`, ttl: 9000 });
      this.renderCards();
    });
    on('placed', ({ item }) => this.note('placed:' + item));
    on('structDone', ({ type }) => this.note('structDone:' + type));
    on('species', ({ id }) => this.note('species:' + id));
    on('weather', (w) => { if (w === 'heat' && sim.s.notes.evaporation) this.note('weather:heat2'); this.note('weather:' + w); });
    on('research', ({ id }) => this.note('research:' + id));
    on('survey', () => this.note('survey'));
    on('beacon', () => this.note('gridded'));
    on('decoded', () => { this.note('decoded'); if (sim.s.royal.decoded >= 2) this.note('decoded2'); });
    on('captured', () => this.note('captured'));
    on('attune', () => this.note('attune'));
    on('soil', () => this.note('soil'));
    on('hint', ({ id }) => { if (id === 'brownout') this.note('brownout'); });
    on('mutMilestone', (t) => { if (t >= 25) this.note('mut25'); });
    on('word', () => { this.note('word'); this.wordsDirty = true; });
    on('poem', () => { this.note(sim.s.poems.length >= 2 ? 'poem2' : 'poem'); });
    on('ending', (d) => this.onEnding(d));
    on('day', () => this.g.autosave());
    this.sel = -1;
    this.setTool(null);
    this.setOverlay('none');
    this.renderCards();
    this.comp = { lines: [[]], cur: 0 };
    this.noteQueue = [];
    setTimeout(() => this.note('start'), 4000);
  }
  rewardText(r) { return Object.entries(r || {}).map(([k, v]) => `+${v} ${k}`).join(', '); }

  // ---------------------------------------------------------------- tools & selection
  selectTool(id) {
    if (id && !this.sim.isUnlocked(id)) {
      const def = ITEMS[id];
      const r = RESEARCH.find((x) => (x.unlocks || []).includes(id));
      this.toast({ kind: 'info', icon: 'tree', title: `${def.name} is locked`, text: r ? `Research “${r.name}” in the Protocol Tree (${this.sim.researchCost(r)} signal).` : '', ttl: 3500 });
      this.g.audio.sfx('invalid');
      return;
    }
    this.g.audio.sfx('click');
    this.setTool(id);
  }
  setTool(id) {
    this.tool = id === 'inspect' ? null : id;
    const ctl = this.R.ctl;
    if (this.tool) ctl.mouseButtons = { LEFT: -1, MIDDLE: 1, RIGHT: 0 };
    else ctl.mouseButtons = { LEFT: 0, MIDDLE: 1, RIGHT: 2 };
    if (this.tool) { const c = CATS.find((c) => c.items.includes(this.tool)); if (c && c.id !== this.cat) this.setCat(c.id); }
    this.refreshCards();
    this.suitT = 1;
    this.updateRange();
    this.R.setGhost(null);
    document.body.style.cursor = this.tool ? 'crosshair' : '';
  }
  select(i) {
    this.sel = i;
    this.R.setSelected(i);
    this.inspSig = '';
    this.renderInspector();
    this.updateRange();
  }

  updateRange() {
    if (!this.sim || !this.R.tiles) return;
    const s = this.sim.s, cells = s.cells, tool = this.tool, def = tool ? ITEMS[tool] : null;
    let list = [];
    if (def && def.cat === 'life') {
      for (const c of cells) {
        if (c.ring > s.radius) continue;
        const chk = this.sim.check(tool, c.i);
        if (!chk.ok && !(chk.reason || '').startsWith('Needs')) continue;
        if (c.plant && c.plant.type !== 'grass') continue;
        const sv = chk.suit ?? 0;
        if (sv >= 0.75) list.push({ i: c.i, color: '#7fd05a' });
        else if (sv >= 0.45) list.push({ i: c.i, color: '#e0b04a' });
      }
    } else if (def && def.cat === 'struct') {
      const seen = new Set();
      for (const m of s.machines) if (m.type === 'secretor') for (const { i } of this.sim.within(m.cell, 3)) if (!seen.has(i) && cells[i].ring <= s.radius) { seen.add(i); list.push({ i, color: '#e8d49a' }); }
    } else if (def && def.cat === 'machine' && this.hover >= 0 && def.radius) {
      list = this.sim.within(this.hover, def.radius).filter(({ i }) => cells[i].ring <= s.radius).map(({ i }) => ({ i }));
    } else if (!tool && this.sel >= 0 && cells[this.sel].mach) {
      const m = this.sim.machineAt(this.sel), r = ITEMS[m.type].radius || 0;
      if (r) list = this.sim.within(this.sel, r).filter(({ i }) => cells[i].ring <= s.radius).map(({ i }) => ({ i, color: '#7fe0c0' }));
    }
    if (!list.length && this.tutHint) list = this.tutHint.map((i) => ({ i, color: '#f0b347' }));
    this.R.setRange(list);
  }

  bindInput() {
    const cv = this.R.canvas;
    let down = null, painting = false, lastPaint = -1;
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => {
      if (this.g.mode !== 'play' || this.modalOpen()) return;
      this.g.audio.init();
      down = { x: e.clientX, y: e.clientY, b: e.button };
      if (e.button === 0 && this.tool) {
        const i = this.R.pick(e.clientX, e.clientY);
        if (i >= 0) { this.apply(i, true); lastPaint = i; }
        const cat = ITEMS[this.tool]?.cat;
        painting = cat === 'life' || this.tool === 'recycle' || this.tool === 'lattice' || this.tool === 'gutter';
      }
    });
    cv.addEventListener('pointermove', (e) => {
      if (this.g.mode !== 'play') return;
      this.mouse = { x: e.clientX, y: e.clientY };
      const i = this.R.pick(e.clientX, e.clientY);
      if (i !== this.hover) {
        this.hover = i;
        this.onHoverCell(i);
        if (painting && (e.buttons & 1) && i >= 0 && i !== lastPaint) { this.apply(i, false); lastPaint = i; }
      }
      this.positionTip();
    });
    window.addEventListener('pointerup', (e) => {
      if (down && e.button === 0 && !this.tool && this.g.mode === 'play' && !this.modalOpen()) {
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && e.target === cv) {
          const i = this.R.pick(e.clientX, e.clientY);
          if (i >= 0) { this.select(i); this.inspectedOnce = true; this.g.audio.sfx('click'); } else this.select(-1);
        }
      }
      if (down && e.button === 2 && this.tool && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) this.setTool(null);
      down = null; painting = false; lastPaint = -1;
    });
    cv.addEventListener('pointerleave', () => { this.hover = -1; this.R.setHover(-1); this.R.setGhost(null); this.hideTip(); });
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  apply(i, click) {
    const tool = this.tool, res = this.sim.place(tool, i);
    if (res.ok) {
      if (tool === 'recycle' || ITEMS[tool].cat !== 'life') this.inspSig = '';
      if (this.sel === i) this.renderInspector(true);
      this.onHoverCell(i);
      this.updateRange();
    } else if (click) {
      this.g.audio.sfx('invalid');
      this.flashTip(res.reason);
    }
  }

  onHoverCell(i) {
    const s = this.sim.s;
    if (i < 0) { this.R.setHover(-1); this.R.setGhost(null); this.hideTip(); return; }
    const c = s.cells[i];
    let valid = true, html = '';
    if (this.tool) {
      const def = ITEMS[this.tool], chk = this.sim.check(this.tool, i);
      valid = chk.ok;
      html = `<b>${def.name}</b>`;
      if (!chk.ok) html += `<p class="bad">${esc(chk.reason)}</p>`;
      else if (this.tool === 'recycle') html += `<p>Remove ${esc(chk.what)}${c.mach || c.struct ? ' (returns half its resin)' : ''}.</p>`;
      if (chk.suit !== undefined) {
        const cls = chk.suit >= 0.75 ? 'good' : chk.suit >= 0.45 ? 'warnc' : 'bad';
        html += `<div class="row"><span>Fit</span><span class="${cls}">${pct(chk.suit)}</span></div>`;
        if (chk.warn) html += `<p class="warnc">${esc(chk.warn)}</p>`;
      }
      if (chk.ok) { const pv = this.preview(this.tool, i); if (pv) html += pv; }
      this.R.setGhost(this.tool, i, valid);
      if (def.cat === 'machine' && def.radius) this.updateRange();
    } else {
      html = this.cellSummary(c);
      this.R.setGhost(null);
    }
    this.R.setHover(i, valid);
    this.showTipAtMouse(html);
  }

  cellSummary(c) {
    const s = this.sim.s;
    if (c.ring > s.radius) return `<b>Locked bench</b><p>Opens when the meadow reaches the next rung of the complexity scale.</p>`;
    let t = `<b>${BASES[c.base].name}</b>`;
    if (c.mach) { const m = this.sim.machineAt(c.i); t = `<b>${ITEMS[m.type].name}</b><p>${this.machineState(m).label}${m.type === 'beacon' ? ` · ${pct(m.dec || 0)} decoded` : m.type === 'relay' ? '' : ` · ${REGIME[m.lvl]}`}</p>`; }
    else if (c.struct) t += `<p>${ITEMS[c.struct.type].name}${c.struct.b < 1 ? ` · ${pct(c.struct.b)} secreted` : ''}</p>`;
    if (c.plant) t += `<p>${ITEMS[c.plant.type].name} · ${pct(Math.min(1, c.plant.g))} grown · ${pct(c.plant.hp)} health</p>`;
    t += `<div class="row"><span>moist ${pct(c.moist)}</span><span>fert ${pct(c.fert)}</span><span>tox ${pct(c.tox)}</span><span>gridded ${pct(c.stri)}</span></div>`;
    return t;
  }

  onKey(e) {
    const k = e.key.toLowerCase();
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) { if (k === 'escape') e.target.blur(); return; }
    if (k === 'escape') {
      e.preventDefault();
      if (this.modals.length) { const top = this.modals[this.modals.length - 1]; if (top.closable !== false) top.close(); return; }
      if (this.g.mode !== 'play') return;
      if (this.tool) { this.setTool(null); return; }
      if (this.sel >= 0) { this.select(-1); return; }
      this.openPause();
      return;
    }
    if (this.g.mode !== 'play' || this.modals.length) return;
    this.keys.add(k);
    if (k === ' ') { e.preventDefault(); this.g.togglePause(); return; }
    if (k === 'tab') { e.preventDefault(); const idx = CATS.findIndex((c) => c.id === this.cat); this.setCat(CATS[(idx + (e.shiftKey ? CATS.length - 1 : 1)) % CATS.length].id); this.g.audio.sfx('click'); return; }
    if (/^[1-9]$/.test(k)) { const cat = CATS.find((c) => c.id === this.cat); const id = cat.items[+k - 1]; if (id) this.selectTool(this.tool === id ? null : id); return; }
    if (k === 'r') return this.openResearch();
    if (k === 'g') return this.openGuide();
    if (k === 'n') return this.openNotebook();
    if (k === 'm') return this.toggleMute();
    if (k === 'o') { const idx = OVERLAYS.findIndex(([v]) => v === this.R.overlay); this.setOverlay(OVERLAYS[(idx + 1) % OVERLAYS.length][0]); return; }
    if (k === 'x' || k === 'delete' || k === 'backspace') return this.selectTool('recycle');
    if (k === 'i') return this.setTool(null);
    if (k === '[' || k === ',' || k === '-') return this.g.setSpeed(this.g.speed === 4 ? 2 : 1);
    if (k === ']' || k === '.' || k === '=') return this.g.setSpeed(this.g.speed === 1 ? 2 : 4);
    if (k === 'f' && this.sel >= 0) return this.R.focus(this.sel);
    if (k === 'home') return this.R.resetCamera();
  }

  // ---------------------------------------------------------------- per frame
  frame(dt) {
    if (this.g.mode !== 'play' || !this.sim) return;
    // keyboard camera
    const K = this.keys, sp = 9 * dt;
    let dx = 0, dz = 0;
    if (K.has('w') || K.has('arrowup')) dz += sp;
    if (K.has('s') || K.has('arrowdown')) dz -= sp;
    if (K.has('a') || K.has('arrowleft')) dx -= sp;
    if (K.has('d') || K.has('arrowright')) dx += sp;
    if (dx || dz) this.R.panBy(dx, dz);
    if (K.has('q')) this.R.rotateBy(dt * 1.4);
    if (K.has('e')) this.R.rotateBy(-dt * 1.4);
    if (K.has('z')) this.R.zoomBy(1 - dt * 1.5);
    if (K.has('c')) this.R.zoomBy(1 + dt * 1.5);
    this.refreshT += dt;
    if (this.refreshT >= 0.2) {
      this.refreshT = 0;
      this.renderClock(); this.renderRes(); this.renderHome(); this.renderComplexity(); this.renderObjectives(); this.renderInspector(); this.refreshCards(); this.renderSpeed();
      this.tutorialTick();
      this.advT = (this.advT || 0) + 1;
      if (this.advT >= 4) {
        this.advT = 0;
        this.renderAdvisor();
        const s = this.sim.s, c = this.sim.counts;
        if (c.species >= 7) this.note('species7');
        if ((this.sim.gaia || 0) >= 0.18) this.note('gaia');
        if (s.day >= 1) this.note('homeostat');
        const unread = Object.values(s.notes).filter((n) => !n.read).length;
        const nb = $('#btn-notebook');
        if (nb && !!nb.querySelector('.dot') !== unread > 0) { if (unread) nb.append(h('span', { class: 'dot' })); else nb.querySelector('.dot').remove(); }
      }
      const anyReady = RESEARCH.some((r) => this.sim.researchState(r.id) === 'ready');
      const rb = $('#btn-research');
      if (rb && !!rb.querySelector('.dot') !== anyReady) { if (anyReady) rb.append(h('span', { class: 'dot' })); else rb.querySelector('.dot').remove(); }
      if (this.hover >= 0 && this.mouse && !this.tool) this.showTipAtMouse(this.cellSummary(this.sim.s.cells[this.hover]));
    }
    this.suitT += dt;
    if (this.suitT >= 1.2) { this.suitT = 0; this.updateRange(); }
    this.tickToasts(dt);
  }

  renderSpeed() {
    const g = this.g;
    $$('#speed button').forEach((b) => { const n = +b.dataset.speed; b.setAttribute('aria-pressed', String(n === 0 ? g.paused : !g.paused && g.speed === n)); });
    const pb = $('#speed button[data-speed="0"]');
    const want = icon(g.paused ? 'play' : 'pause');
    if (pb.dataset.ic !== String(g.paused)) { pb.innerHTML = want; pb.dataset.ic = String(g.paused); }
  }

  renderClock() {
    const s = this.sim.s, se = SEASONS[s.season], env = this.sim.env;
    const dayIn = (s.day % DAYS_PER_SEASON) + 1;
    const rise = 0.5 - se.dayFrac / 2;
    const r = 18, C = 2 * Math.PI * r;
    const ang = s.tod * 360 - 90;
    const hh = Math.floor(s.tod * 24), mm = Math.floor((s.tod * 24 - hh) * 60);
    const fc = this.sim.forecast();
    const wx = WEATHER[fc[0]];
    const dial = `<svg class="dial" viewBox="0 0 44 44"><circle cx="22" cy="22" r="${r}" fill="none" stroke="#1d2620" stroke-width="5"/>
      <circle cx="22" cy="22" r="${r}" fill="none" stroke="#3e5236" stroke-width="5" stroke-dasharray="${C * se.dayFrac} ${C}" transform="rotate(${rise * 360 - 90} 22 22)"/>
      <circle cx="${22 + r * Math.cos((ang * Math.PI) / 180)}" cy="${22 + r * Math.sin((ang * Math.PI) / 180)}" r="4" fill="${env.daylight > 0.02 ? '#f0c64a' : '#cfd9e0'}" stroke="#0a0e0b" stroke-width="1.5"/>
      <text x="22" y="25.5" text-anchor="middle" font-family="IBM Plex Mono" font-size="9" fill="#dce5da">${dayIn}</text></svg>`;
    const html = `${dial}<div class="when"><b>${se.name}</b><span>Day ${dayIn} of ${DAYS_PER_SEASON} · Year ${s.year} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</span></div>
      <div class="wx"><span style="color:${['storm', 'heat', 'frost', 'snow'].includes(fc[0]) ? 'var(--warn)' : 'var(--ink)'}">${icon(WX_ICON[fc[0]])}</span><div class="now"><b>${wx.name}</b><span>${Math.round(env.temp * 30)}°C · wind ${Math.round(env.wind * 40)} km/h</span></div>
      <div class="fc">${fc.slice(1).map((w, k) => `<span class="chip ${['storm', 'heat', 'frost', 'snow'].includes(w) ? 'alert' : ''}" title="${WEATHER[w].name} in ${(k + 1) * 12 - Math.floor((s.weather.slotT / 30) * 12)} h">${icon(WX_ICON[w])}</span>`).join('')}</div></div>`;
    const el = $('#clock');
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  renderRes() {
    const s = this.sim.s, rate = this.sim.rate;
    for (const k of ['energy', 'biomass', 'resin', 'signal']) {
      const el = $(`.rpill[data-res="${k}"]`);
      const v = s.res[k];
      const b = el.querySelector('b'), sp = el.querySelector('span:last-child');
      const cap = k === 'energy' ? `<small>/${s.cap}</small>` : k === 'biomass' ? `<small>/${BIOMASS_CAP}</small>` : '';
      const vs = `${Math.floor(v)}${cap}`;
      if (b.innerHTML !== vs) b.innerHTML = vs;
      const r = rate[k] || 0;
      const rs = `${r >= 0 ? '+' : '−'}${Math.abs(r).toFixed(r && Math.abs(r) < 1 ? 2 : 1)}/s`;
      if (sp.textContent !== rs) sp.textContent = rs;
      sp.className = r > 0.02 ? 'up' : r < -0.02 ? 'down' : '';
      const prev = this.lastRes[k];
      if (prev !== undefined && v - prev > 4 && k !== 'energy') { el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 400); }
      el.classList.toggle('short', k === 'energy' && this.sim.brownout);
      this.lastRes[k] = v;
    }
  }

  renderHome() {
    const s = this.sim.s, H = s.home;
    $$('#homeostat .gauge').forEach((g) => {
      const k = +g.dataset.g, v = Math.min(1, Math.max(0, H.v[k]));
      g.querySelector('.needle').style.transform = `rotate(${v * 180}deg)`;
      g.querySelector('.lb span').textContent = pct(v);
      g.classList.toggle('out', !H.inBand[k]);
    });
    const m = $('#mut');
    m.querySelector('.big').innerHTML = `${Math.round(s.mut)}<small>/100</small>`;
    const p = this.sim.mutParts || { cover: 0, coupling: 0, stability: 0, diversity: 0, smooth: 0 };
    const html = [['Cover', p.cover], ['Diversity', p.diversity], ['Learned', p.coupling], ['Open ground', p.smooth], ['Stability', p.stability]].map(([n, v]) => `<div><span>${n}</span><span class="bar"><i style="width:${pct(Math.min(1, v))}"></i></span></div>`).join('') + `<div title="Living cover and variety soften heat and frost and recycle rain"><span>Living climate</span><span class="bar"><i style="width:${pct(this.sim.gaia || 0)};background:var(--c-biomass)"></i></span></div>`;
    const mp = m.querySelector('.mparts');
    if (mp.innerHTML !== html) mp.innerHTML = html;
    const c = this.sim.counts, V = this.sim.varietyNow || this.sim.variety(), R = s.royal;
    const days = Math.max(0, (R.nextT - s.time) / DAY_LEN);
    const sv = `<div class="sv-h"><span style="color:#ff8a5c">${icon('alert')}</span><b>The Survey</b><span>${c.beacons ? `${c.beacons} beacon${c.beacons > 1 ? 's' : ''} standing` : `next in ${days < 1 ? Math.round(days * 24) + ' h' : days.toFixed(1) + ' days'}`}</span></div>
      <div class="sv-r"><span>Pressure</span><span class="bar"><i style="width:${pct(R.pressure / 6)};background:#c9573a"></i></span><span>${R.pressure.toFixed(1)}</span></div>
      <div class="sv-r"><span>Variety</span><span class="bar"><i style="width:${pct(Math.min(1, V.f / 2.5))};background:var(--teal)"></i></span><span>${V.meadow} vs ${V.royal}</span></div>`;
    const se = $('#survey');
    if (se.innerHTML !== sv) se.innerHTML = sv;
    const au = $('#auto');
    if (this.sim.has('autonomy') && !s.endings.includes('autonomy')) {
      au.hidden = false;
      au.innerHTML = `<div class="eyebrow" style="margin-bottom:4px">Autonomy · hold Mutuality ≥ 80</div><div class="bar"><i style="width:${pct(s.autoT / DAY_LEN)};background:var(--teal)"></i></div>`;
    } else au.hidden = true;
  }

  renderComplexity() {
    const s = this.sim.s, lv = s.cx.level || 1, rung = this.sim.nextRung();
    const cur = COMPLEXITY[lv - 1];
    const ladder = COMPLEXITY.map((r) => `<i class="${r.lvl <= lv ? 'on' : ''} ${r.lvl === lv ? 'cur' : ''}" title="${r.lvl}. ${esc(r.name)}"></i>`).join('');
    let tasks = '';
    if (rung) {
      tasks = this.sim.rungProgress(rung).map((t) => `<div class="obj ${t.ok ? 'done' : ''}"><span class="ck">${t.ok ? icon('check') : ''}</span><span class="t">${esc(t.t)}</span>${t.n > 1 && !t.ok ? `<span class="meta"><span class="bar"><i style="width:${pct(Math.min(1, t.v / t.n))}"></i></span><span>${Math.floor(Math.min(t.v, t.n))}/${t.n}</span></span>` : ''}</div>`).join('');
    }
    const tierNext = rung ? TIER_LEVEL.indexOf(rung.lvl) : -1;
    const html = `<div class="ph"><h2>Complexity ${lv}</h2><span class="eyebrow">${esc(cur.name)}</span></div><div class="pb"><div class="ladder">${ladder}</div>
      ${rung ? `<p class="brief" style="margin:8px 0 4px">Next: <b>${esc(rung.name)}</b>: ${esc(rung.desc)}</p><p class="note" style="margin:0 0 4px">Reaching it ${tierNext > 0 ? `opens research tier ${['', 'I', 'II', 'III', 'IV'][tierNext]} and ` : ''}${rung.radius > s.radius ? 'reclaims a bench of the quarry' : 'pays Signal'}.</p>${tasks}` : '<p class="brief">The meadow is self-organising. Every bench is open.</p>'}</div>`;
    const el = $('#complexity');
    if (el && this.lastCxHTML !== html) { el.innerHTML = html; this.lastCxHTML = html; }
  }

  renderObjectives() {
    const s = this.sim.s, c = this.sim.counts, set = this.sim.currentObjectives();
    let html;
    if (!set) {
      const done = s.endings.includes('autonomy');
      html = `<div class="ph"><h2>Free tending</h2><span class="eyebrow">Year ${s.year}</span></div><div class="pb"><p class="brief">${done ? 'The protocol is complete. The meadow runs itself; keep building if you like.' : 'No seasonal objectives. Long-term goal: research the Autonomous Meadow and hold Mutuality at 80 for a full day.'}</p>
        <div class="obj ${done ? 'done' : ''}"><span class="ck">${done ? icon('check') : ''}</span><span class="t">Autonomous Meadow</span><span class="meta"><span class="bar"><i style="width:${pct(this.sim.has('autonomy') ? 0.5 + s.autoT / DAY_LEN / 2 : Math.min(0.5, s.res.signal / this.sim.researchCost(RESEARCH_BY_ID.autonomy) / 2))}"></i></span></span></div></div>`;
    } else {
      const items = set.items.map((it) => {
        const done = s.obj.done[it.id], failed = s.obj.failed[it.id];
        const v = it.val(c, s);
        const prog = done ? 1 : Math.min(1, v / it.target);
        const label = it.fmt ? it.fmt(v, c, s) : it.target === 1 ? (v >= 1 ? 'met now' : 'not yet') : `${Math.floor(Math.min(v, it.target))}/${it.target}`;
        return `<div class="obj ${done ? 'done' : ''} ${failed ? 'failed' : ''}" data-obj="${it.id}"><span class="ck">${done ? icon('check') : failed ? icon('x') : ''}</span><span class="t">${esc(it.text)}${it.end ? ' <span class="eyebrow" style="letter-spacing:.06em">· at season end</span>' : ''}</span>
          <span class="meta"><span class="bar"><i style="width:${pct(prog)}"></i></span><span>${done ? 'done' : failed ? 'missed' : esc(label)}</span><span class="rw">${this.rewardText(it.reward)}</span></span></div>`;
      }).join('');
      html = `<div class="ph"><h2>${esc(set.title)}</h2><span class="eyebrow">${SEASONS[s.season].name} objectives</span></div><div class="pb"><p class="brief">${esc(set.brief)}</p>${items}</div>`;
    }
    const el = $('#objectives');
    if (this.lastObjHTML !== html) {
      el.innerHTML = html;
      this.lastObjHTML = html;
      if (this.justObj) { const o = el.querySelector(`[data-obj="${this.justObj}"]`); if (o) o.classList.add('just'); }
    }
  }
  flashObj(id) { this.justObj = id; setTimeout(() => { this.justObj = null; }, 1300); }

  machineState(m) {
    if (m.type === 'beacon') return { cls: 'bad', label: 'Royal · capturing' };
    if (m.type === 'relay') return { cls: 'ok', label: 'Nomadic · smoothing' };
    if (!m.on) return { cls: 'idle', label: 'Switched off' };
    if (m.dmg) return { cls: 'warn', label: 'Damaged' };
    if (!m.pow) return { cls: 'bad', label: 'No power' };
    if (m.type === 'membrane' || m.type === 'spire') return m.out > 0.05 ? { cls: 'ok', label: 'Generating' } : { cls: 'idle', label: m.type === 'membrane' ? 'No light' : 'No wind' };
    if (m.type === 'digester') return m.out > 0 ? { cls: 'ok', label: 'Burning biomass' } : { cls: 'idle', label: this.sim.s.res.biomass < 0.1 ? 'No biomass' : 'Waiting' };
    if (m.type === 'battery') return { cls: 'ok', label: 'Storing' };
    if (m.type === 'secretor') return m.target >= 0 && m.active ? { cls: 'ok', label: 'Secreting' } : m.active ? { cls: 'ok', label: 'Making resin' } : { cls: 'idle', label: m.convert ? 'Waiting for biomass' : 'Conversion off' };
    if (m.type === 'grazer') return m.hasTarget ? { cls: 'ok', label: 'Harvesting' } : { cls: 'idle', label: 'Nothing ripe' };
    return m.active ? { cls: 'ok', label: 'Running' } : { cls: 'idle', label: 'Idle (reflex)' };
  }

  machineOutput(m) {
    const def = ITEMS[m.type], eff = this.sim.eff(m);
    switch (m.type) {
      case 'membrane': case 'spire': case 'digester': return `+${fmt(m.out, 2)} energy/s`;
      case 'battery': return `+${def.cap} capacity`;
      case 'relay': return '+0.03 signal/s · smooths 2 tiles out';
      case 'beacon': return 'grids 2 tiles out · captures machines';
      case 'condenser': return `wets ${def.radius} tiles out · −${def.use} energy/s`;
      case 'sensor': return `+${fmt(m.sigNow || 0, 2)} signal/s · −${def.use} energy/s`;
      case 'grazer': return `one cut every ${fmt(def.interval / eff, 1)} s`;
      case 'secretor': return `resin ${fmt(0.5 * eff, 2)}/s or secretes at ${pct(eff)}`;
      default: return def.use ? `−${def.use} energy/s` : '';
    }
  }

  renderInspector(force) {
    const el = $('#inspector');
    if (this.sel < 0 || !this.sim) { el.hidden = true; return; }
    const s = this.sim.s, c = s.cells[this.sel];
    el.hidden = false;
    const m = c.mach ? this.sim.machineAt(c.i) : null;
    const sig = [c.i, c.base, m && m.id, m && m.type, m && m.on, m && m.dmg, m && m.convert, m && m.lvl > 0, c.struct && c.struct.type, c.plant && c.plant.type, c.ring > s.radius].join('|');
    if (force || sig !== this.inspSig) {
      this.inspSig = sig;
      const occName = m ? ITEMS[m.type].name : c.struct ? ITEMS[c.struct.type].name : c.plant ? ITEMS[c.plant.type].name : BASES[c.base].name;
      el.innerHTML = `<div class="ph"><h2>${esc(occName)}</h2><span class="eyebrow">Tile ${c.q},${c.r} · ${BASES[c.base].name}</span></div><div class="pb"><div id="insp-dyn"></div><div class="actions" id="insp-act"></div></div>`;
      const act = $('#insp-act');
      if (c.ring <= s.radius) {
        if (m && m.type !== 'beacon' && m.type !== 'relay') {
          act.append(h('button', { class: 'btn sm', html: `${icon('power')} ${m.on ? 'Switch off' : 'Switch on'}`, onclick: () => { this.sim.toggle(m.id); this.g.audio.sfx('click'); this.renderInspector(true); } }));
          if (m.lvl > 0) act.append(h('button', { class: 'btn sm', title: 'Make it Royal again: +30% output now, but it grids its ground and has to learn again from scratch.', html: 'Make Royal', onclick: () => { this.sim.overcode(m.id); this.renderInspector(true); } }));
          if (m.dmg) { const rc = this.sim.repairCost(m); act.append(h('button', { class: 'btn sm', html: `${icon('wrench')} Repair · ${rc.resin} resin`, disabled: !this.sim.affordable(rc), onclick: () => { if (this.sim.repair(m.id)) this.renderInspector(true); else this.g.audio.sfx('invalid'); } })); }
          if (m.type === 'secretor') act.append(h('button', { class: 'btn sm', html: m.convert ? 'Stop making resin' : 'Make resin', onclick: () => { this.sim.setConvert(m.id, !m.convert); this.g.audio.sfx('click'); this.renderInspector(true); } }));
        }
        if ((m && m.type !== 'beacon') || c.struct || c.plant) act.append(h('button', { class: 'btn sm danger', html: `${icon('recycle')} Recycle`, onclick: () => { this.sim.recycle(c.i); this.renderInspector(true); this.updateRange(); } }));
        act.append(h('button', { class: 'btn sm ghost', html: `${icon('focus')} Focus`, onclick: () => this.R.focus(c.i) }));
      }
    }
    const dyn = $('#insp-dyn');
    if (!dyn) return;
    let html = '';
    if (c.ring > s.radius) html = `<p class="note">Locked quarry bench. It opens when the meadow reaches the next rung of the complexity scale.</p>`;
    else {
      const f = (n, v, cls) => `<div class="field"><span>${n}</span><span class="bar"><i class="${cls}" style="width:${pct(v)}"></i></span><span>${pct(v)}</span></div>`;
      html += `<div class="fields">${f('Moisture', c.moist, 'moist')}${f('Fertility', c.fert, 'fert')}${f('Toxicity', c.tox, 'tox')}${f('Gridded', c.stri, 'stri')}${f('Shade', c.shade, 'shade')}${f('Noise', c.noise, 'noise')}${f('Tended', Math.min(1, c.tend / 0.36), 'tend')}</div>`;
      if (c.stri > 0.55) html += `<p class="note">Gridded ground: nothing spreads into this tile, grass will not seed here, and machines on it are pulled back to Royal. Plants, secretions and learned machines open it up.</p>`;
      if (c.base === 'rubble') html += `<p class="note">Turns to soil at fertility over 32% and toxicity under 30%.</p>`;
      if (m && m.type === 'beacon') {
        const V = this.sim.varietyNow || this.sim.variety();
        html += `<div class="occ"><div class="hd"><img src="${this.thumb('beacon')}" alt=""><div><b>Survey Beacon</b><span class="state bad">Royal · capturing</span></div></div>
          <div class="kv"><span>Taken over</span><span>${pct(m.dec || 0)}</span><span>Takeover strength within 2</span><span>${fmt(m.contrib || 0, 1)}</span><span>Variety (meadow vs Survey)</span><span>${V.meadow} vs ${V.royal} → ×${fmt(V.f, 2)}</span><span>Spreads in</span><span>${(m.dec || 0) >= 0.5 ? 'held back' : fmt(Math.max(0, DAY_LEN * 2.5 - (m.age || 0)) / DAY_LEN, 1) + ' days'}</span></div>
          <div class="bar"><i style="width:${pct(m.dec || 0)};background:var(--teal)"></i></div>
          <p class="note">Each living tile within 2 adds 0.25, a running Sensor Hair adds 2, and each learning machine adds its level. Machines near a beacon are pulled back to Royal while it stands. If it is under half taken after 2.5 days, it places another beacon.</p></div>`;
      } else if (m && m.type === 'relay') {
        html += `<div class="occ"><div class="hd"><img src="${this.thumb('relay')}" alt=""><div><b>Nomad Relay</b><span class="state ok">Nomadic III</span></div></div><p class="note">${esc(ITEMS.relay.blurb)}</p></div>`;
      } else if (m) {
        const st = this.machineState(m), def = ITEMS[m.type];
        const next = [1, 2.6, 5][m.lvl] || 5, prev = [0, 1, 2.6, 5][m.lvl];
        html += `<div class="occ"><div class="hd"><img src="${this.thumb(m.type)}" alt=""><div><b>${def.name}</b><span class="state ${st.cls}">${st.label}</span></div></div>
          <div class="kv"><span>Regime</span><span style="color:${m.lvl ? 'var(--teal)' : '#ff8a5c'}">${REGIME[m.lvl]}</span><span>Output</span><span>${this.machineOutput(m)} (×${fmt(this.sim.eff(m), 2)})</span><span>Living tiles within 2</span><span>${m.life ?? 0}</span><span>In a sensor’s range</span><span>${m.inSensor ? 'yes (×3 learning)' : 'no'}</span><span>Learning vs pull to Royal</span><span><span style="color:var(--teal)">+${fmt((m.gain || 0) * 60, 2)}</span> / <span style="color:#ff8a5c">−${fmt((m.capture || 0) * 60, 2)}</span> per day</span></div>
          ${m.lvl < 3 ? `<div class="bar" title="Progress to the next level"><i style="width:${pct((m.xp - prev) / (next - prev))};background:var(--teal)"></i></div>` : ''}
          <p class="note">${esc(def.blurb)}</p></div>`;
      }
      if (c.struct) {
        const def = ITEMS[c.struct.type];
        const building = c.struct.b < 1;
        const any = this.sim.secretorInRange(c.i);
        html += `<div class="occ"><div class="hd"><img src="${this.thumb(c.struct.type)}" alt=""><div><b>${def.name}</b><span class="state ${building ? 'warn' : 'ok'}">${building ? 'Secreting ' + pct(c.struct.b) : 'Complete'}</span></div></div>
          ${building ? `<div class="bar"><i style="width:${pct(c.struct.b)};background:var(--c-resin)"></i></div>${any ? '' : '<p class="note warn">No Secretor within 3 tiles.</p>'}` : ''}
          ${c.struct.hp < 1 ? `<p class="note warn">Scorched by lightning (${pct(c.struct.hp)}).</p>` : ''}<p class="note">${esc(def.blurb)}</p></div>`;
      }
      if (c.plant) {
        const p = c.plant, def = ITEMS[p.type];
        html += `<div class="occ"><div class="hd"><img src="${this.thumb(p.type === 'grass' ? 'clover' : p.type)}" alt=""><div><b>${def.name}</b><span>${esc(this.sim.plantStatus(c))}</span></div></div>
          <div class="kv"><span>Growth</span><span>${pct(Math.min(1, p.g))}</span><span>Health</span><span>${pct(p.hp)}</span><span>Fit to this tile</span><span>${pct(p.s ?? this.sim.suit(def, c))}</span></div>
          <div class="bar"><i style="width:${pct(p.hp)};background:${p.hp > 0.6 ? 'var(--pass)' : p.hp > 0.3 ? 'var(--warn)' : 'var(--fail)'}"></i></div></div>`;
      }
    }
    if (dyn.innerHTML !== html) dyn.innerHTML = html;
  }

  // ---------------------------------------------------------------- tooltips
  showTip(anchor, html) {
    const t = $('#tooltip');
    t.innerHTML = html;
    t.hidden = false;
    const r = anchor.getBoundingClientRect(), z = this.g.zoom || 1;
    const tw = t.offsetWidth * z, th = t.offsetHeight * z;
    let x = r.left + r.width / 2 - tw / 2, y = r.top - th - 8;
    if (y < 8) y = r.bottom + 8;
    x = Math.max(8, Math.min(window.innerWidth - tw - 8, x));
    t.style.left = x / z + 'px'; t.style.top = y / z + 'px';
    this.tipAnchored = true;
  }
  showTipAtMouse(html) {
    const t = $('#tooltip');
    if (t.innerHTML !== html) t.innerHTML = html;
    t.hidden = false;
    this.tipAnchored = false;
    this.positionTip();
  }
  positionTip() {
    if (this.tipAnchored || !this.mouse) return;
    const t = $('#tooltip');
    if (t.hidden) return;
    const z = this.g.zoom || 1;
    let x = this.mouse.x + 16, y = this.mouse.y + 18;
    const tw = t.offsetWidth * z, th = t.offsetHeight * z;
    if (x + tw > window.innerWidth - 8) x = this.mouse.x - tw - 12;
    if (y + th > window.innerHeight - 8) y = this.mouse.y - th - 12;
    t.style.left = x / z + 'px'; t.style.top = y / z + 'px';
  }
  hideTip() { $('#tooltip').hidden = true; }
  flashTip(reason) {
    if (!reason) return;
    this.showTipAtMouse(`<b>Can’t place here</b><p class="bad">${esc(reason)}</p>`);
  }
  showItemTip(id, el) {
    const def = ITEMS[id], sim = this.sim;
    let html = `<b>${def.name}</b><p>${esc(def.blurb)}</p>`;
    if (def.cost) html += `<div class="row"><span>Cost</span><span>${costHTML(def.cost, sim)}</span></div>`;
    if (def.kind === 'plant') {
      html += `<div class="row"><span>Moisture</span><span>${pct(def.moist[0])}–${def.moist[1] > 1 ? '100%' : pct(def.moist[1])}</span></div><div class="row"><span>Fertility</span><span>≥ ${pct(def.fert)}</span></div><div class="row"><span>Toxicity</span><span>≤ ${def.tox > 1 ? '100%' : pct(def.tox)}</span></div><div class="row"><span>Light</span><span>${def.light}</span></div><div class="row"><span>Frost</span><span>${def.frost ? 'hardy' : 'tender'}</span></div>`;
    }
    if (def.kind === 'machine') {
      if (def.use) html += `<div class="row"><span>Energy</span><span>−${def.use}/s</span></div>`;
      if (def.power) html += `<div class="row"><span>Energy</span><span>up to +${def.power}/s</span></div>`;
      html += `<div class="row"><span>Noise</span><span>${pct(def.noise)}</span></div>`;
      if (def.radius) html += `<div class="row"><span>Range</span><span>${def.radius} tiles</span></div>`;
    }
    if (def.kind === 'struct') html += `<div class="row"><span>Secretion time</span><span>${def.work} s</span></div>`;
    if (sim && !sim.isUnlocked(id)) { const r = RESEARCH.find((x) => (x.unlocks || []).includes(id)); if (r) html += `<p class="warnc">Locked · research “${r.name}”</p>`; }
    this.showTip(el, html);
  }
  showResTip(k, el) {
    const t = {
      energy: 'Produced by Solar Membranes (daylight), Wind Spires and Digesters. Every running machine draws on it. If it runs out, machines stop in order of priority.',
      biomass: 'Harvested by Grazers from mature plants. Pays for planting and is turned into resin by Secretors. Store holds 300.',
      resin: 'Made by Secretors from biomass. Pays for machines and secretions.',
      signal: 'Produced when sensors read living tiles and animals, and by mature lichen. Spent in the Protocol Tree.',
    }[k];
    this.showTip(el, `<b>${k[0].toUpperCase() + k.slice(1)}</b><p>${t}</p>`);
  }

  // ---------------------------------------------------------------- toasts & banners
  toast({ kind = 'info', title, text = '', img, icon: ic, ttl = 6000, onclick }) {
    const wrap = $('#toasts');
    const el = h('div', { class: `toast ${kind}`, role: 'status' },
      img ? h('img', { src: img, alt: '' }) : h('div', { class: 'ic', html: icon(ic || 'bulb') }),
      h('div', {}, h('b', {}, title), text ? h('span', {}, text) : null));
    if (onclick) { el.style.cursor = 'pointer'; el.addEventListener('click', onclick); }
    el._ttl = ttl;
    wrap.prepend(el);
    while (wrap.children.length > 4) wrap.lastChild.remove();
  }
  tickToasts(dt) {
    for (const el of $$('#toasts .toast')) {
      if (el.matches(':hover')) continue;
      el._ttl -= dt * 1000;
      if (el._ttl <= 0 && !el.classList.contains('out')) { el.classList.add('out'); setTimeout(() => el.remove(), 320); }
    }
  }
  banner(eyebrow, title) {
    const b = h('div', { class: 'banner' }, h('div', { class: 'e' }, eyebrow), h('h3', {}, title));
    document.body.append(b);
    setTimeout(() => b.remove(), 3300);
  }

  // ---------------------------------------------------------------- tutorial
  tutorialTick() {
    const s = this.sim.s, el = $('#tutorial');
    const step = s.tut.step;
    if (s.tut.done || step >= TUT.length) { el.hidden = true; this.setTutHL(null); this.tutHint = null; return; }
    const T = TUT[step];
    if (T.wait && T.wait(this, this.sim.counts, s)) { this.advanceTut(); return; }
    if (this.tutRendered !== step) {
      this.tutRendered = step;
      el.hidden = false;
      el.innerHTML = '';
      el.append(...[
        h('div', { class: 'e' }, h('span', { class: 'eyebrow' }, `Onboarding · ${step + 1} of ${TUT.length}`), h('button', { class: 'btn sm ghost', onclick: () => this.skipTut() }, 'Skip')),
        h('h3', {}, T.title), h('p', {}, T.text), T.sub ? h('p', { class: 'sub' }, T.sub) : null,
        h('div', { class: 'row' }, h('div', { class: 'dots' }, ...TUT.map((_, k) => h('i', { class: k <= step ? 'on' : '' }))),
          T.next ? h('button', { class: 'btn sm primary', onclick: () => this.advanceTut() }, step === TUT.length - 1 ? 'Begin' : 'Next') : h('span', { class: 'wait' }, 'Waiting for you'))].filter(Boolean));
      if (T.cat && this.cat !== T.cat) this.setCat(T.cat);
      this.setTutHL(T.hl || null);
      this.tutHint = this.tutHintCells(T.hint);
      this.updateRange();
    }
    if (T.hint) { const nh = this.tutHintCells(T.hint); if (nh.join() !== (this.tutHint || []).join()) { this.tutHint = nh; this.updateRange(); } }
  }
  advanceTut() {
    const s = this.sim.s;
    s.tut.step++;
    this.g.audio.sfx('open');
    if (s.tut.step >= TUT.length) { s.tut.done = true; this.toast({ kind: 'good', icon: 'check', title: 'Onboarding complete', text: 'The tutorial will not show again in this game.' }); }
    this.tutRendered = -1;
  }
  skipTut() { const s = this.sim.s; s.tut.done = true; s.tut.skipped = true; this.tutRendered = -1; this.g.audio.sfx('close'); }
  setTutHL(sel) {
    $$('.tut-hl').forEach((e) => e.classList.remove('tut-hl'));
    this.tutHL = sel;
    if (sel) { const e = $(sel); if (e) e.classList.add('tut-hl'); }
  }
  tutHintCells(kind) {
    if (!kind) return null;
    const s = this.sim.s, cells = s.cells;
    if (kind === 'center') return cells.filter((c) => c.ring <= 1 && this.sim.check('condenser', c.i).ok !== false && !c.mach && !c.struct && c.base !== 'pond' && (!c.plant || c.plant.type === 'grass' || c.plant.type === 'moss')).map((c) => c.i);
    if (kind === 'nearLife') return cells.filter((c) => c.ring <= s.radius && !c.mach && !c.struct && c.base !== 'pond' && (!c.plant || c.plant.type === 'grass' || c.plant.type === 'moss') && this.sim.within(c.i, 2).filter(({ i }) => cells[i].plant).length >= 3).map((c) => c.i);
    return null;
  }

  // ---------------------------------------------------------------- modal framework
  openModal({ title, sub, body, cls = '', closable = true, onClose, footer }) {
    this.hideTip();
    const back = h('div', { class: 'modal-back' });
    const close = () => {
      const i = this.modals.indexOf(rec);
      if (i >= 0) this.modals.splice(i, 1);
      back.remove();
      this.g.audio.sfx('close');
      if (onClose) onClose();
    };
    const head = h('div', { class: 'mh' }, h('div', {}, h('h2', {}, title), sub ? h('div', { class: 'sub' }, sub) : null),
      closable ? h('button', { class: 'iconbtn', 'aria-label': 'Close', html: icon('close'), onclick: close }) : null);
    const m = h('div', { class: `modal ${cls}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, head, h('div', { class: 'mb' }, body), footer ? h('div', { class: 'mf' }, ...footer) : null);
    back.append(m);
    if (closable) back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
    $('#modal-root').append(back);
    const rec = { close, closable, el: m };
    this.modals.push(rec);
    this.g.audio.sfx('open');
    return rec;
  }
  closeAll() { while (this.modals.length) this.modals[this.modals.length - 1].close(); }

  // ---------------------------------------------------------------- title screen
  showTitle() {
    $('#hud').hidden = true;
    $('#tutorial').hidden = true;
    $('#title').hidden = false;
    $('#toasts').innerHTML = '';
    this.hideTip();
    const menu = $('#tmenu');
    menu.innerHTML = '';
    const latest = this.g.latestSave();
    if (latest) menu.append(h('button', { class: 'btn primary', onclick: () => { this.g.audio.init(); this.g.audio.sfx('click'); this.g.loadSlot(latest.key); } }, 'Continue', h('small', {}, latest.label)));
    menu.append(h('button', { class: `btn ${latest ? '' : 'primary'}`, onclick: () => { this.g.audio.init(); this.g.audio.sfx('click'); this.openNewGame(); } }, 'New protocol', h('small', {}, 'one year')));
    menu.append(h('button', { class: 'btn', onclick: () => { this.g.audio.init(); this.openSaves(false); } }, 'Load', h('small', {}, `${this.g.listSlots().filter((x) => x.meta).length} saves`)));
    menu.append(h('button', { class: 'btn', onclick: () => { this.g.audio.init(); this.openSettings(); } }, 'Settings', h('small', {}, '')));
    menu.append(h('button', { class: 'btn', onclick: () => { this.g.audio.init(); this.openAbout(); } }, 'About', h('small', {}, '')));
  }
  showHUD() {
    $('#title').hidden = true;
    $('#hud').hidden = false;
    this.tutRendered = -1;
    this.lastObjHTML = '';
    this.lastCxHTML = '';
    this.inspSig = '';
  }

  openNewGame() {
    let diff = 'standard', tut = true;
    const choice = h('div', { class: 'choice' });
    const draw = () => {
      choice.innerHTML = '';
      for (const [id, d] of Object.entries(DIFFICULTY)) choice.append(h('button', { 'aria-pressed': String(id === diff), onclick: () => { diff = id; this.g.audio.sfx('click'); draw(); } }, h('b', {}, d.name), h('span', {}, d.desc)));
    };
    draw();
    const tg = h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { tut = e.target.checked; } }), 'Guided onboarding (recommended for a first game)');
    const md = this.openModal({
      title: 'New protocol', sub: 'One year on the quarry floor: four seasons of six days.',
      body: h('div', { style: 'display:grid;gap:14px' }, h('div', { class: 'eyebrow' }, 'Difficulty'), choice, tg),
      footer: [h('button', { class: 'btn ghost', onclick: () => md.close() }, 'Cancel'), h('button', { class: 'btn primary', onclick: () => { md.close(); this.g.newGame({ difficulty: diff, tutorial: tut }); } }, 'Begin')],
    });
  }

  openAbout() {
    const body = h('div', { class: 'prose' }, ...ABOUT.map((p) => h('p', {}, p)));
    this.openModal({ title: 'About', sub: 'Cybernetic Meadow', body });
  }

  openPause() {
    if (this.g.mode !== 'play') return;
    const md = this.openModal({
      title: 'Paused', sub: `${SEASONS[this.sim.s.season].name}, day ${(this.sim.s.day % DAYS_PER_SEASON) + 1} · Year ${this.sim.s.year} · ${DIFFICULTY[this.sim.s.difficulty].name}`,
      body: h('div', { class: 'tmenu', style: 'max-width:none' },
        h('button', { class: 'btn primary', onclick: () => md.close() }, 'Resume', h('small', {}, 'Esc')),
        h('button', { class: 'btn', onclick: () => this.openSaves(true) }, 'Save / Load', h('small', {}, '')),
        h('button', { class: 'btn', onclick: () => this.openSettings() }, 'Settings', h('small', {}, '')),
        h('button', { class: 'btn', onclick: () => this.openControls() }, 'Controls', h('small', {}, '')),
        h('button', { class: 'btn', onclick: () => this.openGuide() }, 'Field Guide', h('small', {}, 'G')),
        h('button', { class: 'btn', onclick: () => { this.closeAll(); this.g.quitToTitle(); } }, 'Save and quit to title', h('small', {}, ''))),
    });
  }

  openControls() {
    const rows = [
      [['Left-drag'], 'Orbit the camera (when no tool is selected)'], [['Right-drag'], 'Pan (no tool) · orbit (while building)'], [['Scroll'], 'Zoom'],
      [['W', 'A', 'S', 'D'], 'Move the camera'], [['Q', 'E'], 'Turn'], [['Z', 'C'], 'Zoom'], [['Home'], 'Reset camera'],
      [['Click'], 'Inspect a tile / place the selected item'], [['Drag'], 'Paint plants, lattices, gutters or recycle'], [['Right-click'], 'Cancel the tool'],
      [['Tab'], 'Next build category'], [['1', '–', '9'], 'Select item in the category'], [['X'], 'Recycle tool'], [['I'], 'Inspect (no tool)'],
      [['Space'], 'Pause / resume'], [['[', ']'], 'Slower / faster'], [['O'], 'Cycle field overlay'], [['F'], 'Focus selected tile'],
      [['R'], 'Protocol Tree'], [['G'], 'Field Guide'], [['M'], 'Mute'], [['Esc'], 'Cancel · close · menu'],
    ];
    const body = h('div', { class: 'keys' }, ...rows.flatMap(([ks, t]) => [h('span', { class: 'k' }, ...ks.map((k) => (k === '–' ? h('span', {}, '–') : h('span', { class: 'kbd' }, k)))), h('span', {}, t)]));
    this.openModal({ title: 'Controls', body });
  }

  openSettings() {
    const S = this.g.settings;
    const slider = (label, key) => {
      const out = h('output', {}, pct(S[key]));
      return h('label', { class: 'set' }, h('span', {}, label), h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: S[key], oninput: (e) => { S[key] = +e.target.value; out.textContent = pct(S[key]); this.g.applySettings(); } }), out);
    };
    const select = (label, key, opts) => h('label', { class: 'set' }, h('span', {}, label), h('select', { onchange: (e) => { S[key] = isNaN(+e.target.value) ? e.target.value : +e.target.value; this.g.applySettings(); } }, ...opts.map(([v, l]) => h('option', { value: v, selected: String(S[key]) === String(v) }, l))), h('span'));
    const toggle = (label, key) => h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: !!S[key], onchange: (e) => { S[key] = e.target.checked; this.g.applySettings(); } }), label);
    const body = h('div', { style: 'display:grid;gap:12px' },
      h('div', { class: 'eyebrow' }, 'Audio'), slider('Master', 'master'), slider('Music', 'music'), slider('Effects', 'sfx'), slider('Ambience', 'amb'),
      h('div', { class: 'eyebrow' }, 'Display'), select('Graphics', 'quality', [['low', 'Low (no shadows, no bloom)'], ['medium', 'Medium'], ['high', 'High']]),
      select('Interface size', 'uiScale', [[0.85, '85%'], [1, '100%'], [1.1, '110%'], [1.25, '125%']]),
      toggle('Reduce motion (no camera shake)', 'reduceMotion'),
      h('div', { class: 'eyebrow' }, 'Game'), toggle('Show tips', 'hints'), toggle('Autosave every day', 'autosave'));
    this.openModal({ title: 'Settings', body, onClose: () => this.g.saveSettings() });
  }

  openSaves(inGame) {
    const list = h('div', { class: 'slots' });
    const draw = () => {
      list.innerHTML = '';
      for (const sl of this.g.listSlots()) {
        const meta = sl.meta;
        const actions = h('div', { class: 'actions' });
        if (inGame && sl.key !== 'auto') actions.append(h('button', { class: 'btn sm', html: `${icon('save')} Save here`, onclick: () => { this.g.saveSlot(sl.key); this.toast({ kind: 'good', icon: 'save', title: `Saved to ${sl.name}`, ttl: 2500 }); draw(); } }));
        if (meta) actions.append(h('button', { class: 'btn sm primary', onclick: () => { this.closeAll(); this.g.loadSlot(sl.key); } }, 'Load'));
        if (meta) actions.append(h('button', { class: 'btn sm ghost danger', 'aria-label': 'Delete', html: icon('x'), onclick: () => { if (confirm(`Delete ${sl.name}? This cannot be undone.`)) { this.g.deleteSlot(sl.key); draw(); } } }));
        list.append(h('div', { class: 'slot' }, h('div', {}, h('b', {}, sl.name), h('span', {}, meta ? `${meta.label} · Mutuality ${meta.mut} · ${new Date(meta.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Empty')), actions));
      }
    };
    draw();
    this.openModal({ title: inGame ? 'Save / Load' : 'Load', sub: 'Saves are kept in this browser.', body: list });
  }

  // ---------------------------------------------------------------- research tree
  openResearch() {
    if (this.g.mode !== 'play') return;
    const wrap = h('div', { class: 'tree-wrap' });
    const sigEl = h('span', { class: 'mono', style: 'color:var(--c-signal)' });
    const draw = (just) => {
      wrap.innerHTML = '';
      const tree = h('div', { class: 'tree' });
      tree.append(h('div'));
      ['Kit', 'Tier I', 'Tier II', 'Tier III', 'Tier IV'].forEach((t) => tree.append(h('div', { class: 'tcol-h' }, t)));
      const nodeEls = {};
      BRANCHES.forEach((bn, b) => {
        tree.append(h('div', { class: 'brow' }, bn));
        for (let t = 0; t <= 4; t++) {
          const cell = h('div', { class: 'tcell' });
          for (const r of RESEARCH.filter((x) => x.tier === t && x.branch === b)) {
            const st = this.sim.researchState(r.id);
            const cost = this.sim.researchCost(r);
            const ul = (r.unlocks || []).filter((u) => this.thumb(u)).slice(0, 6).map((u) => h('img', { src: this.thumb(u), alt: ITEMS[u].name, title: ITEMS[u].name }));
            const el = h('button', { class: `node ${st} ${just === r.id ? 'just' : ''}`, 'data-r': r.id, disabled: st === 'locked',
              onclick: () => { if (st === 'ready') { this.sim.research(r.id); draw(r.id); } else if (st === 'short') { this.g.audio.sfx('invalid'); } } },
              h('b', {}, r.name),
              h('span', { class: 'c', html: st === 'done' ? `${icon('check')} unlocked` : `${icon('signal')} ${cost}${r.extra ? ' · ' + this.sim.costText(r.extra) : ''}${st === 'locked' ? (r.tier > this.sim.tierAllowed() ? ` · needs complexity ${TIER_LEVEL[r.tier]}` : ' · needs ' + (r.req || []).map((x) => RESEARCH_BY_ID[x].name).join(', ')) : ''}` }),
              r.src ? h('span', { class: 'src' }, r.src) : null,
              ul.length ? h('span', { class: 'ul' }, ...ul) : null,
              h('p', {}, r.desc));
            nodeEls[r.id] = el;
            cell.append(el);
          }
          tree.append(cell);
        }
      });
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'links');
      tree.prepend(svg);
      wrap.append(tree);
      sigEl.textContent = `${Math.floor(this.sim.s.res.signal)} signal`;
      requestAnimationFrame(() => {
        const tr = tree.getBoundingClientRect();
        const z = tr.width / tree.offsetWidth || 1;
        let paths = '';
        for (const r of RESEARCH) for (const q of r.req || []) {
          const a = nodeEls[q], b = nodeEls[r.id];
          if (!a || !b) continue;
          const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
          const x1 = (ra.right - tr.left) / z, y1 = (ra.top + ra.height / 2 - tr.top) / z, x2 = (rb.left - tr.left) / z, y2 = (rb.top + rb.height / 2 - tr.top) / z;
          const done = this.sim.s.research[r.id];
          paths += `<path d="M${x1} ${y1} C ${x1 + 14} ${y1}, ${x2 - 14} ${y2}, ${x2} ${y2}" fill="none" stroke="${done ? '#a3c46c' : '#3a4a3d'}" stroke-width="1.5" ${done ? '' : 'stroke-dasharray="3 3"'}/>`;
        }
        svg.innerHTML = paths;
      });
    };
    draw();
    this.openModal({ title: 'Protocol Tree', sub: h('span', {}, 'Spend Signal to unlock machines, plants, secretions and couplings. Available: ', sigEl), body: wrap, cls: 'wide' });
  }

  // ---------------------------------------------------------------- field guide
  openGuide() {
    if (this.g.mode !== 'play') return;
    let tab = 'animals';
    const body = h('div', { style: 'display:grid;gap:14px' });
    const tabs = h('div', { class: 'gtabs' });
    const content = h('div');
    const draw = () => {
      tabs.innerHTML = '';
      for (const [id, l] of [['animals', 'Animals'], ['plants', 'Plants'], ['machines', 'Machines'], ['secretions', 'Secretions'], ['mutuality', 'How Mutuality works'], ['royal', 'Where the ideas come from']]) tabs.append(h('button', { 'aria-pressed': String(tab === id), onclick: () => { tab = id; this.g.audio.sfx('click'); draw(); } }, l));
      content.innerHTML = '';
      const c = this.sim.counts, s = this.sim.s;
      if (tab === 'royal') {
        content.append(h('p', { class: 'note', style: 'margin:0 0 10px' }, 'You do not need any of this to play. These are the ideas each mechanic is built on, for anyone who wants to follow them up.'));
        const list = h('div', { class: 'entries' });
        for (const t of THEORY) list.append(h('div', { class: 'entry', style: 'grid-template-columns:1fr' }, h('div', {}, h('b', {}, t.what), h('span', { class: 'k' }, t.who), h('p', { style: 'margin-bottom:0' }, t.how))));
        content.append(list);
      } else if (tab === 'animals') {
        const list = h('div', { class: 'entries' });
        for (const id of FAUNA_IDS) {
          const F = FAUNA[id], st = s.fauna[id], hab = F.habitat(c, this.sim);
          list.append(h('div', { class: `entry ${st.seen ? '' : 'unseen'}` }, h('img', { src: this.thumb(id), alt: '' }),
            h('div', {}, h('b', {}, st.seen ? F.name : `${F.name}`), h('span', { class: 'k' }, F.kind), st.pop ? h('span', { class: 'pop', style: 'margin-left:8px' }, `${st.pop} present`) : null,
              h('p', {}, F.desc),
              h('div', { class: 'checks' }, ...hab.checks.map((k) => h('div', { class: k.ok ? 'ok' : '' }, h('i'), h('span', {}, k.t), h('span', {}, k.v)))))));
        }
        content.append(list);
      } else if (tab === 'plants') {
        const list = h('div', { class: 'entries' });
        for (const id of PLANT_IDS) {
          const d = ITEMS[id];
          const locked = d.cost && !this.sim.isUnlocked(id);
          const need = [`moisture ${pct(d.moist[0])}–${d.moist[1] > 1 ? '100%' : pct(d.moist[1])}`, `fertility ≥ ${pct(d.fert)}`, `toxicity ≤ ${d.tox > 1 ? '100%' : pct(d.tox)}`, `${d.light === 'any' ? 'any light' : d.light === 'shade' ? 'shade' : 'full sun'}`, `on ${d.on.map((x) => (x === 'resin' ? 'resin' : x)).join(', ')}`, d.frost ? 'frost-hardy' : 'frost-tender'];
          list.append(h('div', { class: `entry ${locked ? 'unseen' : ''}` }, h('img', { src: this.thumb(id === 'grass' ? 'clover' : id), alt: '' }),
            h('div', {}, h('b', {}, d.name), h('span', { class: 'k' }, d.wild ? 'wild' : locked ? 'locked' : `${d.cost.biomass} biomass`), c.plants[id] ? h('span', { class: 'pop', style: 'margin-left:8px' }, `${c.plants[id]} growing`) : null,
              h('p', {}, d.blurb), h('p', { style: 'margin:0;font:11px var(--f-mono);color:var(--muted)' }, need.join(' · ')))));
        }
        content.append(list);
      } else if (tab === 'machines' || tab === 'secretions') {
        const list = h('div', { class: 'entries' });
        const ids = CATS.find((x) => x.id === (tab === 'machines' ? 'machine' : 'struct')).items;
        for (const id of ids) {
          const d = ITEMS[id];
          const locked = !this.sim.isUnlocked(id);
          const facts = [this.sim.costText(d.cost)];
          if (d.use) facts.push(`−${d.use} energy/s`);
          if (d.power) facts.push(`up to +${d.power} energy/s`);
          if (d.noise !== undefined) facts.push(`noise ${pct(d.noise)}`);
          if (d.radius) facts.push(`range ${d.radius}`);
          if (d.work) facts.push(`${d.work} s to secrete`);
          list.append(h('div', { class: `entry ${locked ? 'unseen' : ''}` }, h('img', { src: this.thumb(id), alt: '' }),
            h('div', {}, h('b', {}, d.name), h('span', { class: 'k' }, locked ? 'locked' : (c.machines[id] || c.structs[id] || 0) + ' built'), h('p', {}, d.blurb), h('p', { style: 'margin:0;font:11px var(--f-mono);color:var(--muted)' }, facts.join(' · ')))));
        }
        content.append(list);
      } else {
        const p = this.sim.mutParts || {};
        content.append(h('div', { class: 'prose' },
          h('p', {}, 'Mutuality (0–100) measures how far machines and living things in the meadow are coupled. It is a weighted geometric mean of five parts, so a weak part pulls the whole score down:'),
          h('div', { class: 'kv', style: 'max-width:520px;margin-bottom:12px' },
            h('span', {}, 'Cover: living tiles as a share of open ground (full at 80%)'), h('span', {}, pct(p.cover || 0)),
            h('span', {}, `Diversity: species present out of ${SPECIES_TOTAL}, weighted highest`), h('span', {}, pct(p.diversity || 0)),
            h('span', {}, 'Nomadism: tended plants and decoded, running machines'), h('span', {}, pct(p.coupling || 0)),
            h('span', {}, 'Smooth: one minus the average striation of open ground'), h('span', {}, pct(p.smooth || 0)),
            h('span', {}, 'Stability: essential variables in band'), h('span', {}, pct(p.stability || 0))),
          h('p', {}, 'Machines decode when living tiles surround them, three times faster inside a sensor’s range, and are pulled back by gridded ground and Survey beacons. Output by level: royal ×1.30, I ×1.10, II ×1.25, III ×1.40. Noise by level: ×1.30, ×0.85, ×0.65, ×0.45. Decoded machines tend plants within 2 tiles so they grow and recover faster.'),
          h('p', {}, 'The Homeostat shows the four essential variables. Each has a band: Water 35–75%, Energy over 15% with no machine short of power, Soil over 50%, Quiet over 70%.')));
      }
    };
    draw();
    body.append(tabs, content);
    this.openModal({ title: 'Field Guide', sub: 'What lives here, what it needs, and what the machines do.', body, cls: 'wide' });
  }

  // ---------------------------------------------------------------- placement preview: what this placement will change
  preview(tool, i) {
    const sim = this.sim, s = sim.s, cells = s.cells, def = ITEMS[tool], c = cells[i];
    const near = (r) => sim.within(i, r).map(({ i: j }) => cells[j]).filter((x) => x.ring <= s.radius);
    const rows = [];
    const beaconNear = near(2).some((x) => x.mach && sim.machineAt(x.i)?.type === 'beacon');
    switch (tool) {
      case 'condenser': { const t = near(2).filter((x) => x.base !== 'pond' && x !== c); rows.push(`Wets ${t.length} tiles (now ${pct(t.reduce((a, x) => a + x.moist, 0) / Math.max(1, t.length))} moist)`); break; }
      case 'sensor': { const L = near(2).filter((x) => x.plant); const fresh = L.filter((x) => !(sim.readBy && sim.readBy[x.i] >= 0)); rows.push(`Reads ${L.length} living tiles (${fresh.length} not read yet)`); break; }
      case 'grazer': rows.push(`${near(2).filter((x) => x.plant && x.plant.g >= 0.85 && !ITEMS[x.plant.type].tree).length} ripe plants within 2`); break;
      case 'membrane': rows.push(`About ${(1.6 * 1.3 * (sim.env.sun || 0)).toFixed(1)} energy/s in this light · shades 6 neighbours`); break;
      case 'secretor': rows.push(`Can secrete on ${near(3).filter((x) => !x.mach && x.base !== 'pond').length} tiles`); break;
      case 'scrubber': { const t = near(2); rows.push(`Average toxicity here ${pct(t.reduce((a, x) => a + x.tox, 0) / Math.max(1, t.length))}`); break; }
      case 'shroud': rows.push(`${near(2).filter((x) => x.plant && !ITEMS[x.plant.type].frost).length} frost-tender plants within 2`); break;
      case 'hive': rows.push(`${near(3).filter((x) => x.plant && x.plant.type === 'flower').length} wildflowers within 3`); break;
      case 'digester': rows.push('Fertilises the 6 tiles next to it'); break;
    }
    if (def.cat === 'machine') {
      const life = near(2).filter((x) => x.plant).length;
      rows.push(`Starts Royal: +30% output, loud, grids its tile. ${life >= 3 ? `${life} living tiles nearby will teach it.` : 'Needs plants within 2 to learn.'}`);
      if (beaconNear) rows.push(tool === 'sensor' ? 'Helps take over the nearby beacon.' : 'A beacon within 2 will keep pulling it back to Royal.');
    }
    if ((def.cat === 'struct' || def.cat === 'arch' || def.cat === 'life') && c.stri > 0.45) rows.push('Opens up this gridded tile over time.');
    if (def.perch) rows.push(`${def.perch} bird perch${def.perch > 1 ? 'es' : ''}`);
    if (!rows.length) return '';
    return rows.map((r) => `<p class="good" style="color:var(--teal)">${esc(r)}</p>`).join('');
  }

  // ---------------------------------------------------------------- next-step advisor
  advise() {
    const sim = this.sim, s = sim.s, c = sim.counts, H = s.home, R = s.res, cells = s.cells;
    if (!s.tut.done && s.tut.step < TUT.length - 1) return null;
    const tool = (id, label) => [label || ITEMS[id].name, () => this.selectTool(id)];
    const beacon = s.machines.find((m) => m.type === 'beacon');
    if (beacon) {
      const bc = cells[beacon.cell];
      const hasSensor = s.machines.some((m) => m.type === 'sensor' && hexDist(cells[m.cell].q, cells[m.cell].r, bc.q, bc.r) <= 2);
      return { t: 'Take over the beacon', x: hasSensor ? `It is ${pct(beacon.dec || 0)} taken. Plant on the tiles around it to speed it up.` : 'Put a Sensor Hair within 2 tiles of it, then plant around it.', acts: [['Show it', () => { this.R.focus(beacon.cell); this.select(beacon.cell); }], hasSensor ? tool('moss', 'Moss') : tool('sensor')] };
    }
    if (sim.brownout || H.v[1] < 0.15) return { t: 'Energy is short', x: `Machines are stopping. Add a Solar Membrane or switch something off.${sim.has('digester') ? ' A Digester works at night.' : ' Research Digestion for night power.'}`, acts: [tool('membrane')] };
    if (!c.machines.grazer) return { t: 'Get biomass', x: 'Place a Grazer next to plants. It cuts ripe ones and brings back biomass for planting and resin.', acts: [tool('grazer')] };
    if (!c.machines.secretor) return { t: 'Make resin', x: 'Place a Secretor. It turns biomass into resin, which pays for machines and secretions.', acts: [tool('secretor')] };
    if (!c.machines.sensor) return { t: 'Read the meadow', x: 'Place a Sensor Hair among your plants. It produces Signal for research and helps machines learn.', acts: [tool('sensor')] };
    if (H.v[0] < 0.35) return { t: 'The ground is dry', x: `Water is at ${pct(H.v[0])}. Place a Fog Condenser among your plants, or plant moss (it holds water).`, acts: [tool('condenser'), tool('moss', 'Moss')] };
    if (c.living < 20) return { t: 'Grow more cover', x: 'Plant moss on rubble and clover where toxicity is under 50%. When a plant is selected, green tiles suit it.', acts: [tool('moss', 'Moss'), tool('clover', 'Clover')] };
    const lonely = s.machines.find((m) => m.type !== 'beacon' && m.type !== 'relay' && m.lvl === 0 && (m.life || 0) < 3 && s.time - m.born > 40);
    if (lonely) return { t: `A ${ITEMS[lonely.type].name} can’t learn`, x: 'It has fewer than 3 plants within 2 tiles, so it stays Royal and keeps gridding the ground. Plant around it.', acts: [['Show it', () => { this.R.focus(lonely.cell); this.select(lonely.cell); }], tool('moss', 'Moss')] };
    const ready = RESEARCH.filter((r) => sim.researchState(r.id) === 'ready');
    if (ready.length) return { t: 'Research is ready', x: `You can unlock ${ready.length === 1 ? ready[0].name : ready.length + ' protocols, e.g. ' + ready[0].name}: ${ready[0].desc}`, acts: [['Protocol Tree', () => this.openResearch()]] };
    if (!H.inBand[2]) return { t: 'The soil is poor', x: 'Clover adds fertility. Moss, reeds and the Mycelial Scrubber draw toxins out.', acts: [tool('clover', 'Clover')] };
    if (!H.inBand[3]) return { t: 'Too loud where plants grow', x: 'Royal machines are loud. Machines that have learned are quieter; you can also switch some off.', acts: [] };
    const set = sim.currentObjectives();
    const it = set && set.items.find((x) => !s.obj.done[x.id] && !s.obj.failed[x.id]);
    const tips = {
      cover20: 'Moss and clover near condensers.', signal40: 'Sensors among plants produce Signal.', fauna1: 'Three lattices bring wrens. The Field Guide (G) lists what each animal needs.',
      decode1: 'Sensor Hair and plants next to a beacon when it lands.', species7: 'Research new plants (Shade Flora, Pollen Flora, Wetland).', waterEnd: 'Condensers, moss and ferns.',
      attune3: 'Machines learn with plants around them, fastest inside a sensor’s range.', predator: 'Hares need a Burrow Shell and 8 mature grass or clover; a fox follows 4 hares.', mut55: 'Diversity counts most.',
      frost: 'Shrouds or greenhouses over clover, ferns and wildflowers.', band4: 'Keep all four gauges in their green bands.', smooth: 'Plants, secretions and learned machines open gridded ground; Royal machines grid it.',
    };
    if (it) return { t: 'Next objective', x: `${it.text}. ${tips[it.id] || ''}`, acts: [] };
    if (Object.keys(s.words).length >= 5 && !s.poems.length) return { t: 'Write a poem', x: 'Your meadow has dropped words. Arrange them into lines in the Notebook.', acts: [['Compose', () => this.openNotebook('compose')]] };
    if (sim.isUnlocked('pavilion') && !Object.keys(c.structs).some((k) => ITEMS[k].arch)) return { t: 'Build architecture', x: 'The Architecture tab is open. A Hairy Pavilion needs 2 finished secretions next to it.', acts: [['Architecture', () => this.setCat('arch')]] };
    return { t: 'Tend and expand', x: 'Everything is in band. Work on the next complexity rung (top left), research the Architecture tab, or write a poem from the words you have collected.', acts: [] };
  }
  renderAdvisor() {
    const el = $('#advisor');
    if (!el) return;
    const a = this.advise();
    if (!a) { el.hidden = true; return; }
    const sig = a.t + a.x;
    el.hidden = false;
    if (this.advSig === sig) return;
    this.advSig = sig;
    el.innerHTML = '';
    el.append(h('div', { class: 'ph' }, h('h2', {}, 'Next step'), h('span', { class: 'eyebrow', html: icon('compass') })),
      h('div', { class: 'pb' }, h('b', { class: 'adv-t' }, a.t), h('p', { class: 'note', style: 'margin:3px 0 8px' }, a.x),
        a.acts.length ? h('div', { class: 'actions' }, ...a.acts.map(([l, fn]) => h('button', { class: 'btn sm', onclick: () => { this.g.audio.sfx('click'); fn(); } }, l))) : null));
  }

  // ---------------------------------------------------------------- field notes
  note(key) {
    if (!this.sim) return;
    const s = this.sim.s;
    for (const n of NOTES) {
      if (n.on !== key || s.notes[n.id]) continue;
      s.notes[n.id] = { day: s.day, read: false };
      this.noteQueue.push(n);
    }
    if (this.noteQueue.length && !this.noteTimer) {
      this.noteTimer = setTimeout(() => {
        this.noteTimer = null;
        const q = this.noteQueue.splice(0);
        if (!q.length) return;
        this.g.audio.sfx('note');
        const first = q[0];
        this.toast({ kind: 'note', icon: 'quill', title: q.length === 1 ? `Field note: ${first.title}` : `${q.length} new field notes`, text: q.length === 1 ? `${DISCIPLINES[first.disc]} · click to read` : q.map((n) => n.title).join(' · '), ttl: 6500, onclick: () => this.openNotebook('notes', first.id) });
      }, 600);
    }
  }

  openNotebook(tab = 'notes', noteId) {
    if (this.g.mode !== 'play') return;
    const existing = this.modals.find((m) => m.notebook);
    if (existing) existing.close();
    const s = this.sim.s;
    let cur = noteId || null;
    const body = h('div', { class: 'nb' });
    const tabs = h('div', { class: 'gtabs' });
    const content = h('div');
    const unlocked = () => NOTES.filter((n) => s.notes[n.id]);
    const draw = () => {
      tabs.innerHTML = '';
      const nUnlocked = unlocked().length;
      for (const [id, l] of [['notes', `Field notes · ${nUnlocked}/${NOTES.length}`], ['compose', `Compose · ${Object.values(s.words).reduce((a, b) => a + b, 0)} words`], ['book', `The meadow’s book · ${s.poems.length + s.verse.length}`]]) tabs.append(h('button', { 'aria-pressed': String(tab === id), onclick: () => { tab = id; this.g.audio.sfx('click'); draw(); } }, l));
      content.innerHTML = '';
      if (tab === 'notes') this.drawNotes(content, cur, (id) => { cur = id; draw(); });
      else if (tab === 'compose') this.drawComposer(content, draw);
      else this.drawBook(content);
    };
    draw();
    body.append(tabs, content);
    const md = this.openModal({ title: 'Notebook', sub: 'Optional. Short notes on the real ideas behind what you just did, and the words your meadow drops.', body, cls: 'wide' });
    md.notebook = true;
    md.redraw = draw;
  }

  drawNotes(el, cur, pickNote) {
    const s = this.sim.s;
    const list = h('div', { class: 'nlist' });
    for (const [d, name] of Object.entries(DISCIPLINES)) {
      const ns = NOTES.filter((n) => n.disc === d);
      list.append(h('div', { class: 'nd' }, `${name} · ${ns.filter((n) => s.notes[n.id]).length}/${ns.length}`));
      for (const n of ns) {
        const st = s.notes[n.id];
        list.append(h('button', { class: `ni ${st ? '' : 'locked'} ${cur === n.id ? 'on' : ''} ${st && !st.read ? 'new' : ''}`, disabled: !st, onclick: () => pickNote(n.id) }, st ? n.title : 'Not found yet'));
      }
    }
    const firstUnlocked = NOTES.find((n) => s.notes[n.id]);
    const n = NOTES.find((x) => x.id === cur) || firstUnlocked;
    const view = h('div', { class: 'nview' });
    if (!n) view.append(h('p', { class: 'note' }, 'Notes appear as you play: placing your first moss, catching your first fog, meeting your first animal.'));
    else {
      const st = s.notes[n.id];
      st.read = true;
      view.append(h('div', { class: 'eyebrow' }, DISCIPLINES[n.disc]), h('h3', {}, n.title), h('p', {}, n.body), h('div', { class: 'ingame' }, h('b', {}, 'In the game  '), n.game));
      if (n.q) {
        const box = h('div', { class: 'quiz' }, h('b', {}, 'Quick check'), h('p', {}, n.q.ask));
        if (st.answered !== undefined) box.append(h('p', { class: st.answered === n.q.a ? 'good' : 'note' }, st.answered === n.q.a ? `Correct: ${n.q.opts[n.q.a]}. +5 signal.` : `The answer is: ${n.q.opts[n.q.a]}.`));
        else box.append(h('div', { class: 'actions' }, ...n.q.opts.map((o, k) => h('button', { class: 'btn sm', onclick: () => {
          st.answered = k;
          if (k === n.q.a) { this.sim.grant({ signal: 5 }); this.g.audio.sfx('objective'); } else this.g.audio.sfx('invalid');
          pickNote(n.id);
        } }, o))));
        view.append(box);
      }
    }
    el.append(h('div', { class: 'nbody' }, list, view));
  }

  drawComposer(el, redraw) {
    const s = this.sim.s, C = this.comp;
    const used = {};
    for (const l of C.lines) for (const t of l) if (!t.fn) used[t.w] = (used[t.w] || 0) + 1;
    const lines = h('div', { class: 'clines' });
    C.lines.forEach((l, k) => {
      const row = h('div', { class: `cline ${k === C.cur ? 'cur' : ''}`, onclick: () => { C.cur = k; redraw(); } }, h('span', { class: 'cn' }, String(k + 1)));
      if (!l.length) row.append(h('span', { class: 'ph2' }, k === C.cur ? 'click words below to add them to this line' : 'empty line'));
      l.forEach((t, j) => row.append(h('button', { class: `wchip ${t.fn ? 'fn' : ''}`, title: 'Remove', onclick: (e) => { e.stopPropagation(); l.splice(j, 1); redraw(); } }, t.w)));
      lines.append(row);
    });
    const ctl = h('div', { class: 'actions' },
      h('button', { class: 'btn sm', disabled: C.lines.length >= 6, onclick: () => { C.lines.push([]); C.cur = C.lines.length - 1; redraw(); } }, '+ New line'),
      h('button', { class: 'btn sm ghost', onclick: () => { C.lines = [[]]; C.cur = 0; redraw(); } }, 'Clear'));
    // bank
    const bank = h('div', { class: 'bank' });
    const avail = Object.entries(s.words).map(([w, n]) => [w, n - (used[w] || 0)]).filter(([, n]) => n > 0).sort((a, b) => (WORD_SRC[a[0]] || '').localeCompare(WORD_SRC[b[0]] || '') || a[0].localeCompare(b[0]));
    bank.append(h('div', { class: 'eyebrow' }, `Words your meadow has given you · ${avail.reduce((a, [, n]) => a + n, 0)}`));
    if (!avail.length) bank.append(h('p', { class: 'note' }, 'None yet. Words drop when grazers harvest, animals arrive, beacons are taken over, secretions finish and the weather turns.'));
    bank.append(h('div', { class: 'chips' }, ...avail.map(([w, n]) => h('button', { class: `wchip src-${WORD_SRC[w]}`, title: `from ${WORD_SRC[w]}`, onclick: () => { C.lines[C.cur].push({ w }); this.g.audio.sfx('hover'); redraw(); } }, w, n > 1 ? h('small', {}, `×${n}`) : null))));
    bank.append(h('div', { class: 'eyebrow', style: 'margin-top:10px' }, 'Joining words · always available'));
    bank.append(h('div', { class: 'chips' }, ...FUNCTION_WORDS.map((w) => h('button', { class: 'wchip fn', onclick: () => { C.lines[C.cur].push({ w, fn: true }); redraw(); } }, w))));
    // analysis
    const words = C.lines.map((l) => l.map((t) => t.w));
    const A = analyse(words);
    const reading = Object.keys(this.sim.counts.structs).includes('reading');
    const reward = A.reward * (reading ? 2 : 1);
    const an = h('div', { class: 'analysis' },
      h('div', { class: 'eyebrow' }, 'What the poem is doing'),
      h('div', { class: 'syl' }, ...A.syl.map((n, k) => h('span', {}, `line ${k + 1}: ${n} syllable${n === 1 ? '' : 's'}`))),
      A.devices.length ? h('div', { class: 'devs' }, ...A.devices.map((d) => h('div', {}, h('b', {}, d.name), `: ${d.how}`))) : h('p', { class: 'note' }, 'No devices yet. Try starting two lines with the same word, ending two lines on the same sound, or two neighbouring words with the same first letter. Three lines of 5, 7 and 5 syllables make a haiku.'),
      h('p', { class: 'note' }, A.ok ? `Inscribing pays ${reward} signal${reading ? ' (doubled by your Reading Room)' : ''} and uses up the meadow’s words you placed.` : 'A poem needs at least 2 lines and 3 words from the meadow.'),
      h('button', { class: 'btn primary', disabled: !A.ok, onclick: () => {
        if (this.sim.inscribe(C.lines.filter((l) => l.length), reward, words.find((l) => l.length)?.join(' ') || '')) {
          this.g.audio.sfx('research');
          this.toast({ kind: 'good', icon: 'quill', title: `Poem inscribed · +${reward} signal`, text: A.devices.map((d) => d.name).join(', ') || 'Plain verse' });
          C.lines = [[]]; C.cur = 0; redraw();
        }
      } }, 'Inscribe in the meadow’s book'));
    el.append(h('div', { class: 'composer' }, h('div', {}, lines, ctl, an), bank));
  }

  drawBook(el) {
    const s = this.sim.s;
    const wrap = h('div', { class: 'book' });
    if (!s.poems.length && !s.verse.length) wrap.append(h('p', { class: 'note' }, 'Empty so far. The meadow writes a stanza at the end of each season, and your inscribed poems are kept here.'));
    const items = [...s.verse.map((v) => ({ kind: 'verse', ...v })), ...s.poems.map((p) => ({ kind: 'poem', ...p }))].sort((a, b) => (a.year - b.year) || (a.season - b.season));
    for (const it of items) {
      wrap.append(h('div', { class: `bentry ${it.kind}` }, h('div', { class: 'eyebrow' }, `${it.kind === 'verse' ? 'The meadow' : 'You'} · ${SEASONS[it.season].name}, year ${it.year}${it.reward ? ' · +' + it.reward + ' signal' : ''}`), ...it.lines.map((l) => h('div', { class: 'vl' }, l))));
    }
    el.append(wrap);
  }

  // ---------------------------------------------------------------- season card & ending
  onSeason({ summary, season, year }) {
    this.g.audio.sfx('season');
    this.g.autosave();
    const se = SEASONS[season];
    const next = this.sim.currentObjectives();
    const notes = {
      spring: 'Rain is frequent and growth is quick. Storms are rare.',
      summer: 'Heatwaves raise evaporation by 60%. Sun is strong, so membranes produce more.',
      autumn: 'Fog and wind. Condensers and spires work well. Birch leaf litter fertilises the ground.',
      winter: 'Short days, frost and snow. Growth slows to a third. Tender plants need warmth.',
    }[se.id];
    const body = h('div', { style: 'display:grid;gap:16px' },
      h('div', { class: 'sc-hero' }, h('div', { class: 'e' }, `${SEASONS[summary.season].name} ends`), h('h3', {}, `${se.name}${year > 1 ? ' · Year ' + year : ''}`), h('p', {}, notes)),
      h('div', { class: 'sc-grid' }, ...[[summary.mutAvg, 'Mutuality avg'], [summary.species, 'Species'], [summary.living, 'Living tiles'], [summary.structs, 'Secretions']].map(([v, l]) => h('div', { class: 'stat' }, h('b', {}, String(v)), h('span', {}, l)))),
      summary.verse ? h('div', { class: 'verse' }, h('div', { class: 'eyebrow', style: 'margin-bottom:6px' }, 'The meadow’s verse for the season'), ...summary.verse.map((l) => h('div', { class: 'vl' }, l))) : null,
      summary.results.length ? h('div', {}, h('div', { class: 'eyebrow', style: 'margin-bottom:6px' }, `${summary.title} · results`), h('div', { class: 'reslist' }, ...summary.results.map((r) => h('div', { class: r.done ? '' : 'no' }, r.text)))) : null,
      next ? h('div', {}, h('div', { class: 'eyebrow', style: 'margin-bottom:6px' }, `Next: ${next.title}`), h('p', { class: 'note', style: 'margin-bottom:6px' }, next.brief), h('div', { class: 'reslist' }, ...next.items.map((it) => h('div', { class: 'no', style: 'color:var(--ink)' }, it.text)))) : null);
    const md = this.openModal({ title: 'A new season', body, cls: 'mid seasoncard', closable: false, footer: [h('button', { class: 'btn primary', onclick: () => md.close() }, `Begin ${se.name}`)] });
    this.banner(`Year ${year}`, se.name);
  }

  onEnding(d) {
    const E = ENDINGS[d.id];
    this.g.audio.sfx('ending');
    this.g.autosave();
    const st = d.stats || this.sim.s.stats;
    const body = h('div', { style: 'display:grid;gap:16px' },
      h('div', { class: 'sc-hero' }, h('div', { class: 'e' }, d.id === 'autonomy' ? 'Protocol complete' : 'Year one assessed'), h('h3', {}, E.title), h('p', {}, E.text)),
      h('div', { class: 'sc-grid' }, ...[[d.mutAvg, d.id === 'autonomy' ? 'Mutuality' : 'Winter mutuality'], [d.species, 'Species'], [pct(d.coverage || 0), 'Cover'], [Math.round(this.sim.s.mutPeak), 'Peak mutuality'],
        [st.planted, 'Plants placed'], [st.built, 'Secretions'], [Math.round(st.signalTotal), 'Signal read'], [Math.floor(this.sim.s.day) + 1, 'Days']].map(([v, l]) => h('div', { class: 'stat' }, h('b', {}, String(v)), h('span', {}, l)))));
    const md = this.openModal({
      title: d.id === 'autonomy' ? 'Autonomy' : 'The assessment', body, cls: 'mid ending', closable: false,
      footer: [h('button', { class: 'btn ghost', onclick: () => { md.close(); this.g.quitToTitle(); } }, 'Return to title'),
        h('button', { class: 'btn primary', onclick: () => { this.sim.s.endless = true; md.close(); } }, 'Keep tending')],
    });
    this.g.renderer.ctl.autoRotate = true;
    this.g.renderer.ctl.autoRotateSpeed = 0.35;
    const stop = () => { this.g.renderer.ctl.autoRotate = false; };
    md.el.querySelectorAll('button').forEach((b) => b.addEventListener('click', stop));
  }
}
