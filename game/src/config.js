// EMBERCHART global tuning: canvas geometry, palette helpers, timing.
// Every module reads these constants so the HUD, world and atlas agree.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOP_BAR = 58;
export const BOTTOM_BAR = 48;
export const ATLAS_W = 304;
export const WORLD_W = VIEW_W - ATLAS_W;
export const WORLD_H = VIEW_H - TOP_BAR - BOTTOM_BAR;
export const TILE = 34;

export const PLAYER_SPEED = 4.6;        // tiles per second
export const DASH_SPEED = 9.5;
export const DASH_TIME = 0.22;
export const DASH_COOLDOWN = 1.1;
export const WARDEN_SPEED = 2.55;
export const WARDEN_CHASE_SPEED = 3.35;
export const WARDEN_SIGHT = 6.5;        // tiles
export const CATCH_RADIUS = 0.42;
export const PICKUP_RADIUS = 0.55;
export const BASE_LANTERN = 4.6;        // charting radius in tiles
export const FLARE_RADIUS = 8.5;
export const FLARE_TIME = 1.6;
export const BRAZIER_RADIUS = 5.5;
export const INVULN_TIME = 2.2;
export const CATCH_TIME_PENALTY = 12;   // seconds off the bell
export const TRAP_TIME_PENALTY = 6;

export const SCORE = {
  key: 250,
  relic: 400,
  shard: 15,
  brazier: 60,
  chartTile: 2,
  secondLeft: 12,
  gateBase: 1000,
  depthBonus: 350,
  feat: 300,
  stepPenalty: 1,
};

export const GRADE_CUTS = [
  { grade: 'S', min: 5200, color: '#ffd94d' },
  { grade: 'A', min: 3900, color: '#7fe08a' },
  { grade: 'B', min: 2600, color: '#6fc3ff' },
  { grade: 'C', min: 0, color: '#ffb27a' },
];

export function gradeFor(score) {
  for (const cut of GRADE_CUTS) if (score >= cut.min) return cut;
  return GRADE_CUTS[GRADE_CUTS.length - 1];
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
export function fmtScore(n) { return Math.round(n).toLocaleString('en-US'); }

// Blend two hex colours; t=0 gives a, t=1 gives b.
export function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, t));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bl = Math.round(lerp(pa & 255, pb & 255, t));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

export function hexAlpha(hex, alpha) {
  const p = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((p >> 16) & 255) + ',' + ((p >> 8) & 255) + ',' + (p & 255) + ',' + alpha + ')';
}

// Deterministic 2D hash for decor placement (stable per tile + seed).
export function tileHash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

// Shared ink-and-parchment UI colours for panels, atlas and screens.
export const UI = {
  parchment: '#f3e2b8',
  parchmentDark: '#e2c892',
  ink: '#3a2a18',
  inkSoft: '#6b5233',
  panel: '#241a30',
  panelEdge: '#8a6d3f',
  gold: '#ffd94d',
  ember: '#ff9a3d',
  teal: '#5ee0c8',
  rose: '#ff8fb3',
  sky: '#8ecfff',
  good: '#7fe08a',
  bad: '#ff7a6b',
  text: '#fff4dd',
  dim: '#cbb98f',
};

export const CONTROLS_LEGEND = [
  ['WASD / Arrows', 'Move'],
  ['Shift', 'Dash'],
  ['Space', 'Lantern flare'],
  ['E', 'Interact / gate'],
  ['Click floor', 'Chart a route'],
  ['Mouse', 'Aim lantern'],
  ['M', 'Atlas'],
  ['P', 'Pause'],
  ['R', 'Restart depth'],
];
