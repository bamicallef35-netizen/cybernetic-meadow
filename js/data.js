// Cybernetic Meadow: static game data: items, plants, machines, secretions, fauna, research, seasons, weather, objectives.
// Everything here is plain data or pure functions of the counts object that Sim computes once per second.

export const DAY_LEN = 60;            // seconds of game time per day
export const DAYS_PER_SEASON = 6;
export const SEASONS_PER_YEAR = 4;
export const MAX_R = 12;              // hex radius of the whole quarry
export const START_R = 4;             // radius unlocked at the start
export const STEP = 0.25;             // fixed simulation step (game seconds)
export const SPECIES_TOTAL = 15;

export const SEASONS = [
  { id: 'spring', name: 'Spring', growth: 1.15, evap: 0.9, sun: 1.0, temp: 0.55, dayFrac: 0.6 },
  { id: 'summer', name: 'Summer', growth: 1.0, evap: 1.5, sun: 1.25, temp: 0.85, dayFrac: 0.68 },
  { id: 'autumn', name: 'Autumn', growth: 0.8, evap: 0.85, sun: 0.85, temp: 0.42, dayFrac: 0.54 },
  { id: 'winter', name: 'Winter', growth: 0.35, evap: 0.5, sun: 0.6, temp: 0.12, dayFrac: 0.44 },
];

export const WEATHER = {
  clear:    { name: 'Clear',    cloud: 0.05, rain: 0,   fog: 0,   wind: 0.25, temp: 0.05 },
  overcast: { name: 'Overcast', cloud: 0.65, rain: 0,   fog: 0.1, wind: 0.4,  temp: 0 },
  rain:     { name: 'Rain',     cloud: 0.9,  rain: 1,   fog: 0.25, wind: 0.45, temp: -0.03 },
  fog:      { name: 'Fog',      cloud: 0.55, rain: 0,   fog: 1,   wind: 0.08, temp: -0.02 },
  storm:    { name: 'Storm',    cloud: 0.97, rain: 1.5, fog: 0.15, wind: 1,   temp: -0.05, storm: true },
  heat:     { name: 'Heatwave', cloud: 0,    rain: 0,   fog: 0,   wind: 0.15, temp: 0.25, evap: 1.6 },
  frost:    { name: 'Frost',    cloud: 0.1,  rain: 0,   fog: 0.2, wind: 0.2,  temp: -0.3, frost: true },
  snow:     { name: 'Snow',     cloud: 0.85, rain: 0.25, fog: 0.3, wind: 0.35, temp: -0.25, frost: true, snow: true },
};

export const WEATHER_TABLE = {
  spring: { clear: 3, overcast: 2, rain: 3.2, fog: 2, storm: 0.4 },
  summer: { clear: 4, overcast: 1, rain: 1.1, heat: 2.6, storm: 1 },
  autumn: { clear: 2, overcast: 2.5, rain: 2.2, fog: 2.6, storm: 1.2 },
  winter: { clear: 1.4, overcast: 2, fog: 1.4, frost: 2.6, snow: 2.6 },
};

export const DIFFICULTY = {
  gentle:   { name: 'Gentle',   start: 1.5,  evap: 0.8, frost: 0.5, storm: 0.5, research: 0.8, growth: 1.15, desc: 'More starting stock, milder weather, cheaper research.' },
  standard: { name: 'Standard', start: 1,    evap: 1,   frost: 1,   storm: 1,   research: 1,   growth: 1,    desc: 'The intended balance.' },
  harsh:    { name: 'Harsh',    start: 0.75, evap: 1.2, frost: 1.45, storm: 1.6, research: 1.2, growth: 0.9,  desc: 'Less stock, hotter summers, harder frosts, more storms.' },
};

export const BASES = {
  rubble: { name: 'Rubble', desc: 'Crushed stone and old fill. Toxic, poor, drains fast. Turns into soil once fertility is above 32% and toxicity below 30%.' },
  soil:   { name: 'Soil', desc: 'Formed soil. Grass seeds itself here.' },
  rock:   { name: 'Rock', desc: 'Exposed bedrock. Only moss and lichen take hold. Machines can stand on it.' },
  pond:   { name: 'Pond', desc: 'Open water. Saturates the tiles around it. Reeds grow at the edge.' },
};

// ---------------------------------------------------------------- items
// cat: life | machine | struct | tool
export const ITEMS = {
  // ------------------------------------------------ LIFE
  moss: {
    cat: 'life', kind: 'plant', name: 'Moss', cost: { biomass: 2 },
    blurb: 'Pioneer cover. Takes hold on rubble, rock and resin. Holds water in the ground and slowly draws toxins out.',
    grow: 1 / 50, moist: [0.22, 1.01], fert: 0, tox: 0.85, light: 'any', on: ['rubble', 'soil', 'rock', 'resin'], frost: true,
    fx: { fert: 0.0007, tox: -0.0016, retain: 0.3, use: 0.0002 }, yield: 1, spread: 0.004,
  },
  clover: {
    cat: 'life', kind: 'plant', name: 'Clover', cost: { biomass: 3 },
    blurb: 'Fixes nitrogen into the soil. Grazers and hares eat it. Needs some water and toxicity below 50%.',
    grow: 1 / 42, moist: [0.26, 0.86], fert: 0.1, tox: 0.5, light: 'sun', on: ['rubble', 'soil'], frost: false,
    fx: { fert: 0.0016, tox: -0.0003, retain: 0.1, use: 0.0006 }, yield: 3, spread: 0.007, food: true,
  },
  grass: {
    cat: 'life', kind: 'plant', name: 'Meadow grass', cost: null, wild: true,
    blurb: 'Seeds itself into any tile with enough water and fertility and little toxicity. Food for hares and deer.',
    grow: 1 / 34, moist: [0.28, 0.92], fert: 0.24, tox: 0.38, light: 'sun', on: ['rubble', 'soil'], frost: true,
    fx: { fert: 0.0003, retain: 0.2, use: 0.0005 }, yield: 2, spread: 0, food: true,
  },
  fern: {
    cat: 'life', kind: 'plant', name: 'Fern', cost: { biomass: 5 }, unlock: 'fern',
    blurb: 'Wants shade and wet ground. Grows faster on a Lattice. Holds a lot of water.',
    grow: 1 / 75, moist: [0.44, 1.01], fert: 0.18, tox: 0.42, light: 'shade', on: ['rubble', 'soil', 'resin'], frost: false,
    fx: { fert: 0.0005, retain: 0.45, use: 0.0007 }, yield: 4, spread: 0.004, climb: true,
  },
  flower: {
    cat: 'life', kind: 'plant', name: 'Wildflowers', cost: { biomass: 4 }, unlock: 'flower',
    blurb: 'Feed bees and moths. Need fertile, low-toxicity ground and full light. Spread faster when pollinated.',
    grow: 1 / 58, moist: [0.3, 0.76], fert: 0.3, tox: 0.3, light: 'sun', on: ['rubble', 'soil', 'resin'], frost: false,
    fx: { fert: 0.0002, use: 0.0005 }, yield: 1.5, spread: 0.009, pollen: true, climb: true,
  },
  reed: {
    cat: 'life', kind: 'plant', name: 'Reeds', cost: { biomass: 4 }, unlock: 'pond',
    blurb: 'Grow in ponds and saturated ground. Strip toxins from their tile and the tiles around them. Frogs need them.',
    grow: 1 / 52, moist: [0.72, 1.01], fert: 0, tox: 1.01, light: 'sun', on: ['pond', 'soil', 'rubble'], frost: true,
    fx: { tox: -0.004, retain: 0.2 }, yield: 2.5, spread: 0.006,
  },
  lichen: {
    cat: 'life', kind: 'plant', name: 'Lichen', cost: { biomass: 3 }, unlock: 'lichen',
    blurb: 'Grows only on rock and secreted resin. Very slow. A mature crust produces Signal on its own, double inside a sensor range.',
    grow: 1 / 150, moist: [0.08, 1.01], fert: 0, tox: 0.95, light: 'any', on: ['rock', 'resin'], frost: true,
    fx: { tox: -0.0004 }, yield: 0.5, spread: 0.002, signal: 0.014,
  },
  birch: {
    cat: 'life', kind: 'plant', name: 'Birch', cost: { biomass: 12 }, unlock: 'birch',
    blurb: 'A tree. Takes about six days to mature. Shades its neighbours, drops leaf litter, houses birds. Deer need birches.',
    grow: 1 / 300, moist: [0.34, 0.82], fert: 0.38, tox: 0.24, light: 'sun', on: ['soil'], frost: true,
    fx: { fert: 0.001, retain: 0.2, use: 0.0011 }, yield: 0, spread: 0.002, tree: true,
  },

  // ------------------------------------------------ MACHINES
  membrane: {
    cat: 'machine', kind: 'machine', name: 'Solar Membrane', cost: { resin: 12 },
    blurb: 'A translucent film that turns daylight into energy and follows the sun. Shades the tiles next to it.',
    power: 1.6, noise: 0.05, radius: 1, prio: 0,
  },
  condenser: {
    cat: 'machine', kind: 'machine', name: 'Fog Condenser', cost: { resin: 15 },
    blurb: 'A mesh mast that pulls water out of the air and wets the ground within 2 tiles. Twice as effective in fog.',
    use: 0.4, noise: 0.14, radius: 2, rate: 0.0062, prio: 1,
  },
  sensor: {
    cat: 'machine', kind: 'machine', name: 'Sensor Hair', cost: { resin: 10 },
    blurb: 'Reads every living tile within 2 and every animal, and turns what it reads into Signal (a tile read by two sensors counts once). Machines in its range learn three times faster. Put one next to a Survey beacon to take it over.',
    use: 0.1, noise: 0, radius: 2, prio: 0,
  },
  grazer: {
    cat: 'machine', kind: 'machine', name: 'Grazer', cost: { resin: 18 },
    blurb: 'A small rover that cuts mature plants within 2 tiles and returns biomass. Cut plants regrow.',
    use: 0.25, noise: 0.3, radius: 2, interval: 3, prio: 6,
  },
  secretor: {
    cat: 'machine', kind: 'machine', name: 'Secretor', cost: { resin: 25 },
    blurb: 'Converts biomass into resin one-for-one, using energy. Extrudes secretions (Lattice, Shell, Gutter, Tower) on tiles within 3.',
    use: 0.6, noise: 0.32, radius: 3, prio: 7,
  },
  digester: {
    cat: 'machine', kind: 'machine', name: 'Digester', cost: { resin: 20 }, unlock: 'digester',
    blurb: 'Burns biomass into energy at any hour, including night. Its digestate fertilises the tiles around it.',
    burn: 0.2, yieldE: 1.9, noise: 0.2, radius: 1, prio: 0,
  },
  battery: {
    cat: 'machine', kind: 'machine', name: 'Battery Root', cost: { resin: 16 }, unlock: 'battery',
    blurb: 'Stores energy in the ground. +120 energy capacity. Silent.',
    cap: 120, noise: 0, radius: 0, prio: 0,
  },
  scrubber: {
    cat: 'machine', kind: 'machine', name: 'Mycelial Scrubber', cost: { resin: 22 }, unlock: 'scrubber',
    blurb: 'Feeds fungal mycelium into the ground to break down toxins within 2 tiles.',
    use: 0.45, noise: 0.1, radius: 2, rate: 0.0032, prio: 3,
  },
  spire: {
    cat: 'machine', kind: 'machine', name: 'Wind Spire', cost: { resin: 28 }, unlock: 'spire',
    blurb: 'A vertical turbine. Generates energy from wind, day and night. Loud.',
    power: 2.6, noise: 0.32, radius: 2, prio: 0,
  },
  hive: {
    cat: 'machine', kind: 'machine', name: 'Hive', cost: { resin: 20, biomass: 10 }, unlock: 'hive',
    blurb: 'Houses bees. Bees can settle with a single mature wildflower. Pollinated plants within 3 grow faster.',
    use: 0.08, noise: 0.04, radius: 3, prio: 4,
  },
  seeder: {
    cat: 'machine', kind: 'machine', name: 'Seeder', cost: { resin: 24 }, unlock: 'seeder',
    blurb: 'Prints seed into empty tiles within 2, choosing the plant that best fits each tile. Costs biomass per seed.',
    use: 0.2, noise: 0.14, radius: 2, interval: 6, prio: 5,
  },
  shroud: {
    cat: 'machine', kind: 'machine', name: 'Warm Mist Shroud', cost: { resin: 30 }, unlock: 'shroud',
    blurb: 'Breathes warm mist over tiles within 2. Protects plants from frost and adds a little moisture.',
    use: 0.7, noise: 0.1, radius: 2, prio: 2,
  },

  // ------------------------------------------------ ROYAL (placed by the Survey, not buildable)
  beacon: {
    cat: 'royal', kind: 'machine', name: 'Survey Beacon', cost: null,
    blurb: 'Placed by the Survey. It grids the ground within 2 tiles and turns nearby machines back to Royal. It cannot be removed. Take it over by putting a Sensor Hair, plants and learning machines within 2.',
    noise: 0.3, radius: 2, prio: 0,
  },
  relay: {
    cat: 'royal', kind: 'machine', name: 'Nomad Relay', cost: null,
    blurb: 'A Survey beacon your meadow has taken over. It produces Signal, opens up gridded ground within 2 and helps the plants there. Each one you take makes the Survey come back harder.',
    noise: 0.02, radius: 2, prio: 0,
  },

  // ------------------------------------------------ SECRETIONS
  lattice: {
    cat: 'struct', kind: 'struct', name: 'Lattice', cost: { resin: 8 },
    blurb: 'A matted, hairy resin net. Opens up gridded ground on its tile. Ferns and wildflowers climb it and grow 25% faster. Holds moisture. A perch for birds. Lichen and moss grow on it.',
    work: 10, retain: 0.15, perch: 1,
  },
  shell: {
    cat: 'struct', kind: 'struct', name: 'Burrow Shell', cost: { resin: 14 }, unlock: 'shell',
    blurb: 'A woven resin dome. Shelters three hares. Foxes den in it too.',
    work: 14, retain: 0.2, shelter: 3,
  },
  gutter: {
    cat: 'struct', kind: 'struct', name: 'Gutter', cost: { resin: 5 }, unlock: 'gutter',
    blurb: 'A secreted channel. Water moves between connected gutters (and ponds) eight times faster than through ground.',
    work: 6, retain: 0, flow: 8,
  },
  tower: {
    cat: 'struct', kind: 'struct', name: 'Hair Tower', cost: { resin: 30 }, unlock: 'tower',
    blurb: 'A tall hairy column. Its hairs collect fog without power, wetting tiles within 1. Two bird perches. Takes lightning strikes.',
    work: 26, retain: 0.2, perch: 2, fog: 0.0035,
  },

  // ------------------------------------------------ ARCHITECTURE (late-game secreted constructions)
  pavilion: {
    cat: 'arch', kind: 'struct', arch: true, name: 'Hairy Pavilion', cost: { resin: 60 }, unlock: 'humours',
    blurb: 'A dwelling secreted around its inhabitants, after R&Sie(n)’s hairy, humid houses. Two people live here: they tend every tile within 2 as a level III machine would, and read the life around them (+0.04 signal/s). Needs 2 finished secretions next to it.',
    work: 40, retain: 0.25, perch: 2, needs: { adjStruct: 2 },
  },
  greenhouse: {
    cat: 'arch', kind: 'struct', arch: true, name: 'Humid Greenhouse', cost: { resin: 50 }, unlock: 'humours',
    blurb: 'A translucent secreted envelope. Short-wave sunlight passes in; the long-wave heat it turns into is held (the greenhouse effect). Tiles within 1 never frost and their plants grow 30% faster. Needs a machine or secretion next to it.',
    work: 32, retain: 0.4, needs: { adjAny: 1 },
  },
  reading: {
    cat: 'arch', kind: 'struct', arch: true, name: 'Reading Room', cost: { resin: 55 }, unlock: 'humours',
    blurb: 'A spiral room where the meadow’s verse is read aloud. Sensors within 2 produce 50% more Signal, and every poem you inscribe pays double while a Reading Room stands. Needs a Sensor Hair within 2.',
    work: 36, retain: 0.2, needs: { sensorNear: 2 },
  },
  commons: {
    cat: 'arch', kind: 'struct', arch: true, name: 'The Commons', cost: { resin: 70 }, unlock: 'commons',
    blurb: 'An open canopy held in common, against enclosure. Ground within 2 cannot be striated, and Survey beacons cannot land there. Needs 3 living tiles next to it.',
    work: 45, retain: 0.2, perch: 1, needs: { adjLiving: 3 },
  },
  hall: {
    cat: 'arch', kind: 'struct', arch: true, name: 'Fog Hall', cost: { resin: 90 }, unlock: 'hall',
    blurb: 'Three hairy towers joined into one vault. Collects fog without power over tiles within 2, smooths them, and gives birds four perches. Needs a Hair Tower next to it.',
    work: 55, retain: 0.3, perch: 4, fog: 0.006, needs: { adjType: 'tower' },
  },

  // ------------------------------------------------ TOOLS
  inspect: { cat: 'tool', kind: 'tool', name: 'Inspect', blurb: 'Select a tile to read its fields and anything on it.' },
  pond: { cat: 'tool', kind: 'tool', name: 'Dig Pond', cost: { energy: 25 }, unlock: 'pond', blurb: 'Excavate a tile into a pond. Saturates the ground around it.' },
  recycle: { cat: 'tool', kind: 'tool', name: 'Recycle', blurb: 'Remove a machine, secretion or plant. Machines and secretions return half their resin.' },
};

export const CATS = [
  { id: 'life', name: 'Life', items: ['moss', 'clover', 'fern', 'flower', 'reed', 'lichen', 'birch'] },
  { id: 'machine', name: 'Machines', items: ['membrane', 'condenser', 'sensor', 'grazer', 'secretor', 'digester', 'battery', 'scrubber', 'spire', 'hive', 'seeder', 'shroud'] },
  { id: 'struct', name: 'Secretions', items: ['lattice', 'shell', 'gutter', 'tower'] },
  { id: 'arch', name: 'Architecture', items: ['pavilion', 'greenhouse', 'reading', 'commons', 'hall'] },
  { id: 'tool', name: 'Tools', items: ['inspect', 'pond', 'recycle'] },
];

export const PLANT_IDS = ['moss', 'clover', 'grass', 'fern', 'flower', 'reed', 'lichen', 'birch'];

// ---------------------------------------------------------------- fauna
// habitat(c, sim) → { cap, checks: [{ t, ok, v }] }
export const FAUNA = {
  bee: {
    name: 'Bees', kind: 'Insect', max: 16,
    desc: 'Pollinate wildflowers and clover. Flowers spread faster and grow quicker while bees are present.',
    habitat: (c) => {
      const fl = c.mature.flower || 0, hive = c.machines.hive || 0;
      const ok = fl >= 3 || (hive > 0 && fl >= 1);
      return { cap: ok ? Math.floor(fl / 2) + hive * 4 : 0, checks: [{ t: '3 mature wildflowers, or 1 with a Hive', ok, v: `${fl} flowers · ${hive} hive` }] };
    },
  },
  moth: {
    name: 'Moths', kind: 'Insect', max: 8, night: true,
    desc: 'Arrive after dark, drawn to machine lights. Pollinate at night at half the rate of bees.',
    habitat: (c) => {
      const m = c.machinesOn, food = c.mature.flower || 0;
      const checks = [
        { t: 'Night', ok: c.night, v: c.night ? 'now' : 'day' },
        { t: '4 running machines (their lights)', ok: m >= 4, v: `${m}` },
        { t: '2 mature wildflowers', ok: food >= 2, v: `${food}` },
      ];
      return { cap: checks.every((k) => k.ok) ? Math.min(8, Math.floor(m / 2)) : 0, checks };
    },
  },
  hare: {
    name: 'Hares', kind: 'Mammal', max: 12,
    desc: 'Graze grass and clover and fertilise the ground. Need shelter. Too many hares strip the cover.',
    habitat: (c) => {
      const food = c.food, sh = c.structs.shell || 0;
      const checks = [
        { t: '8 mature grass or clover', ok: food >= 8, v: `${food}` },
        { t: 'A Burrow Shell', ok: sh > 0, v: `${sh}` },
        { t: 'Noise under 50% where plants live', ok: c.noiseLiving < 0.5, v: `${Math.round(c.noiseLiving * 100)}%` },
        { t: 'Gridded ground under 50% where plants live', ok: c.striLiving < 0.5, v: `${Math.round(c.striLiving * 100)}%` },
      ];
      return { cap: checks.every((k) => k.ok) ? Math.min(Math.floor(food / 4), sh * 3) : 0, checks };
    },
  },
  frog: {
    name: 'Frogs', kind: 'Amphibian', max: 8,
    desc: 'Live at the pond edge among reeds. Call at night. Sensors read them as well as plants.',
    habitat: (c) => {
      const ponds = c.ponds, reeds = c.plants.reed || 0;
      const checks = [
        { t: 'A pond', ok: ponds > 0, v: `${ponds}` },
        { t: '2 reeds', ok: reeds >= 2, v: `${reeds}` },
      ];
      return { cap: checks.every((k) => k.ok) ? Math.min(ponds * 2 + 1, reeds) : 0, checks };
    },
  },
  bird: {
    name: 'Wrens', kind: 'Bird', max: 8,
    desc: 'Perch on lattices, towers and birches. Carry seed from mature plants to tiles up to 3 away.',
    habitat: (c) => {
      const p = c.perches;
      const checks = [
        { t: '3 perches (Lattice 1, Hair Tower 2, young Birch 2)', ok: p >= 3, v: `${p}` },
        { t: 'Noise under 40% where plants live', ok: c.noiseLiving < 0.4, v: `${Math.round(c.noiseLiving * 100)}%` },
        { t: 'Gridded ground under 55% where plants live', ok: c.striLiving < 0.55, v: `${Math.round(c.striLiving * 100)}%` },
      ];
      return { cap: checks.every((k) => k.ok) ? Math.floor(p / 2) + 1 : 0, checks };
    },
  },
  fox: {
    name: 'Fox', kind: 'Mammal', max: 2,
    desc: 'Hunts hares and keeps their numbers down. Dens in a Burrow Shell.',
    habitat: (c) => {
      const h = c.fauna.hare || 0, sh = c.structs.shell || 0;
      const checks = [
        { t: '4 hares', ok: h >= 4, v: `${h}` },
        { t: 'A Burrow Shell', ok: sh > 0, v: `${sh}` },
      ];
      return { cap: checks.every((k) => k.ok) ? Math.min(2, Math.floor(h / 4)) : 0, checks };
    },
  },
  deer: {
    name: 'Deer', kind: 'Mammal', max: 4,
    desc: 'The largest mammal the meadow can hold. Shy of machine noise. Grazes and fertilises widely.',
    habitat: (c) => {
      const b = c.birchYoung, food = c.food;
      const checks = [
        { t: '2 birches at half growth', ok: b >= 2, v: `${b}` },
        { t: '24 mature grass or clover', ok: food >= 24, v: `${food}` },
        { t: 'Noise under 25% where plants live', ok: c.noiseLiving < 0.25, v: `${Math.round(c.noiseLiving * 100)}%` },
        { t: 'Open ground: gridding under 30% where plants live', ok: c.striLiving < 0.3, v: `${Math.round(c.striLiving * 100)}%` },
        { t: 'No Survey beacon standing', ok: c.beacons === 0, v: `${c.beacons}` },
      ];
      return { cap: checks.every((k) => k.ok) ? Math.min(4, 1 + Math.floor(b / 3)) : 0, checks };
    },
  },
};
export const FAUNA_IDS = Object.keys(FAUNA);

// ---------------------------------------------------------------- research (the Protocol Tree)
// branch rows: 0 Secretion · 1 Ecology · 2 Coupling
export const BRANCHES = ['Secretion', 'Ecology', 'Coupling'];
export const RESEARCH = [
  { id: 'base', tier: 0, branch: 1, name: 'Inoculation Kit', cost: 0, start: true,
    unlocks: ['moss', 'clover', 'membrane', 'condenser', 'sensor', 'grazer', 'secretor', 'lattice'],
    desc: 'The starting toolkit: moss, clover, membranes, condensers, sensors, grazers, the Secretor and the Lattice.' },

  { id: 'battery', tier: 1, branch: 0, name: 'Root Storage', cost: 18, req: ['base'], unlocks: ['battery'], desc: 'Battery Root: +120 energy capacity.' },
  { id: 'digester', tier: 1, branch: 0, name: 'Digestion', cost: 22, req: ['base'], unlocks: ['digester'], desc: 'Digester: burns biomass into energy at night and fertilises around it.' },
  { id: 'shell', tier: 1, branch: 0, name: 'Shell Protocol', cost: 30, req: ['base'], unlocks: ['shell'], desc: 'Burrow Shell secretion. Hares and foxes need shelter.' },
  { id: 'fern', tier: 1, branch: 1, name: 'Shade Flora', cost: 20, req: ['base'], unlocks: ['fern'], desc: 'Fern: a shade plant that holds water and climbs lattices.' },
  { id: 'flower', tier: 1, branch: 1, name: 'Pollen Flora', cost: 26, req: ['base'], unlocks: ['flower'], desc: 'Wildflowers: food for bees and moths.' },
  { id: 'pond', tier: 1, branch: 1, name: 'Wetland', cost: 30, req: ['base'], unlocks: ['pond', 'reed'], desc: 'Dig Pond tool and Reeds. Ponds saturate their neighbours; reeds strip toxins.' },
  { id: 'scrubber', tier: 1, branch: 2, name: 'Mycelial Remediation', cost: 28, req: ['base'], unlocks: ['scrubber'], desc: 'Mycelial Scrubber: breaks down toxins within 2 tiles.' },
  { id: 'nomadsci', tier: 1, branch: 2, name: 'Follow the Material', cost: 30, src: 'Deleuze & Guattari · nomad science', req: ['base'], desc: 'Beacons are taken over 50% faster, and plants open up gridded ground twice as fast. Work with what the ground is doing instead of imposing a plan on it.' },

  { id: 'gutter', tier: 2, branch: 0, name: 'Channel Protocol', cost: 50, req: ['shell'], unlocks: ['gutter'], desc: 'Gutter secretion: moves water quickly between connected gutters and ponds.' },
  { id: 'spire', tier: 2, branch: 0, name: 'Wind Harvest', cost: 62, req: ['battery'], unlocks: ['spire'], desc: 'Wind Spire: energy day and night from wind.' },
  { id: 'tower', tier: 2, branch: 0, name: 'Hair Tower', cost: 85, req: ['shell'], unlocks: ['tower'], desc: 'Hair Tower: passive fog collection, bird perches, lightning protection.' },
  { id: 'lichen', tier: 2, branch: 1, name: 'Symbiont Crust', cost: 50, req: ['fern'], unlocks: ['lichen'], desc: 'Lichen: grows on resin and rock and produces Signal on its own.' },
  { id: 'hive', tier: 2, branch: 1, name: 'Apiary', cost: 60, req: ['flower'], unlocks: ['hive'], desc: 'Hive: bees settle sooner and in greater numbers.' },
  { id: 'seeder', tier: 2, branch: 1, name: 'Seed Printing', cost: 72, req: ['flower'], unlocks: ['seeder'], desc: 'Seeder: plants the best-fitting species into empty tiles automatically.' },
  { id: 'reflex1', tier: 2, branch: 2, name: 'Self-adjusting Machines I', cost: 64, src: 'Ashby · ultrastability', req: ['scrubber'], desc: 'Machines adjust themselves: condensers stop when their tiles are already wet, digesters only burn when stored energy is under half.' },
  { id: 'attune2', tier: 2, branch: 2, name: 'Learning to Learn', cost: 76, src: 'Bateson · Learning II', req: ['nomadsci'], desc: 'All machines learn 50% faster.' },
  { id: 'concrete', tier: 2, branch: 0, name: 'Machines Fit Their Place', cost: 70, src: 'Simondon · concretization', req: ['digester'], desc: 'Machines at Adapting or Nomadic use 40% less energy: they draw on the ground and air around them.' },
  { id: 'daisyworld', tier: 2, branch: 1, name: 'Living Climate', cost: 58, src: 'Watson & Lovelock · Daisyworld', req: ['flower'], desc: 'Living cover softens heatwaves and frost and recycles rain twice as strongly.' },
  { id: 'variety', tier: 2, branch: 1, name: 'Variety Defends', cost: 66, src: 'Ashby · requisite variety', req: ['nomadsci'], desc: 'Each species counts double when your meadow’s variety is weighed against the Survey’s.' },

  { id: 'humours', tier: 3, branch: 0, name: 'Secreted Architecture', cost: 110, src: 'R&Sie(n) · Une architecture des humeurs', req: ['tower'], unlocks: ['pavilion', 'greenhouse', 'reading'], desc: 'Unlocks the Architecture tab: the Hairy Pavilion, Humid Greenhouse and Reading Room. Buildings secreted around the people and ground they serve.' },
  { id: 'shroud', tier: 3, branch: 0, name: 'Warm Mist', cost: 130, req: ['spire'], unlocks: ['shroud'], desc: 'Warm Mist Shroud: frost protection within 2 tiles.' },
  { id: 'birch', tier: 3, branch: 1, name: 'Canopy', cost: 135, req: ['lichen'], unlocks: ['birch'], desc: 'Birch: the first tree. Deer need two.' },
  { id: 'chorus', tier: 3, branch: 1, name: 'Habitat Chorus', cost: 150, req: ['hive'], desc: 'Every animal population cap +50%. Machine noise −20%.' },
  { id: 'reflex2', tier: 3, branch: 2, name: 'Self-adjusting Machines II', cost: 150, src: 'Ashby · ultrastability', req: ['reflex1'], desc: 'Grazers spare weak plants and the last flowers. Secretors keep a biomass reserve. Scrubbers idle on clean ground. Shrouds run only in the cold. Tended plants take half frost damage.' },
  { id: 'open', tier: 3, branch: 0, name: 'Open Machines', cost: 140, src: 'Simondon · the open machine', req: ['concrete'], desc: 'Adapting and Nomadic machines are 60% harder for gridded ground and beacons to turn back to Royal.' },
  { id: 'dialogic', tier: 3, branch: 1, name: 'Both Logics', cost: 120, src: 'Morin · the dialogic', req: ['variety'], desc: 'A Royal machine next to an Adapting or Nomadic one stops gridding the ground, and each such pair produces Signal.' },

  { id: 'hall', tier: 4, branch: 0, name: 'Fog Hall', cost: 170, req: ['humours'], unlocks: ['hall'], desc: 'Three Hair Towers grown into a single vault that waters and smooths the ground around it.' },
  { id: 'commons', tier: 4, branch: 1, name: 'The Commons', cost: 150, src: 'John Clare · enclosure', req: ['dialogic'], unlocks: ['commons'], desc: 'Ground held in common cannot be gridded, and no beacon can land within 2 of a Commons.' },
  { id: 'autonomy', tier: 4, branch: 2, name: 'The Self-running Meadow', cost: 450, src: 'Morin · self-eco-organisation', req: ['reflex2', 'chorus', 'open'],
    desc: 'Finish the game: at complexity 7 or higher, hold Mutuality at 80 or more, with no Survey beacon standing, for one full day.' },
];
export const RESEARCH_BY_ID = Object.fromEntries(RESEARCH.map((r) => [r.id, r]));

// ---------------------------------------------------------------- objectives (one set per season of year one)
// val(c, s) → number; target; end: evaluated only at season end; fail(c, s) → true when it can no longer be met.
export const SEASON_OBJECTIVES = [
  {
    title: 'Inoculation', brief: 'Start life on the quarry floor and begin reading it.',
    items: [
      { id: 'cover20', text: 'Living cover on 20 tiles', target: 20, val: (c) => c.living, reward: { resin: 25 } },
      { id: 'signal40', text: 'Produce 40 Signal', target: 40, val: (c, s) => s.stats.signalTotal, reward: { biomass: 20 } },
      { id: 'fauna1', text: 'Attract a first animal species', target: 1, val: (c) => c.faunaSpecies, reward: { signal: 15 } },
    ],
    bonus: { signal: 25 },
  },
  {
    title: 'Holding Water', brief: 'Summer heat dries the ground, and the Survey returns. Take over its beacons and keep water in the soil.',
    items: [
      { id: 'decode1', text: 'Take over a Survey beacon', target: 1, val: (c, s) => s.royal.decoded, reward: { resin: 30 } },
      { id: 'species7', text: 'Host 7 species at once', target: 7, val: (c) => c.species, reward: { signal: 30 } },
      { id: 'waterEnd', text: 'End summer with Water in band', target: 1, end: true, val: (c, s) => (s.home.inBand[0] ? 1 : 0), fmt: (v) => (v ? 'in band now' : 'out of band now'), reward: { biomass: 40 } },
    ],
    bonus: { resin: 40 },
  },
  {
    title: 'Mutual Programming', brief: 'Machines learn from the life around them. Keep sensors near your machines and plants around both.',
    items: [
      { id: 'attune3', text: 'Get 3 machines to Adapting or Nomadic', target: 3, val: (c) => c.attuned2, reward: { resin: 40 } },
      { id: 'predator', text: 'Hares and a fox present together', target: 1, val: (c) => ((c.fauna.hare || 0) > 0 && (c.fauna.fox || 0) > 0 ? 1 : 0), fmt: (v, c) => `${c.fauna.hare || 0} hares · ${c.fauna.fox || 0} fox`, reward: { signal: 40 } },
      { id: 'mut55', text: 'Reach Mutuality 55', target: 55, val: (c, s) => s.mut, reward: { biomass: 50 } },
    ],
    bonus: { signal: 50 },
  },
  {
    title: 'Ultrastability', brief: 'Frost and short days. Keep all four essential variables in band.',
    items: [
      { id: 'frost', text: 'Lose fewer than 10 plants to frost', target: 1, end: true, val: (c, s) => (s.stats.frostSeason < 10 ? 1 : 0), fail: (c, s) => s.stats.frostSeason >= 10, fmt: (v, c, s) => `${s.stats.frostSeason} lost`, reward: { signal: 40 } },
      { id: 'band4', text: 'All four essential variables in band', target: 4, val: (c, s) => s.home.inBandCount, reward: { signal: 50 } },
      { id: 'smooth', text: 'Open up half the plot: gridding under 50%', target: 1, val: (c) => (c.smoothShare >= 0.5 ? 1 : 0), fmt: (v, c) => `${Math.round(c.smoothShare * 100)}% smooth`, reward: { signal: 60 } },
    ],
    bonus: { signal: 60 },
  },
];

// ---------------------------------------------------------------- endings
export const ENDINGS = {
  autonomy: {
    title: 'Self-eco-organisation',
    text: 'Mutuality held above 80 for a full day with no Survey beacon standing. The machines are nomadic: they read the plants and animals around them and change their own settings without instruction, and the ground they stand on stays smooth. The Survey will keep coming, but the meadow now decodes what it brings. You can stay and watch, or keep building.',
  },
  captured: {
    title: 'Captured',
    text: 'The Survey striated most of the quarry. The ground is gridded, the machines run fixed programs, and whatever grows was planted in rows. Royal science holds the plot. Next time, put sensors and living tiles around beacons as soon as they land, and let your machines decode before you overcode them.',
  },
  mutual: {
    title: 'A cybernetic meadow',
    text: 'At the end of the year the quarry floor is covered, the animals have stayed, and most machines have decoded from royal to nomadic. Water, energy, soil and quiet mostly sit in band. The Survey still returns. To finish the protocol, research Self-eco-organisation and hold Mutuality at 80 with no beacon standing.',
  },
  overgrown: {
    title: 'Overgrown',
    text: 'Life took the quarry, but the machines did not learn from it. Many sit unpowered or unattuned, and the meadow is not reading itself. It will survive, but nothing in it is coupled. Keep sensors near your machines and keep them running.',
  },
  engine: {
    title: 'Royal yard',
    text: 'The machines run, but there is little for them to read, so most of them never decoded: they still run fixed programs over bare, gridded rubble. Grow cover first, then build machines among it.',
  },
  fallow: {
    title: 'Fallow',
    text: 'The year ends with the quarry mostly as it was. The ground is still dry and toxic. Start again with condensers, moss and clover, and keep the essential variables in band.',
  },
};

export const ABOUT_OLD = [
  'Cybernetic Meadow is a construction and ecology game. You place machines, plants and secreted structures on a contaminated quarry floor, and they change each other: plants train the machines near them, attuned machines tend the plants and get quieter, animals arrive when the habitat is right.',
  'It takes its premise from Richard Brautigan’s 1967 poem “All Watched Over by Machines of Loving Grace”, which imagines grassland shared by animals and computers that adjust to one another. No text from the poem is used.',
  'The secretions follow the stochastic, robot-extruded, hair-covered structures of François Roche and R&Sie(n) / New-Territories. The Homeostat and its four essential variables are after W. Ross Ashby’s homeostat (1948).',
  'Built with three.js. All sound is synthesised in the browser.',
];

export const ABOUT = [
  'Cybernetic Meadow is a construction and ecology game. You place machines, plants and secreted structures on a quarry floor that royal science has gridded and poisoned. Machines arrive royal, running fixed programs; coupled with living things they decode into nomadic machines that read and follow local conditions. The Survey keeps returning to capture them. The aim is a meadow that holds itself together against that capture.',
  'Premise: Richard Brautigan’s 1967 poem “All Watched Over by Machines of Loving Grace”, which imagines grassland shared by animals and computers that adjust to one another. No text from the poem is used.',
  'Royal and nomad science, striated and smooth space, and capture are from Deleuze and Guattari’s treatise on nomadology in A Thousand Plateaus (1980). Concretization, the associated milieu, the open machine and transduction are from Gilbert Simondon, On the Mode of Existence of Technical Objects (1958) and his work on individuation. The homeostat, essential variables, ultrastability and requisite variety are from W. Ross Ashby (Design for a Brain, 1952; An Introduction to Cybernetics, 1956). Learning levels, schismogenesis and information as a difference that makes a difference are from Gregory Bateson (Steps to an Ecology of Mind, 1972). Feedback is from Norbert Wiener (Cybernetics, 1948). The dialogic and self-eco-organisation are from Edgar Morin (La Méthode, 1977–2004).',
  'The secretions follow the stochastic, robot-extruded, hair-covered structures of François Roche and R&Sie(n) / New-Territories.',
  'Built with three.js. All sound is synthesised in the browser.',
];

export const THEORY = [
  { who: 'Deleuze & Guattari', what: 'Royal and nomadic machines', how: 'Every machine you build arrives royal: it runs a fixed program at 30% more output, is loud, and grids (striates) the ground around it. Machines among living tiles decode toward nomadic: quieter, they read local conditions, smooth the ground and tend plants. Striated ground and Survey beacons pull machines back to royal (capture). You can also overcode a machine back to royal yourself to get its output.' },
  { who: 'Deleuze & Guattari', what: 'Striated and smooth space', how: 'Each tile has a striation value. The quarry starts gridded by extraction. Striated tiles take only what is planted on them: nothing spreads into them, grass does not seed there, and shy animals avoid them. Living tiles, secretions and nomadic machines smooth ground; royal machines and beacons striate it. Felt-like secretions smooth; there is no woven template.' },
  { who: 'Simondon', what: 'Concretization and the open machine', how: 'A machine becomes concrete by integrating its associated milieu: with Concretization researched, level II and III machines use 40% less energy. With Open Machine, decoded machines keep a margin of indeterminacy and resist capture. Smoothness spreads tile to tile from smooth ground into neighbouring tiles (transduction).' },
  { who: 'Ashby', what: 'Homeostat, ultrastability, requisite variety', how: 'The four essential variables must stay in band. Ultrastability research lets machines change their own settings when a variable leaves its band. Decoding a beacon is a variety contest: the meadow’s species and decoded machine types against the Survey’s beacons and pressure. More variety decodes faster.' },
  { who: 'Bateson', what: 'Learning levels, schismogenesis, information', how: 'Decoding levels I, II and III follow Bateson’s learning levels: change of response, learning to learn, change of the whole set of alternatives. Signal is information: a sensor registers differences in living tiles. Each beacon you decode raises the Survey’s pressure (symmetrical escalation); a meadow with every variable in band and no beacons lowers it again.' },
  { who: 'Wiener', what: 'Feedback', how: 'Royal machines run open-loop: they execute their program whatever the result. Nomadic machines run on feedback from sensors and the tiles around them. The Sensor Hair is the feedback organ.' },
  { who: 'Morin', what: 'Dialogic and self-eco-organisation', how: 'The royal is never fully removed; the Dialogic research makes royal–nomadic pairs productive instead of destructive. The final protocol, Self-eco-organisation, is reached when the meadow holds Mutuality at 80 with no beacon standing for a full day: it organises itself from its own environment.' },
];

// ---------------------------------------------------------------- words for poems (dropped by the meadow as you play)
export const LEXICON = {
  moss: ['moss', 'damp', 'soft', 'hold', 'green'], clover: ['clover', 'three', 'root', 'sweet', 'knot'], grass: ['grass', 'blade', 'seed', 'sway', 'field'],
  fern: ['fern', 'frond', 'shade', 'unfurl', 'cool'], flower: ['bloom', 'pollen', 'petal', 'bright', 'honey'], reed: ['reed', 'water', 'still', 'stem', 'marsh'],
  lichen: ['lichen', 'crust', 'slow', 'stone', 'patient'], birch: ['birch', 'bark', 'leaf', 'tall', 'pale'],
  bee: ['bee', 'hum', 'gold'], moth: ['moth', 'dusk', 'lamp'], hare: ['hare', 'leap', 'burrow'], frog: ['frog', 'call', 'pond'], bird: ['wren', 'wing', 'song'], fox: ['fox', 'red', 'hunt'], deer: ['deer', 'antler', 'gentle'],
  rain: ['rain', 'fall'], fog: ['fog', 'breath', 'grey'], frost: ['frost', 'white', 'cold'], snow: ['snow', 'hush'], heat: ['heat', 'thirst'], storm: ['storm', 'thunder'], clear: ['sun', 'light'], overcast: ['cloud', 'low'],
  machine: ['machine', 'loop', 'signal', 'circuit', 'care', 'learn', 'read', 'hand'],
  royal: ['grid', 'law', 'line', 'rule', 'order'], nomad: ['open', 'drift', 'follow', 'felt', 'flow', 'wander'],
  secretion: ['hair', 'resin', 'secrete', 'thread', 'grow'],
};
export const WORD_SRC = {};
for (const [k, ws] of Object.entries(LEXICON)) for (const w of ws) WORD_SRC[w] = k;
export const FUNCTION_WORDS = ['the', 'a', 'and', 'of', 'in', 'with', 'where', 'is', 'are', 'we', 'all', 'by', 'over', 'under', 'to', 'its', 'as', 'through', 'each', 'other', 'be', 'not', 'what', 'here', 'now', 'until', 'like', 'into', 'from', 'our', 'no', 'one', 'still'];

// ---------------------------------------------------------------- field notes (optional lessons; each unlocks when its mechanic first happens)
// disc: garden · biology · heat (thermodynamics) · build (architecture) · loops (cybernetics) · poetry
export const DISCIPLINES = { garden: 'Gardening', biology: 'Biology', heat: 'Energy & heat', build: 'Architecture', loops: 'Systems & feedback', poetry: 'Poetry' };
export const NOTES = [
  { id: 'quarry', disc: 'build', on: 'start', title: 'The quarry', body: 'Quarries cut rock in benches: flat steps laid out on a fixed plan. Left alone, many old quarries are colonised by mosses, grasses and then trees, and some become rich habitats.', game: 'The raised rings are old benches. Each new rung of the complexity scale reclaims one.' },
  { id: 'poem', disc: 'poetry', on: 'start', title: 'The poem behind the game', body: 'In 1967 Richard Brautigan handed out a short poem for free in San Francisco. It imagines a meadow where animals and computers look after each other, and people are freed from work. Readers still argue whether it is hopeful or ironic.', game: 'The game asks the poem’s open question: who is the care for, and who is in control?' },
  { id: 'pioneer', disc: 'garden', on: 'placed:moss', title: 'Pioneer plants', body: 'Mosses are often the first plants on bare ground. They have no roots, only fine threads called rhizoids that grip the surface. They soak up water over their whole body, can dry out and revive, and trap dust that slowly becomes soil.', game: 'Moss grows on rubble and rock, keeps water in the ground and draws out toxins.', q: { ask: 'What holds a moss to the ground?', opts: ['Roots', 'Rhizoids', 'Tubers'], a: 1 } },
  { id: 'nitrogen', disc: 'biology', on: 'placed:clover', title: 'Clover feeds the soil', body: 'Clover is a legume. Bumps on its roots (nodules) house bacteria that take nitrogen from the air and turn it into a form plants can use. Gardeners sow clover as “green manure” to enrich tired soil.', game: 'Clover raises fertility faster than any other plant.', q: { ask: 'Who actually captures the nitrogen?', opts: ['The clover leaves', 'Bacteria in the root nodules', 'Earthworms'], a: 1 } },
  { id: 'energy', disc: 'heat', on: 'placed:membrane', title: 'Energy is never made, only converted', body: 'The first law of thermodynamics: energy is not created or destroyed. A solar panel turns about a fifth of the sunlight that hits it into electricity; the rest becomes heat.', game: 'Membranes make energy only in daylight, less under cloud, none at night.', q: { ask: 'What happens to the sunlight a panel does not turn into electricity?', opts: ['It disappears', 'Mostly it becomes heat', 'It is stored in the panel'], a: 1 } },
  { id: 'fogcatch', disc: 'heat', on: 'placed:condenser', title: 'Catching fog', body: 'When moist air cools to its dew point, water vapour condenses into droplets. In Chile, Peru and Morocco, fine nets strung across hillsides catch several litres of water per square metre on foggy days.', game: 'Condensers (powered) and Hair Towers (unpowered) wet the ground around them, twice as much in fog.' },
  { id: 'feedback', disc: 'loops', on: 'placed:sensor', title: 'Feedback', body: 'A thermostat measures the room and switches the heater on or off: that is negative feedback, which keeps things steady. Positive feedback amplifies a change, like a microphone squealing next to its speaker. Norbert Wiener named the study of such loops cybernetics (1948).', game: 'Royal machines run a fixed program without checking the result. Nomadic machines read the ground around them and adjust.', q: { ask: 'A thermostat is an example of…', opts: ['Negative feedback', 'Positive feedback', 'No feedback'], a: 0 } },
  { id: 'harvest', disc: 'garden', on: 'placed:grazer', title: 'Cut and come again', body: 'Grasses and many herbs grow from near their base, so they regrow after being cut or grazed. Cutting at the right stage keeps them productive; cutting weak plants can kill them.', game: 'Grazers cut mature plants back to 42% growth. Self-adjusting Machines II makes them spare weak plants.' },
  { id: 'secretion', disc: 'build', on: 'placed:secretor', title: 'Building by secretion', body: 'The architects R&Sie(n) (François Roche) proposed buildings made by robots extruding material along partly random rules, so the building is grown by a process rather than drawn first. Their structures were often hairy, humid and strange.', game: 'Secretors extrude secretions along random curves; no two lattices are the same.' },
  { id: 'stigmergy', disc: 'build', on: 'structDone:lattice', title: 'Building without a plan', body: 'Termites build huge mounds with no blueprint. Each lump of mud changes the spot around it and prompts the next lump. The biologist Pierre-Paul Grassé called this “stigmergy” (1959): the work itself coordinates the workers.', game: 'Your meadow works the same way: each plant, secretion and machine changes its tiles, and that decides what comes next.' },
  { id: 'royal', disc: 'loops', on: 'survey', title: 'Royal and nomadic', body: 'The philosophers Deleuze and Guattari contrasted two kinds of knowledge. “Royal” science sets fixed laws and grids and applies them from above. “Nomad” science follows the material as it moves, like a metalworker following the grain of the ore. Royal powers keep trying to capture the nomadic; the nomadic keeps slipping away.', game: 'The Survey is royal science. Your machines start Royal and can become Nomadic.' },
  { id: 'felt', disc: 'build', on: 'gridded', title: 'Felt and weaving', body: 'Woven cloth is a grid: threads crossing at right angles in a fixed order. Felt is fibres matted together with no grid, the same in every direction. Deleuze and Guattari used these as their models of gridded (“striated”) and open (“smooth”) space.', game: 'Beacons and Royal machines grid the ground. Plants, felt-like secretions and Nomadic machines open it.' },
  { id: 'clare', disc: 'poetry', on: 'captured', title: 'John Clare and the fences', body: 'John Clare (1793–1864) was a farm labourer and poet. In his lifetime his village’s open fields and common land were fenced into private rectangles by “enclosure” acts. He wrote that enclosure “came and trampled on the grave / Of labour’s rights”. It is a real history of land being gridded.', game: 'The Commons (late research) protects ground from being gridded.' },
  { id: 'learning', disc: 'loops', on: 'attune', title: 'Levels of learning', body: 'Gregory Bateson described levels of learning. Level 0: the same response every time. Level I: changing your response after mistakes. Level II: learning how to learn: changing the set of responses you choose from. Level III, rare, changes the whole way you learn.', game: 'A Royal machine is level 0. Learning, Adapting and Nomadic follow Bateson’s levels.' },
  { id: 'variety', disc: 'loops', on: 'decoded', title: 'Only variety can absorb variety', body: 'W. Ross Ashby’s law of requisite variety: to cope with many kinds of disturbance, a system needs at least as many kinds of response. A garden of one crop fails to one pest; a mixed one adapts.', game: 'Taking over a beacon is faster when your meadow’s variety (species and learning machine types) beats the Survey’s.' },
  { id: 'schismo', disc: 'loops', on: 'decoded2', title: 'Escalation', body: 'Bateson called escalating rivalry “schismogenesis”: each side answers the other with a bit more, like an arms race. It can be broken by changing the relationship instead of winning it.', game: 'Each beacon you take over raises the Survey’s pressure. A meadow with every variable in band and no beacon standing lowers it.' },
  { id: 'homeostat', disc: 'loops', on: 'homeostat', title: 'The homeostat', body: 'In 1948 W. Ross Ashby built the homeostat: four linked units, each with a needle. When a needle drifted out of its limits, a switch changed that unit’s settings at random until all four settled again. He called the variables that must stay in limits “essential variables”.', game: 'The four gauges are your essential variables: Water, Energy, Soil and Quiet.' },
  { id: 'succession', disc: 'garden', on: 'soil', title: 'Succession', body: 'Bare ground fills in stages: lichens and mosses first, then grasses and herbs, then shrubs and trees. Each stage changes the soil, water and light so the next can arrive.', game: 'Rubble turns to soil at 32% fertility and under 30% toxicity. Then grass seeds itself, and grass slowly replaces mature moss.', q: { ask: 'On bare rock, what usually arrives first?', opts: ['Trees', 'Grasses', 'Lichens and mosses'], a: 2 } },
  { id: 'evaporation', disc: 'heat', on: 'weather:heat', title: 'Evaporation cools', body: 'Turning water into vapour takes a lot of energy (about 2.4 megajoules per kilogram), which it draws from its surroundings. That is why sweat cools you. Heat, sun and wind speed it up; shade and ground cover slow it.', game: 'Heatwaves raise evaporation by 60%. Moss, ferns, secretions and shade keep water in the ground.' },
  { id: 'mulch', disc: 'garden', on: 'weather:heat2', title: 'Cover the ground', body: 'Bare soil dries and erodes. Gardeners cover it with mulch or living ground cover, which shades the surface, keeps it cooler and holds water.', game: 'Ground cover is the cheapest way to keep the Water gauge in band.' },
  { id: 'frost', disc: 'garden', on: 'weather:frost', title: 'Hardy and tender', body: 'Frost kills plant cells when ice forms inside them. Hardy plants move water out of their cells and build up sugars that work like antifreeze. Tender plants need cover: fleece, glass or a warm wall.', game: 'Clover, ferns and wildflowers are tender. The Warm Mist Shroud and Humid Greenhouse protect them.' },
  { id: 'entropy', disc: 'heat', on: 'mut25', title: 'Life and disorder', body: 'Left alone, things run down: heat spreads out, order decays. That is the second law of thermodynamics. Living things stay organised by taking in energy (sunlight, food) and giving off heat and waste. A meadow is kept alive by the sun.', game: 'Everything here runs on inflows of sun, rain and wind, and decays without them.' },
  { id: 'gaia', disc: 'biology', on: 'gaia', title: 'Gaia', body: 'James Lovelock and Lynn Margulis proposed in the 1970s that living things, together with the air, oceans and rocks, regulate conditions on Earth. Plants pump water into the air and make rain; forests cool their region. Critics said it implied planning; the Daisyworld model answered that.', game: 'The more living cover and variety you have, the more your meadow softens heat and frost and recycles rain (shown on the Homeostat).' },
  { id: 'daisyworld', disc: 'biology', on: 'research:daisyworld', title: 'Daisyworld', body: 'In 1983 Andrew Watson and James Lovelock modelled a planet with only dark and light daisies. Dark daisies absorb sunlight and warm the planet; light ones reflect it and cool it. As the sun brightens, the mix shifts and the temperature stays steady, with no daisy planning anything.', game: 'Living Climate doubles your meadow’s climate regulation.', q: { ask: 'In Daisyworld, how do light daisies affect the planet?', opts: ['They warm it', 'They cool it by reflecting sunlight', 'No effect'], a: 1 } },
  { id: 'pollination', disc: 'biology', on: 'species:bee', title: 'Pollination', body: 'Flowers offer nectar and pollen; bees carry pollen from flower to flower so seeds can form. About three-quarters of the main crop types benefit from animal pollination.', game: 'Bees and moths make wildflowers and clover grow and spread faster.' },
  { id: 'carrying', disc: 'biology', on: 'species:hare', title: 'Carrying capacity', body: 'An environment can only feed and shelter so many animals of a kind. That limit is its carrying capacity. Above it, animals starve or leave.', game: 'Each animal’s numbers follow its habitat; the Field Guide shows what each needs.' },
  { id: 'predator', disc: 'biology', on: 'species:fox', title: 'Predator and prey', body: 'More hares means more food for foxes; more foxes means fewer hares; then foxes go hungry, and the hares recover. Lotka and Volterra described these cycles mathematically in the 1920s.', game: 'Foxes need hares and keep them from stripping your cover.', q: { ask: 'If foxes vanished, what would most likely happen?', opts: ['Hares would boom and overgraze', 'Hares would decline', 'Nothing'], a: 0 } },
  { id: 'dispersal', disc: 'biology', on: 'species:bird', title: 'Seed carriers', body: 'Many plants rely on animals to move their seeds: birds eat fruit and drop seeds far away. Planting a perch is a known way to bring seed into bare ground.', game: 'Wrens carry seed up to 3 tiles. Lattices, towers and birches are their perches.' },
  { id: 'indicator', disc: 'biology', on: 'species:frog', title: 'Frogs as a test of clean water', body: 'Frogs breathe partly through their skin, so they react quickly to polluted water. Their presence is a sign the water is clean.', game: 'Frogs need a pond and reeds.' },
  { id: 'remediation', disc: 'biology', on: 'placed:reed', title: 'Plants and fungi that clean', body: 'Reed beds are used to treat wastewater: their roots host microbes that break down pollutants. Some fungi release enzymes that break down oil and pesticides. Using living things to clean ground is called bioremediation.', game: 'Reeds, moss and the Mycelial Scrubber draw toxins out of the ground.' },
  { id: 'lichen', disc: 'biology', on: 'placed:lichen', title: 'A lichen is a partnership', body: 'A lichen is not one organism: it is a fungus living with an alga or a cyanobacterium. The fungus gives shape and holds water; the partner makes food from light. Lichens grow a few millimetres a year and live on bare rock.', game: 'Lichen grows only on rock and secretions, very slowly, and produces Signal.', q: { ask: 'A lichen is…', opts: ['A kind of moss', 'A fungus partnered with an alga or bacterium', 'A young fern'], a: 1 } },
  { id: 'digestion', disc: 'heat', on: 'placed:digester', title: 'Digestion without air', body: 'Bacteria break down plant matter without oxygen and give off biogas, mostly methane. Burning the gas releases energy; what is left is a rich fertiliser.', game: 'The Digester burns biomass for energy at any hour and fertilises the tiles next to it.' },
  { id: 'storage', disc: 'heat', on: 'brownout', title: 'Storing energy', body: 'Sunlight comes by day; demand comes at all hours. Storage (batteries, water pumped uphill, heat in thick walls) moves energy from when it is made to when it is needed. Every conversion loses some as heat.', game: 'Batteries, digesters and wind spires keep machines running at night.' },
  { id: 'wind', disc: 'heat', on: 'placed:spire', title: 'Wind power', body: 'The power in wind rises with the cube of its speed: twice the wind gives eight times the power. No turbine can catch more than 59% of it (the Betz limit).', game: 'Wind Spires make far more in storms and autumn wind than on still days.' },
  { id: 'passive', disc: 'build', on: 'placed:tower', title: 'Buildings that cool themselves', body: 'Before air-conditioning, buildings used shade, thick walls and moving air. Persian wind-catchers (badgirs) pull breeze down over water to cool rooms. Fog nets and hairy surfaces gather water without power.', game: 'Hair Towers collect fog with no energy; shade from lattices and birches cuts evaporation.' },
  { id: 'greenhouse', disc: 'heat', on: 'placed:greenhouse', title: 'The greenhouse effect', body: 'Glass and clear films let sunlight in but slow the heat it turns into from getting out. Inside, it stays warmer than outside. The same physics, with gases instead of glass, warms the Earth.', game: 'The Humid Greenhouse keeps frost off the tiles around it and speeds growth.' },
  { id: 'formfinding', disc: 'build', on: 'research:humours', title: 'Letting materials find the form', body: 'Antoni Gaudí designed arches with hanging chains; the architect Frei Otto used soap films to find light roofs. Instead of drawing a shape and forcing material into it, they let the material show the shape.', game: 'Your Pavilion, Reading Room and Fog Hall are grown, not drawn.' },
  { id: 'commons', disc: 'build', on: 'research:commons', title: 'The commons', body: 'Common land was shared ground where villagers could graze animals and gather fuel under shared rules. The economist Elinor Ostrom showed in 1990 that many communities manage commons well for centuries.', game: 'The Commons stops the Survey gridding the ground around it.' },
  { id: 'concrete', disc: 'loops', on: 'research:concrete', title: 'Machines that fit their place', body: 'The philosopher Gilbert Simondon noticed that machines improve when their parts start doing several jobs at once and the machine works with its surroundings, like a river turbine cooled by the very river that drives it.', game: 'Machines Fit Their Place: learned machines draw on their surroundings and use less energy.' },
  { id: 'morin', disc: 'loops', on: 'research:dialogic', title: 'Holding two logics', body: 'The sociologist Edgar Morin argued that complex systems hold opposed logics together (order and disorder, rule and freedom) instead of one wiping out the other. Living things organise themselves by drawing on their environment.', game: 'Both Logics makes Royal and Nomadic machines work as pairs.' },
  { id: 'georgics', disc: 'poetry', on: 'season:1', title: 'A poem about farming', body: 'Virgil’s Georgics (29 BCE) is a poem in four books: crops and weather, trees and vines, animals, and bees. It teaches real technique in verse and argues that care and work make a landscape. Four books, four seasons.', game: 'Each season the meadow writes a stanza about itself (see the Notebook).' },
  { id: 'botanic', disc: 'poetry', on: 'placed:flower', title: 'Plants and machines in one poem', body: 'In 1791 Erasmus Darwin, grandfather of Charles, published The Botanic Garden, a long poem explaining how plants reproduce and describing steam engines and pumps beside them. Science and machinery were thought fit subjects for poetry.', game: 'Your meadow’s words come from plants and machines alike.' },
  { id: 'hopkins', disc: 'poetry', on: 'species7', title: 'In praise of variety', body: 'Gerard Manley Hopkins’s poem “Pied Beauty” (1877) opens “Glory be to God for dappled things” and praises everything spotted, mixed and changing. Diversity is its subject and its music.', game: 'Diversity counts most in Mutuality.' },
  { id: 'words', disc: 'poetry', on: 'word', title: 'Words from the meadow', body: 'A poem is built from parts like anything else. Some words carry content (moss, fog); small “function” words (the, of, with) join them. Poets work under constraints (number of lines, syllables, sounds) and the constraints push them to new combinations.', game: 'Harvests, animals and events drop words. Open the Notebook (N) and compose a poem from them.' },
  { id: 'jakobson', disc: 'poetry', on: 'poem', title: 'What makes language poetic', body: 'The linguist Roman Jakobson (1960) said poetry takes the choice between similar words and spreads it along the line: sounds, rhythms and grammar repeat with variation. Alliteration, rhyme and repeated line openings are all ways of making parts echo each other.', game: 'The composer names the echoes in your poem and pays Signal for each.' },
  { id: 'machinepoetry', disc: 'poetry', on: 'poem2', title: 'Machines that write', body: 'In 1952 Christopher Strachey made a Manchester computer write love letters from word lists. In 1959 Theo Lutz generated random sentences from Kafka’s vocabulary. In 1961 Raymond Queneau published ten sonnets whose lines can be swapped to make a hundred thousand billion poems.', game: 'The meadow’s own stanza each season is written by a simple machine from what lives here.' },
  { id: 'complexity', disc: 'loops', on: 'complexity:2', title: 'Complexity', body: 'In 1948 the scientist Warren Weaver separated simple problems (a few variables), disorganised complexity (millions of parts, handled by averages, like gas molecules) and organised complexity: many parts that interact in structured ways, like a living body or an ecosystem. Ecologists measure it by counting species, feeding levels and the links between them.', game: 'The complexity scale rises as the meadow gains kinds of things and links between them: soil, food webs, learning machines, predators, architecture.' },
  { id: 'trophic', disc: 'biology', on: 'complexity:4', title: 'Food webs', body: 'Energy moves through an ecosystem in feeding levels: plants capture sunlight, herbivores eat plants, predators eat herbivores, and decomposers return everything to the soil. Each step passes on only about a tenth of the energy, so there are always far fewer foxes than hares.', game: 'Rung 4 asks for a web; rung 6 for a predator keeping grazers in check.', q: { ask: 'About how much energy passes from one feeding level to the next?', opts: ['About 90%', 'About 50%', 'About 10%'], a: 2 } },
  { id: 'pastoral', disc: 'poetry', on: 'species:deer', title: 'The machine in the garden', body: 'The critic Leo Marx noticed how often American writers describe a peaceful landscape interrupted by a machine: a train whistle in the woods. Brautigan’s poem turns this round: the machine is part of the garden.', game: 'A deer among your machines is that reversal made real.' },
];

// ---------------------------------------------------------------- the complexity scale: the game's progression
// Each rung is reached by meeting all of its conditions in the environment. A new rung opens a research tier and reclaims land.
export const COMPLEXITY = [
  { lvl: 1, name: 'Bare ground', desc: 'Rubble, dust and a grid cut by extraction. Nothing here reads anything else.', radius: 4, tier: 0 },
  { lvl: 2, name: 'Pioneer crust', desc: 'First life holds water and dust in place, and a machine runs among it.', radius: 5, tier: 1,
    tasks: [{ t: '10 living tiles', v: (c) => c.living, n: 10 }, { t: 'A machine running among plants', v: (c) => (c.machinesOn > 0 && c.living > 0 ? 1 : 0), n: 1 }, { t: 'Water gauge in band', v: (c, s) => (s.home.inBand[0] ? 1 : 0), n: 1 }] },
  { lvl: 3, name: 'Rooted cover', desc: 'Soil forms, several kinds of plant share the ground, and the first animal arrives.', radius: 6, tier: 2,
    tasks: [{ t: 'Soil formed on 4 tiles', v: (c) => c.soilTiles, n: 4 }, { t: '4 kinds of plant', v: (c) => c.plantSpecies, n: 4 }, { t: 'A first animal', v: (c) => c.faunaSpecies, n: 1 }] },
  { lvl: 4, name: 'Food web', desc: 'Plants feed animals; machines start to learn from the plants.', radius: 7, tier: 2,
    tasks: [{ t: '7 species at once', v: (c) => c.species, n: 7 }, { t: 'A machine Learning or better', v: (c) => c.attuned1, n: 1 }, { t: 'A secretion finished', v: (c) => c.structsBuilt, n: 1 }] },
  { lvl: 5, name: 'Feedback meadow', desc: 'Machines and life correct each other, and the meadow holds against the Survey.', radius: 8, tier: 3,
    tasks: [{ t: '3 machines Adapting or Nomadic', v: (c) => c.attuned2, n: 3 }, { t: 'A Survey beacon taken over', v: (c, s) => s.royal.decoded, n: 1 }, { t: 'All four gauges in band', v: (c, s) => s.home.inBandCount, n: 4 }] },
  { lvl: 6, name: 'Predator and prey', desc: 'Grazers, pollinators and a predator keep each other in check on open ground.', radius: 9, tier: 4,
    tasks: [{ t: 'Hares and a fox together', v: (c) => ((c.fauna.hare || 0) > 0 && (c.fauna.fox || 0) > 0 ? 1 : 0), n: 1 }, { t: 'Bees or moths pollinating', v: (c) => ((c.fauna.bee || 0) + (c.fauna.moth || 0) > 0 ? 1 : 0), n: 1 }, { t: 'Half the plot open (not gridded)', v: (c) => (c.smoothShare >= 0.5 ? 1 : 0), n: 1 }] },
  { lvl: 7, name: 'Built ecology', desc: 'Architecture, a Nomadic machine and a meadow that softens its own climate.', radius: 10, tier: 4,
    tasks: [{ t: 'A finished architectural construction', v: (c) => c.archBuilt, n: 1 }, { t: 'A Nomadic machine', v: (c) => c.nomad3, n: 1 }, { t: 'Living climate at 40%', v: (c, s, sim) => Math.round((sim.gaia || 0) * 100), n: 40 }] },
  { lvl: 8, name: 'Self-organising', desc: 'Many species, high Mutuality, and the Survey’s beacons all taken over.', radius: 12, tier: 4,
    tasks: [{ t: '12 species at once', v: (c) => c.species, n: 12 }, { t: 'Mutuality 75', v: (c, s) => Math.floor(s.mut), n: 75 }, { t: '3 Nomad Relays and no beacon standing', v: (c) => (c.beacons === 0 ? Math.min(3, c.relays) : 0), n: 3 }] },
];
export const TIER_LEVEL = [1, 2, 3, 5, 6]; // complexity level needed for each research tier
