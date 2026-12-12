// Seeded maze generation. A depth is carved cell by cell with a
// randomised depth-first walk, then braided (some dead ends opened
// into loops) so wardens and the player both have route choices.
// The result expands to a tile grid: 1 = wall, 0 = floor.

import { Rng } from './rng.js';

export function generateMaze(cellsW, cellsH, seed, braidChance) {
  const rng = new Rng(seed);
  const cells = [];
  for (let y = 0; y < cellsH; y++) {
    const row = [];
    for (let x = 0; x < cellsW; x++) {
      row.push({ x, y, visited: false, walls: { n: true, e: true, s: true, w: true } });
    }
    cells.push(row);
  }
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  const dirs = [
    { dx: 0, dy: -1, wall: 'n', opp: 's' },
    { dx: 1, dy: 0, wall: 'e', opp: 'w' },
    { dx: 0, dy: 1, wall: 's', opp: 'n' },
    { dx: -1, dy: 0, wall: 'w', opp: 'e' },
  ];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = dirs.filter(d => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cellsW && ny < cellsH && !cells[ny][nx].visited;
    });
    if (!options.length) { stack.pop(); continue; }
    const d = rng.pick(options);
    const nxt = cells[cur.y + d.dy][cur.x + d.dx];
    cur.walls[d.wall] = false;
    nxt.walls[d.opp] = false;
    nxt.visited = true;
    stack.push(nxt);
  }
  // Braid: knock through some remaining walls to create loops.
  const braid = braidChance === undefined ? 0.16 : braidChance;
  for (let y = 0; y < cellsH; y++) {
    for (let x = 0; x < cellsW; x++) {
      const c = cells[y][x];
      if (x + 1 < cellsW && c.walls.e && rng.chance(braid)) {
        c.walls.e = false; cells[y][x + 1].walls.w = false;
      }
      if (y + 1 < cellsH && c.walls.s && rng.chance(braid)) {
        c.walls.s = false; cells[y + 1][x].walls.n = false;
      }
    }
  }
  return cellsToTiles(cells, cellsW, cellsH);
}

export function cellsToTiles(cells, cellsW, cellsH) {
  const w = cellsW * 2 + 1, h = cellsH * 2 + 1;
  const tiles = new Uint8Array(w * h).fill(1);
  for (let y = 0; y < cellsH; y++) {
    for (let x = 0; x < cellsW; x++) {
      const tx = x * 2 + 1, ty = y * 2 + 1;
      tiles[ty * w + tx] = 0;
      const c = cells[y][x];
      if (!c.walls.e) tiles[ty * w + tx + 1] = 0;
      if (!c.walls.s) tiles[(ty + 1) * w + tx] = 0;
      if (!c.walls.w) tiles[ty * w + tx - 1] = 0;
      if (!c.walls.n) tiles[(ty - 1) * w + tx] = 0;
    }
  }
  return { tiles, w, h, cellsW, cellsH };
}

// Quake event: crack a handful of interior walls open, but never the
// outer shell, and report which tiles fell so the render can dust them.
export function quakeWalls(maze, seed, count) {
  const rng = new Rng(seed);
  const fallen = [];
  let guard = 0;
  while (fallen.length < count && guard++ < 400) {
    const x = rng.int(2, maze.w - 3), y = rng.int(2, maze.h - 3);
    if (maze.tiles[y * maze.w + x] !== 1) continue;
    const horiz = maze.tiles[y * maze.w + x - 1] === 0 && maze.tiles[y * maze.w + x + 1] === 0;
    const vert = maze.tiles[(y - 1) * maze.w + x] === 0 && maze.tiles[(y + 1) * maze.w + x] === 0;
    if (!horiz && !vert) continue;
    maze.tiles[y * maze.w + x] = 0;
    fallen.push({ x, y });
  }
  return fallen;
}

export function floorTiles(maze) {
  const out = [];
  for (let y = 0; y < maze.h; y++)
    for (let x = 0; x < maze.w; x++)
      if (maze.tiles[y * maze.w + x] === 0) out.push({ x, y });
  return out;
}

export function deadEnds(maze) {
  // Floor tiles with a single floor neighbour: natural hiding spots
  // for keys and relics, so detours are rewarded.
  const out = [];
  for (let y = 1; y < maze.h - 1; y++) {
    for (let x = 1; x < maze.w - 1; x++) {
      if (maze.tiles[y * maze.w + x] !== 0) continue;
      let n = 0;
      if (maze.tiles[y * maze.w + x + 1] === 0) n++;
      if (maze.tiles[y * maze.w + x - 1] === 0) n++;
      if (maze.tiles[(y + 1) * maze.w + x] === 0) n++;
      if (maze.tiles[(y - 1) * maze.w + x] === 0) n++;
      if (n === 1) out.push({ x, y });
    }
  }
  return out;
}
