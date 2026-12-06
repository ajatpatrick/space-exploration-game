// Procedural sector generation for The Lantern Drift: a seeded star map of
// worlds worth reaching, ion storms, asteroid belts and derelict sites.

export const SECTOR = { width: 3800, height: 2600 };

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const NAME_PARTS = [
  'Vesper', 'Tallow', 'Mirren', 'Ostra', 'Kell', 'Anthe', 'Rook', 'Sable',
  'Iona', 'Perrin', 'Hallow', 'Cinder', 'Moth', 'Alder', 'Quill', 'Bracken',
  'Sorin', 'Thistle', 'Umbra', 'Wren', 'Yarrow', 'Zephyr', 'Lumen', 'Ostia',
];
const NAME_SUFFIX = ['Prime', 'Minor', 'Reach', 'Fall', 'Haven', 'Deep', 'Verge', 'Rest'];

export const WORLD_TYPES = [
  { kind: 'ocean', label: 'Ocean world', hue: 205, sat: 78, light: 52, reward: 'fuel' },
  { kind: 'desert', label: 'Desert world', hue: 32, sat: 72, light: 55, reward: 'ore' },
  { kind: 'frozen', label: 'Frozen world', hue: 190, sat: 55, light: 76, reward: 'fuel' },
  { kind: 'jungle', label: 'Jungle world', hue: 138, sat: 55, light: 42, reward: 'data' },
  { kind: 'volcanic', label: 'Volcanic world', hue: 12, sat: 82, light: 48, reward: 'ore' },
  { kind: 'crystal', label: 'Crystal world', hue: 272, sat: 62, light: 64, reward: 'data' },
  { kind: 'gas', label: 'Gas giant', hue: 42, sat: 66, light: 60, reward: 'fuel' },
  { kind: 'ruin', label: 'Ruined world', hue: 96, sat: 28, light: 46, reward: 'data' },
];

const TRAITS = {
  ocean: ['Glass-flat seas under a violet sky', 'Tides that sing against basalt shores', 'A single continent of white sand'],
  desert: ['Dunes taller than cathedrals', 'Salt pans glittering to the horizon', 'Ruined aqueducts crossing dry riverbeds'],
  frozen: ['Auroras frozen into the ice itself', 'Blue crevasses exhaling warm mist', 'Snow that falls upward in the wind'],
  jungle: ['Canopy towers above the cloud deck', 'Rivers that glow with drifting spores', 'Something large moving below the leaves'],
  volcanic: ['Rivers of slow orange glass', 'Ash plains still warm to the touch', 'Geysers of silver vapour'],
  crystal: ['Forests of chiming crystal spires', 'Caves that refract the whole sky', 'Prisms growing out of black sand'],
  gas: ['Storm bands wider than oceans', 'A ring of shepherd moons', 'Lightning that lasts for days'],
  ruin: ['Cities folded into perfect spirals', 'A lighthouse still turning, unmanned', 'Streets paved with green glass'],
};

export function createSector(seed) {
  const rng = makeRng(seed);
  const beacon = { x: 420, y: SECTOR.height / 2, name: 'Home Beacon' };
  const worlds = [];
  const usedNames = new Set();
  let guard = 0;
  while (worlds.length < 14 && guard++ < 4000) {
    const x = 500 + rng() * (SECTOR.width - 800);
    const y = 320 + rng() * (SECTOR.height - 640);
    if (Math.hypot(x - beacon.x, y - beacon.y) < 620) continue;
    if (worlds.some((w) => Math.hypot(x - w.x, y - w.y) < 430)) continue;
    let name = NAME_PARTS[Math.floor(rng() * NAME_PARTS.length)];
    if (rng() < 0.45) name += ' ' + NAME_SUFFIX[Math.floor(rng() * NAME_SUFFIX.length)];
    if (usedNames.has(name)) continue;
    usedNames.add(name);
    const type = WORLD_TYPES[Math.floor(rng() * WORLD_TYPES.length)];
    const dist = Math.hypot(x - beacon.x, y - beacon.y);
    worlds.push({
      id: worlds.length,
      name,
      x, y,
      radius: 34 + rng() * 42,
      type,
      trait: TRAITS[type.kind][Math.floor(rng() * TRAITS[type.kind].length)],
      ring: rng() < 0.3,
      moons: Math.floor(rng() * 3),
      bandSeed: rng() * 100,
      rich: dist > 2100,
      charted: false,
      scanned: 0,
    });
  }
  const storms = [];
  for (let i = 0; i < 5; i++) {
    storms.push({
      x: 800 + rng() * (SECTOR.width - 1300),
      y: 350 + rng() * (SECTOR.height - 700),
      radius: 230 + rng() * 190,
      hue: 262 + rng() * 40,
      drift: rng() * Math.PI * 2,
    });
  }
  const belts = [];
  for (let i = 0; i < 4; i++) {
    const cx = 900 + rng() * (SECTOR.width - 1600);
    const cy = 400 + rng() * (SECTOR.height - 800);
    const rocks = [];
    for (let j = 0; j < 46; j++) {
      const a = rng() * Math.PI * 2;
      const d = Math.pow(rng(), 0.6) * 300;
      rocks.push({ x: cx + Math.cos(a) * d * 1.5, y: cy + Math.sin(a) * d * 0.62, r: 4 + rng() * 13, spin: rng() * 6.28 });
    }
    belts.push({ x: cx, y: cy, rocks });
  }
  const derelicts = [];
  for (let i = 0; i < 3; i++) {
    derelicts.push({
      x: 900 + rng() * (SECTOR.width - 1500),
      y: 380 + rng() * (SECTOR.height - 760),
      name: ['Derelict hauler', 'Silent relay', 'Abandoned skiff'][i],
      looted: false,
      angle: rng() * 6.28,
    });
  }
  const stars = [];
  for (let i = 0; i < 900; i++) {
    stars.push({ x: rng() * SECTOR.width, y: rng() * SECTOR.height, r: 0.6 + rng() * 1.7, tw: rng() * 6.28, layer: 0.35 + rng() * 0.65 });
  }
  const nebulae = [];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng() * SECTOR.width, y: rng() * SECTOR.height,
      radius: 380 + rng() * 620, hue: [222, 262, 190, 318, 205][i % 5], alpha: 0.05 + rng() * 0.07,
    });
  }
  return { seed, beacon, worlds, storms, belts, derelicts, stars, nebulae };
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
