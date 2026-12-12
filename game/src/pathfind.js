// Breadth-first search over the tile grid: route drawing for mouse
// clicks, warden chasing, placement distances and solvability checks.

export function tileIndex(maze, x, y) { return y * maze.w + x; }
export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.w && y < maze.h && maze.tiles[y * maze.w + x] === 0;
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function distanceField(maze, sx, sy) {
  const dist = new Int32Array(maze.w * maze.h).fill(-1);
  if (!isFloor(maze, sx, sy)) return dist;
  const queue = [sx, sy];
  dist[sy * maze.w + sx] = 0;
  let head = 0;
  while (head < queue.length) {
    const x = queue[head++], y = queue[head++];
    const d = dist[y * maze.w + x];
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy;
      if (isFloor(maze, nx, ny) && dist[ny * maze.w + nx] < 0) {
        dist[ny * maze.w + nx] = d + 1;
        queue.push(nx, ny);
      }
    }
  }
  return dist;
}

export function findPath(maze, sx, sy, tx, ty) {
  if (!isFloor(maze, sx, sy) || !isFloor(maze, tx, ty)) return null;
  const prev = new Int32Array(maze.w * maze.h).fill(-2);
  const queue = [sx, sy];
  prev[sy * maze.w + sx] = -1;
  let head = 0;
  while (head < queue.length) {
    const x = queue[head++], y = queue[head++];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy;
      if (isFloor(maze, nx, ny) && prev[ny * maze.w + nx] === -2) {
        prev[ny * maze.w + nx] = y * maze.w + x;
        queue.push(nx, ny);
      }
    }
  }
  if (prev[ty * maze.w + tx] === -2) return null;
  const path = [];
  let cur = ty * maze.w + tx;
  while (cur !== -1) {
    path.push({ x: cur % maze.w, y: Math.floor(cur / maze.w) });
    cur = prev[cur];
  }
  path.reverse();
  return path;
}

// Smooth a tile path into waypoints, dropping collinear middles so
// click-to-walk movement glides instead of stair-stepping.
export function smoothPath(path) {
  if (!path || path.length < 3) return path || [];
  const out = [path[0]];
  for (let i = 1; i < path.length - 1; i++) {
    const a = out[out.length - 1], b = path[i], c = path[i + 1];
    const collinear = (b.x - a.x) * (c.y - b.y) === (b.y - a.y) * (c.x - b.x);
    if (!collinear) out.push(b);
  }
  out.push(path[path.length - 1]);
  return out;
}

// Nearest floor tile to a (possibly wall) target, searching outward.
export function nearestFloor(maze, tx, ty, maxRadius) {
  const limit = maxRadius || 6;
  for (let r = 0; r <= limit; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (isFloor(maze, tx + dx, ty + dy)) return { x: tx + dx, y: ty + dy };
      }
    }
  }
  return null;
}

export function pathLength(path) { return path ? Math.max(0, path.length - 1) : Infinity; }
