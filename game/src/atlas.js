// The parchment atlas: the signature system. Lantern light inks the
// corridors it touches onto the map panel, permanently, so the map
// visibly fills as the cartographer explores. Light spreads through
// open corridors (flood fill), never through walls.

export class Atlas {
  constructor(maze) {
    this.maze = maze;
    this.charted = new Uint8Array(maze.w * maze.h);
    this.chartedCount = 0;
    this.floorTotal = 0;
    for (let i = 0; i < maze.tiles.length; i++) if (maze.tiles[i] === 0) this.floorTotal++;
    this.route = [];       // breadcrumb of visited tiles, drawn as ink line
    this.lastRouteTile = -1;
  }

  chartAt(cx, cy, radius) {
    // Flood outward from the light source through floor tiles,
    // spending one step of radius per tile.
    const { maze } = this;
    const startX = Math.floor(cx), startY = Math.floor(cy);
    if (startX < 0 || startY < 0 || startX >= maze.w || startY >= maze.h) return 0;
    let newly = 0;
    const seen = new Map();
    const queue = [[startX, startY, 0]];
    seen.set(startY * maze.w + startX, 0);
    let head = 0;
    while (head < queue.length) {
      const [x, y, d] = queue[head++];
      const idx = y * maze.w + x;
      if (maze.tiles[idx] === 0 && !this.charted[idx]) {
        this.charted[idx] = 1;
        this.chartedCount++;
        newly++;
      }
      // Walls adjacent to lit floor get inked too, as map outlines.
      if (maze.tiles[idx] === 1 && !this.charted[idx]) {
        this.charted[idx] = 2;
      }
      if (d >= radius) continue;
      const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of steps) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= maze.w || ny >= maze.h) continue;
        const nIdx = ny * maze.w + nx;
        if (seen.has(nIdx)) continue;
        // Light bends around one corner of wall but no further.
        const cost = maze.tiles[nIdx] === 1 ? 2.2 : 1;
        if (d + cost > radius + 0.6) continue;
        seen.set(nIdx, d + cost);
        queue.push([nx, ny, d + cost]);
      }
    }
    return newly;
  }

  noteRoute(px, py) {
    const idx = Math.floor(py) * this.maze.w + Math.floor(px);
    if (idx !== this.lastRouteTile) {
      this.lastRouteTile = idx;
      this.route.push({ x: Math.floor(px), y: Math.floor(py) });
      if (this.route.length > 900) this.route.splice(0, 200);
    }
  }

  percent() {
    return this.floorTotal ? Math.round((this.chartedCount / this.floorTotal) * 100) : 0;
  }

  isCharted(x, y) {
    if (x < 0 || y < 0 || x >= this.maze.w || y >= this.maze.h) return false;
    return this.charted[y * this.maze.w + x] > 0;
  }
}

// Fit the whole maze into a panel rectangle, preserving aspect.
export function atlasLayout(maze, x, y, w, h) {
  const cell = Math.min(w / maze.w, h / maze.h);
  const ox = x + (w - cell * maze.w) / 2;
  const oy = y + (h - cell * maze.h) / 2;
  return { ox, oy, cell, w: cell * maze.w, h: cell * maze.h };
}

// Pins worth inking once their tile is charted: keys, relics, braziers,
// portals and (always, as a beacon) the Dawn Gate.
export function atlasPins(state) {
  const pins = [];
  for (const k of state.keys) if (!k.taken && state.atlas.isCharted(k.x, k.y)) pins.push({ x: k.x, y: k.y, kind: 'key' });
  for (const r of state.relics) if (!r.taken && state.atlas.isCharted(r.x, r.y)) pins.push({ x: r.x, y: r.y, kind: 'relic' });
  for (const b of state.braziers) if (state.atlas.isCharted(b.x, b.y)) pins.push({ x: b.x, y: b.y, kind: 'brazier' });
  for (const p of state.portals) if (state.atlas.isCharted(p.x, p.y)) pins.push({ x: p.x, y: p.y, kind: 'portal' });
  pins.push({ x: state.gate.x, y: state.gate.y, kind: 'gate' });
  return pins;
}

// Compass bearing from player to gate, for the beacon arrow.
export function gateBearing(state) {
  const dx = state.gate.x + 0.5 - state.player.x;
  const dy = state.gate.y + 0.5 - state.player.y;
  return { angle: Math.atan2(dy, dx), tiles: Math.hypot(dx, dy) };
}
