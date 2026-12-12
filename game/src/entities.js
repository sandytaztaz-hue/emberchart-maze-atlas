// Depth population and entity behaviour: placing keys, relics,
// braziers, traps, portals, shards and wardens on a generated maze,
// then moving wardens (patrol / chase) and resolving collisions.

import { generateMaze, deadEnds, floorTiles } from './maze.js';
import { distanceField, findPath, isFloor } from './pathfind.js';
import { Rng, depthSeed } from './rng.js';
import { relicForDepth } from './depths.js';
import { CATCH_RADIUS, WARDEN_SIGHT } from './config.js';

export function buildDepth(runSeed, depthIndex, depthDef) {
  const seed = depthSeed(runSeed, depthIndex);
  const maze = generateMaze(depthDef.cellsW, depthDef.cellsH, seed);
  const rng = new Rng(seed ^ 0x9e3779b9);
  const start = { x: 1, y: 1 };
  const fromStart = distanceField(maze, start.x, start.y);
  const distAt = (x, y) => fromStart[y * maze.w + x];

  // Dawn Gate: the farthest reachable tile from the start.
  let gate = { x: maze.w - 2, y: maze.h - 2 }, best = -1;
  for (const t of floorTiles(maze)) {
    const d = distAt(t.x, t.y);
    if (d > best) { best = d; gate = t; }
  }

  const used = new Set([start.y * maze.w + start.x, gate.y * maze.w + gate.x]);
  const claim = t => { used.add(t.y * maze.w + t.x); return t; };
  const free = t => !used.has(t.y * maze.w + t.x) && distAt(t.x, t.y) > 4;

  // Keys and relics hide in dead ends first, far from start.
  const ends = rng.shuffle(deadEnds(maze).filter(free))
    .sort((a, b) => distAt(b.x, b.y) - distAt(a.x, a.y));
  const spread = rng.shuffle(floorTiles(maze).filter(free));
  const pickFar = () => {
    while (ends.length) { const t = ends.shift(); if (free(t)) return claim(t); }
    spread.sort((a, b) => distAt(b.x, b.y) - distAt(a.x, a.y));
    while (spread.length) { const t = spread.shift(); if (free(t)) return claim(t); }
    return claim({ x: 1, y: maze.h - 2 });
  };
  const pickAny = minDist => {
    const pool = rng.shuffle(floorTiles(maze).filter(t => free(t) && distAt(t.x, t.y) >= minDist));
    return pool.length ? claim(pool[0]) : pickFar();
  };

  const keys = [];
  for (let i = 0; i < depthDef.keys; i++) { const t = pickFar(); keys.push({ x: t.x, y: t.y, taken: false, bob: rng.range(0, 6) }); }
  const relics = [];
  for (let i = 0; i < depthDef.relics; i++) {
    const t = pickFar();
    relics.push({ x: t.x, y: t.y, taken: false, relic: relicForDepth(depthIndex, i), bob: rng.range(0, 6) });
  }
  const braziers = [];
  for (let i = 0; i < depthDef.braziers; i++) { const t = pickAny(8); braziers.push({ x: t.x, y: t.y, lit: false }); }
  const traps = [];
  for (let i = 0; i < depthDef.traps; i++) { const t = pickAny(6); traps.push({ x: t.x, y: t.y, sprung: 0 }); }
  const portals = [];
  for (let i = 0; i < depthDef.portals; i++) {
    const a = pickAny(10), b = pickAny(10);
    portals.push({ x: a.x, y: a.y, pair: portals.length + 1, hue: ['#5ee0c8', '#ff8fb3'][i % 2] });
    portals.push({ x: b.x, y: b.y, pair: portals.length - 1, hue: ['#5ee0c8', '#ff8fb3'][i % 2] });
  }
  const shards = [];
  const shardPool = rng.shuffle(floorTiles(maze).filter(t => distAt(t.x, t.y) > 2));
  for (let i = 0; i < Math.min(46, shardPool.length); i++) {
    const t = shardPool[i];
    shards.push({ x: t.x + 0.5, y: t.y + 0.5, taken: false, bob: rng.range(0, 6) });
  }
  const wardens = [];
  for (let i = 0; i < depthDef.wardens; i++) {
    const t = pickAny(14);
    wardens.push({
      x: t.x + 0.5, y: t.y + 0.5, homeX: t.x + 0.5, homeY: t.y + 0.5,
      path: null, pathIdx: 0, repath: rng.range(0, 0.5), mode: 'patrol',
      wanderX: t.x, wanderY: t.y, phase: rng.range(0, 6), facing: 1, stun: 0,
    });
  }
  return { maze, seed, start, gate, keys, relics, braziers, traps, portals, shards, wardens };
}

// Circle-vs-tile collision: try x then y so the player slides along
// walls instead of sticking to corners.
export function moveWithCollision(maze, body, dx, dy, radius) {
  const r = radius || 0.3;
  const blocked = (x, y) => {
    const corners = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
    return corners.some(([cx, cy]) => !isFloor(maze, Math.floor(cx), Math.floor(cy)));
  };
  if (!blocked(body.x + dx, body.y)) body.x += dx;
  if (!blocked(body.x, body.y + dy)) body.y += dy;
}

// Wardens patrol between wander points; inside sight range (and with
// line of corridor) they chase along a fresh BFS path. Returns true
// when a warden catches the player this frame.
export function updateWardens(state, dt, speedMul) {
  const { maze, player } = state;
  let caught = false;
  for (const w of state.wardens) {
    if (w.stun > 0) { w.stun -= dt; continue; }
    const dPlayer = Math.hypot(player.x - w.x, player.y - w.y);
    const sees = dPlayer < WARDEN_SIGHT && hasCorridorSight(maze, w.x, w.y, player.x, player.y);
    w.mode = sees ? 'chase' : 'patrol';
    w.repath -= dt;
    if (w.repath <= 0) {
      w.repath = sees ? 0.35 : 1.4;
      let tx, ty;
      if (sees) { tx = Math.floor(player.x); ty = Math.floor(player.y); }
      else {
        // Wander near home so patrols guard their own quarter.
        tx = Math.floor(w.homeX) + Math.round((Math.sin(state.time * 0.7 + w.phase) * 6));
        ty = Math.floor(w.homeY) + Math.round((Math.cos(state.time * 0.53 + w.phase) * 5));
        if (!isFloor(maze, tx, ty)) { tx = Math.floor(w.homeX); ty = Math.floor(w.homeY); }
      }
      w.path = findPath(maze, Math.floor(w.x), Math.floor(w.y), tx, ty);
      w.pathIdx = w.path && w.path.length > 1 ? 1 : 0;
    }
    if (w.path && w.pathIdx < w.path.length) {
      const target = w.path[w.pathIdx];
      const gx = target.x + 0.5, gy = target.y + 0.5;
      const dx = gx - w.x, dy = gy - w.y;
      const d = Math.hypot(dx, dy);
      const speed = (sees ? 3.35 : 2.55) * speedMul * (state.eventKind === 'bell' && state.eventActive ? 1.25 : 1);
      if (d < 0.08) w.pathIdx++;
      else {
        w.facing = dx < 0 ? -1 : 1;
        moveWithCollision(maze, w, (dx / d) * speed * dt, (dy / d) * speed * dt, 0.3);
      }
    }
    if (dPlayer < CATCH_RADIUS && player.invuln <= 0) caught = true;
  }
  return caught;
}

export function hasCorridorSight(maze, ax, ay, bx, by) {
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 4);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (!isFloor(maze, Math.floor(ax + (bx - ax) * t), Math.floor(ay + (by - ay) * t))) return false;
  }
  return true;
}
