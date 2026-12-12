// The eight named depths of the descent, each with its own palette,
// decor family, guardian count, bell time and shifting event.
// Bright, readable palettes: the exit must stay findable in every depth.

export const DEPTHS = [
  {
    name: 'Mossgate Crypt', short: 'Mossgate', cellsW: 13, cellsH: 10,
    keys: 2, wardens: 1, relics: 1, braziers: 2, traps: 3, portals: 0,
    bell: 150, event: 'fog', eventAt: 55, decor: 'moss',
    palette: { floorA: '#2c5240', floorB: '#254636', wall: '#8fc49b', wallTop: '#a8cfae', wallSide: '#55795f', accent: '#b8e986', glow: '#d8ffb0', ink: '#274435' },
    blurb: 'Roots stitch the old stones. Your lantern wakes the moss.',
  },
  {
    name: 'Flooded Archive', short: 'Archive', cellsW: 15, cellsH: 11,
    keys: 2, wardens: 2, relics: 1, braziers: 2, traps: 4, portals: 1,
    bell: 165, event: 'flood', eventAt: 50, decor: 'books',
    palette: { floorA: '#1f4a63', floorB: '#1a3f55', wall: '#82bcd9', wallTop: '#a5d2e8', wallSide: '#4a7d99', accent: '#ffd166', glow: '#bfe9ff', ink: '#1d4257' },
    blurb: 'Drowned ledgers drift past. The water remembers every route.',
  },
  {
    name: 'Ember Foundry', short: 'Foundry', cellsW: 17, cellsH: 12,
    keys: 3, wardens: 2, relics: 2, braziers: 2, traps: 6, portals: 1,
    bell: 180, event: 'emberrain', eventAt: 60, decor: 'forge',
    palette: { floorA: '#54291b', floorB: '#472216', wall: '#d98d54', wallTop: '#eda96e', wallSide: '#8f5636', accent: '#ffd94d', glow: '#ffb347', ink: '#4a2617' },
    blurb: 'The forges never cooled. Sparks chart their own brief maps.',
  },
  {
    name: 'Frostbound Vault', short: 'Frostvault', cellsW: 19, cellsH: 13,
    keys: 3, wardens: 3, relics: 2, braziers: 3, traps: 6, portals: 1,
    bell: 195, event: 'quake', eventAt: 70, decor: 'frost',
    palette: { floorA: '#33567d', floorB: '#2b4a6b', wall: '#b3d7f2', wallTop: '#d9efff', wallSide: '#6d94b8', accent: '#8ef2ff', glow: '#e3f7ff', ink: '#2c4a66' },
    blurb: 'Ice seals the strongrooms. Something shifts far below.',
  },
  {
    name: 'Thorn Conservatory', short: 'Conservatory', cellsW: 21, cellsH: 14,
    keys: 3, wardens: 3, relics: 2, braziers: 3, traps: 8, portals: 2,
    bell: 210, event: 'fog', eventAt: 65, decor: 'thorn',
    palette: { floorA: '#38512a', floorB: '#2f4423', wall: '#9cc97c', wallTop: '#c0e39a', wallSide: '#61854a', accent: '#ff8fb3', glow: '#eaffb0', ink: '#33491f' },
    blurb: 'Glasshouse thorns lean toward lantern light, hungry.',
  },
  {
    name: 'Sandglass Observatory', short: 'Observatory', cellsW: 23, cellsH: 15,
    keys: 4, wardens: 4, relics: 2, braziers: 3, traps: 8, portals: 2,
    bell: 225, event: 'bell', eventAt: 75, decor: 'sand',
    palette: { floorA: '#6e562f', floorB: '#5f4a28', wall: '#e6c98a', wallTop: '#f2dda6', wallSide: '#a98a52', accent: '#5ec8d8', glow: '#ffe9b0', ink: '#5c4726' },
    blurb: 'Brass orreries tick in the sand. The bell keeps their time.',
  },
  {
    name: 'Crystal Hollow', short: 'Hollow', cellsW: 25, cellsH: 16,
    keys: 4, wardens: 4, relics: 1, braziers: 4, traps: 10, portals: 2,
    bell: 240, event: 'emberrain', eventAt: 80, decor: 'crystal',
    palette: { floorA: '#403463', floorB: '#362b54', wall: '#ac97e6', wallTop: '#c9b8ff', wallSide: '#7160a8', accent: '#7df2e0', glow: '#e2d4ff', ink: '#382c57' },
    blurb: 'Every crystal hums a different note of the deep song.',
  },
  {
    name: 'Dawnspire Crown', short: 'Dawnspire', cellsW: 27, cellsH: 17,
    keys: 5, wardens: 5, relics: 1, braziers: 4, traps: 12, portals: 2,
    bell: 270, event: 'bell', eventAt: 90, decor: 'dawn',
    palette: { floorA: '#5f4358', floorB: '#513a4b', wall: '#e8b3c9', wallTop: '#ffd3e0', wallSide: '#a8748f', accent: '#ffd94d', glow: '#fff0c0', ink: '#523c4b' },
    blurb: 'Above the last gate, the real dawn is waiting to be charted.',
  },
];

export const EVENTS = {
  flood: { name: 'Flood Rising', desc: 'Water floods the low corridors: wading slows you, charting still works.' },
  emberrain: { name: 'Ember Rain', desc: 'Embers fall on marked tiles. Keep moving or take a burn.' },
  bell: { name: 'Bell Toll', desc: 'The great bell tolls: wardens quicken, but the bell grants +20s.' },
  fog: { name: 'Fog Bank', desc: 'Fog swallows the light. Your atlas keeps charting what you touch.' },
  quake: { name: 'Deep Quake', desc: 'The vault shudders: some walls crack open into shortcuts.' },
};

// The twelve named relics, two hidden in most depths. Each is worth
// score, a feat tick and a line in the atlas margin when found.
export const RELICS = [
  { name: 'Brass Astrolabe', hue: '#e8b84b', shape: 'ring' },
  { name: 'Mothwing Compass', hue: '#8ef2ff', shape: 'diamond' },
  { name: 'First Cartographer\u2019s Quill', hue: '#fff4dd', shape: 'quill' },
  { name: 'Sunken Ledger Seal', hue: '#5ec8d8', shape: 'seal' },
  { name: 'Emberheart Locket', hue: '#ff7a4d', shape: 'heart' },
  { name: 'Frostglass Hourglass', hue: '#bfe9ff', shape: 'hourglass' },
  { name: 'Thornqueen\u2019s Brooch', hue: '#ff8fb3', shape: 'flower' },
  { name: 'Sandglass Lens', hue: '#ffd166', shape: 'lens' },
  { name: 'Crystal Tuning Fork', hue: '#c9b8ff', shape: 'fork' },
  { name: 'Warden\u2019s Broken Mask', hue: '#d9d9e8', shape: 'mask' },
  { name: 'Dawn Moth in Amber', hue: '#ffb347', shape: 'moth' },
  { name: 'The Unfinished Atlas', hue: '#7fe08a', shape: 'book' },
];

export function relicForDepth(depthIndex, slot) {
  // Spread the twelve relics across the journey in a fixed order.
  const order = [0, 3, 1, 4, 2, 5, 6, 7, 8, 9, 10, 11];
  let seen = 0;
  for (let d = 0; d < DEPTHS.length; d++) {
    for (let s = 0; s < DEPTHS[d].relics; s++) {
      if (d === depthIndex && s === slot) return RELICS[order[seen % order.length]];
      seen++;
    }
  }
  return RELICS[0];
}

export const TOTAL_KEYS = DEPTHS.reduce((a, d) => a + d.keys, 0);
export const TOTAL_RELICS = RELICS.length;
