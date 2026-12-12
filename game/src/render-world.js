// World rendering: the maze itself, drawn as rich vector art.
// Floors carry per-depth decor, walls get a lit top face and shaded
// side, and every actor (hooded cartographer, robed wardens, braziers,
// gates, relics) is drawn from shapes, gradients and shadows.

import { TILE, TOP_BAR, WORLD_W, WORLD_H, tileHash, hexAlpha, clamp } from './config.js';

export function cameraFor(state) {
  const { maze, player } = state;
  const viewTilesW = WORLD_W / TILE, viewTilesH = WORLD_H / TILE;
  let camX = player.x - viewTilesW / 2;
  let camY = player.y - viewTilesH / 2;
  camX = clamp(camX, 0, Math.max(0, maze.w - viewTilesW));
  camY = clamp(camY, 0, Math.max(0, maze.h - viewTilesH));
  if (maze.w < viewTilesW) camX = (maze.w - viewTilesW) / 2;
  if (maze.h < viewTilesH) camY = (maze.h - viewTilesH) / 2;
  return { x: camX, y: camY };
}

export function worldToScreen(cam, wx, wy) {
  return { x: (wx - cam.x) * TILE, y: TOP_BAR + (wy - cam.y) * TILE };
}
export function screenToWorld(cam, sx, sy) {
  return { x: sx / TILE + cam.x, y: (sy - TOP_BAR) / TILE + cam.y };
}

export function drawWorld(ctx, state, cam) {
  const { maze, depth } = state;
  const pal = depth.palette;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, TOP_BAR, WORLD_W, WORLD_H);
  ctx.clip();
  // Backdrop beyond the maze edge: deep gradient in the depth's ink.
  const bg = ctx.createLinearGradient(0, TOP_BAR, 0, TOP_BAR + WORLD_H);
  bg.addColorStop(0, pal.ink);
  bg.addColorStop(1, '#171021');
  ctx.fillStyle = bg;
  ctx.fillRect(0, TOP_BAR, WORLD_W, WORLD_H);

  const x0 = Math.max(0, Math.floor(cam.x) - 1), x1 = Math.min(maze.w - 1, Math.ceil(cam.x + WORLD_W / TILE) + 1);
  const y0 = Math.max(0, Math.floor(cam.y) - 1), y1 = Math.min(maze.h - 1, Math.ceil(cam.y + WORLD_H / TILE) + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (maze.tiles[y * maze.w + x] === 0) drawFloorTile(ctx, state, cam, x, y);
    }
  }
  drawFloodWater(ctx, state, cam, x0, x1, y0, y1);
  for (const trap of state.traps) drawTrap(ctx, state, cam, trap);
  for (const portal of state.portals) drawPortal(ctx, state, cam, portal);
  for (const shard of state.shards) if (!shard.taken) drawShard(ctx, state, cam, shard);
  // Walls after floors so their south faces overlap the corridor.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (maze.tiles[y * maze.w + x] === 1) drawWallTile(ctx, state, cam, x, y);
    }
  }
  // Landmarks after walls so gates, keys and relics are never clipped.
  for (const b of state.braziers) drawBrazier(ctx, state, cam, b);
  drawDawnGate(ctx, state, cam);
  for (const k of state.keys) if (!k.taken) drawSunKey(ctx, state, cam, k);
  for (const r of state.relics) if (!r.taken) drawRelic(ctx, state, cam, r);
  drawRouteLine(ctx, state, cam);
  drawEmberRain(ctx, state, cam);
  const actors = state.wardens.map(w => ({ y: w.y, draw: () => drawWarden(ctx, state, cam, w) }));
  actors.push({ y: state.player.y, draw: () => drawCartographer(ctx, state, cam) });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());
  drawParticles(ctx, state, cam);
  drawLanternLight(ctx, state, cam);
  drawGateBeacon(ctx, state, cam);
  ctx.restore();
}

function drawFloorTile(ctx, state, cam, x, y) {
  const pal = state.depth.palette;
  const p = worldToScreen(cam, x, y);
  ctx.fillStyle = (x + y) % 2 === 0 ? pal.floorA : pal.floorB;
  ctx.fillRect(p.x, p.y, TILE + 1, TILE + 1);
  const h = tileHash(x, y, state.seed);
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(p.x + 0.5, p.y + 0.5, TILE - 1, TILE - 1);
  if (h < 0.09) drawFloorDecor(ctx, state, p, h);
  else if (h > 0.93) {
    ctx.fillStyle = hexAlpha(pal.accent, 0.35);
    ctx.beginPath(); ctx.arc(p.x + TILE * (0.3 + h * 0.4), p.y + TILE * 0.6, 2.2, 0, 7); ctx.fill();
  }
}

function drawFloorDecor(ctx, state, p, h) {
  const pal = state.depth.palette;
  const cx = p.x + TILE / 2, cy = p.y + TILE / 2;
  ctx.save();
  ctx.translate(cx, cy);
  const kind = state.depth.decor;
  if (kind === 'moss' || kind === 'thorn') {
    ctx.strokeStyle = hexAlpha(pal.accent, 0.55); ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * 6, 8);
      ctx.quadraticCurveTo(i * 8, 0, i * 5 + (h * 6 - 3), -8); ctx.stroke();
    }
    if (kind === 'thorn') { ctx.fillStyle = pal.accent; ctx.beginPath(); ctx.arc(7, -6, 3, 0, 7); ctx.fill(); }
  } else if (kind === 'books') {
    ctx.fillStyle = 'rgba(20,40,60,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 4, 12, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9563c'; ctx.fillRect(-8, -6, 7, 10);
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(-7, -5, 5, 8);
    ctx.fillStyle = '#3c6ec9'; ctx.fillRect(2, -4, 6, 9);
  } else if (kind === 'forge') {
    ctx.strokeStyle = 'rgba(30,14,8,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(-2, 0); ctx.lineTo(4, 5); ctx.lineTo(11, -3); ctx.stroke();
    ctx.fillStyle = hexAlpha('#ff9a3d', 0.8);
    ctx.beginPath(); ctx.arc(-2, 0, 2, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(6, 3, 1.6, 0, 7); ctx.fill();
  } else if (kind === 'frost' || kind === 'crystal') {
    ctx.strokeStyle = hexAlpha(pal.accent, 0.7); ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const a = h * 6 + i * 2.1;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.stroke();
    }
    ctx.fillStyle = hexAlpha('#ffffff', 0.85);
    ctx.beginPath(); ctx.arc(0, 0, 2, 0, 7); ctx.fill();
  } else if (kind === 'sand') {
    ctx.strokeStyle = 'rgba(92,71,38,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 9, h * 3, h * 3 + 3.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 4.5, h * 3 + 1, h * 3 + 4.6); ctx.stroke();
  } else { // dawn
    ctx.fillStyle = hexAlpha(pal.accent, 0.5);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + h;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 7, Math.sin(a) * 7, 4.5, 2, a, 0, 7);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawWallTile(ctx, state, cam, x, y) {
  const pal = state.depth.palette;
  const p = worldToScreen(cam, x, y);
  const southOpen = y + 1 < state.maze.h && state.maze.tiles[(y + 1) * state.maze.w + x] === 0;
  // Side face first (the drop toward the corridor below).
  if (southOpen) {
    ctx.fillStyle = pal.wallSide;
    ctx.fillRect(p.x, p.y + TILE - 7, TILE + 1, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(p.x, p.y + TILE + 0, TILE + 1, 2);
  }
  const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + TILE);
  grad.addColorStop(0, pal.wallTop);
  grad.addColorStop(0.55, pal.wall);
  grad.addColorStop(1, pal.wallSide);
  ctx.fillStyle = grad;
  const inset = southOpen ? 7 : 0;
  ctx.fillRect(p.x, p.y, TILE + 1, TILE + 1 - inset);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(p.x + 0.5, p.y + 0.5, TILE - 1, TILE - 1 - inset);
  const h = tileHash(x, y, state.seed ^ 77);
  if (h < 0.045) { // torch sconce on some wall faces
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(p.x + TILE / 2 - 2, p.y + TILE - 16, 4, 9);
    const flick = 0.75 + Math.sin(state.time * 9 + h * 40) * 0.25;
    const flame = ctx.createRadialGradient(p.x + TILE / 2, p.y + TILE - 19, 1, p.x + TILE / 2, p.y + TILE - 19, 12 * flick);
    flame.addColorStop(0, 'rgba(255,230,160,0.95)');
    flame.addColorStop(0.4, 'rgba(255,154,61,0.65)');
    flame.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath(); ctx.arc(p.x + TILE / 2, p.y + TILE - 19, 12 * flick, 0, 7); ctx.fill();
  } else if (h > 0.9) { // carved rune / crystal fleck
    ctx.fillStyle = hexAlpha(pal.accent, 0.75);
    ctx.save();
    ctx.translate(p.x + TILE / 2, p.y + TILE / 2 - 3);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
    ctx.restore();
  }
}

function shadowEllipse(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
}

export function drawSunKeyIcon(ctx, x, y, s, glow) {
  ctx.save();
  ctx.translate(x, y);
  if (glow) {
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, s * 2.4);
    g.addColorStop(0, 'rgba(255,217,77,0.55)');
    g.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, s * 2.4, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = s * 0.34; ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) { // sun rays around the bow
    const a = i * Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 0.95, Math.sin(a) * s * 0.95);
    ctx.lineTo(Math.cos(a) * s * 1.35, Math.sin(a) * s * 1.35);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffe98a';
  ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c9962e'; ctx.lineWidth = s * 0.22;
  ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, 7); ctx.stroke();
  ctx.fillStyle = '#8a5a14';
  ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = s * 0.4;
  ctx.beginPath(); ctx.moveTo(0, s * 0.7); ctx.lineTo(0, s * 2.1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, s * 1.55); ctx.lineTo(s * 0.75, s * 1.55); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, s * 2.1); ctx.lineTo(s * 0.6, s * 2.1); ctx.stroke();
  ctx.restore();
}

function drawSunKey(ctx, state, cam, key) {
  const p = worldToScreen(cam, key.x + 0.5, key.y + 0.5);
  const bob = Math.sin(state.time * 2.6 + key.bob) * 3;
  shadowEllipse(ctx, p.x, p.y + 13, 10, 3.5);
  drawSunKeyIcon(ctx, p.x, p.y - 6 + bob, 7, true);
}

function drawRelic(ctx, state, cam, item) {
  const p = worldToScreen(cam, item.x + 0.5, item.y + 0.5);
  const bob = Math.sin(state.time * 2.2 + item.bob) * 2.5;
  shadowEllipse(ctx, p.x, p.y + 13, 12, 4);
  // Pedestal
  ctx.fillStyle = '#4a3a5e';
  ctx.beginPath();
  ctx.moveTo(p.x - 11, p.y + 13); ctx.lineTo(p.x - 7, p.y + 2);
  ctx.lineTo(p.x + 7, p.y + 2); ctx.lineTo(p.x + 11, p.y + 13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6a5688'; ctx.fillRect(p.x - 8, p.y, 16, 4);
  const g = ctx.createRadialGradient(p.x, p.y - 10 + bob, 1, p.x, p.y - 10 + bob, 26);
  g.addColorStop(0, hexAlpha(item.relic.hue, 0.6));
  g.addColorStop(1, hexAlpha(item.relic.hue, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y - 10 + bob, 26, 0, 7); ctx.fill();
  drawRelicShape(ctx, p.x, p.y - 10 + bob, 10, item.relic);
}

export function drawRelicShape(ctx, x, y, s, relic) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = relic.hue;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.4;
  const shape = relic.shape;
  if (shape === 'ring' || shape === 'lens') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(-s * 0.25, -s * 0.25, s * 0.28, 0, 7); ctx.fill();
  } else if (shape === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.85);
    ctx.bezierCurveTo(-s * 1.25, -s * 0.1, -s * 0.55, -s * 1.05, 0, -s * 0.4);
    ctx.bezierCurveTo(s * 0.55, -s * 1.05, s * 1.25, -s * 0.1, 0, s * 0.85);
    ctx.fill(); ctx.stroke();
  } else if (shape === 'book') {
    ctx.fillRect(-s * 0.75, -s * 0.9, s * 1.5, s * 1.8); ctx.strokeRect(-s * 0.75, -s * 0.9, s * 1.5, s * 1.8);
    ctx.fillStyle = '#fff4dd'; ctx.fillRect(-s * 0.55, -s * 0.7, s * 1.1, s * 1.4);
    ctx.strokeStyle = '#8a6d3f';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.4, -s * 0.35 + i * s * 0.35); ctx.lineTo(s * 0.4, -s * 0.35 + i * s * 0.35); ctx.stroke(); }
  } else if (shape === 'mask') {
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.75, s * 0.95, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#241a30';
    ctx.beginPath(); ctx.ellipse(-s * 0.3, -s * 0.15, s * 0.16, s * 0.24, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s * 0.3, -s * 0.15, s * 0.16, s * 0.24, 0, 0, 7); ctx.fill();
  } else if (shape === 'flower' || shape === 'moth') {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55, s * 0.42, s * 0.26, a, 0, 7);
      ctx.fill(); ctx.stroke();
    }
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, 7); ctx.fill();
  } else { // diamond, quill, seal, hourglass, fork: faceted gem
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, -s * 0.2); ctx.lineTo(0, s); ctx.lineTo(-s * 0.7, -s * 0.2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.moveTo(0, -s); ctx.lineTo(s * 0.35, -s * 0.2); ctx.lineTo(0, s * 0.4); ctx.lineTo(-s * 0.35, -s * 0.2);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawBrazier(ctx, state, cam, b) {
  const p = worldToScreen(cam, b.x + 0.5, b.y + 0.5);
  shadowEllipse(ctx, p.x, p.y + 14, 13, 4);
  ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x - 8, p.y + 14); ctx.lineTo(p.x - 3, p.y + 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(p.x + 8, p.y + 14); ctx.lineTo(p.x + 3, p.y + 2); ctx.stroke();
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.moveTo(p.x - 13, p.y - 2); ctx.lineTo(p.x + 13, p.y - 2);
  ctx.lineTo(p.x + 8, p.y + 5); ctx.lineTo(p.x - 8, p.y + 5);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a6238'; ctx.fillRect(p.x - 13, p.y - 5, 26, 4);
  if (b.lit) {
    const flick = 1 + Math.sin(state.time * 11 + b.x) * 0.14;
    const g = ctx.createRadialGradient(p.x, p.y - 12, 2, p.x, p.y - 12, 34 * flick);
    g.addColorStop(0, 'rgba(255,240,190,0.95)');
    g.addColorStop(0.35, 'rgba(255,154,61,0.7)');
    g.addColorStop(1, 'rgba(255,110,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x, p.y - 12, 34 * flick, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 24 * flick);
    ctx.quadraticCurveTo(p.x + 7, p.y - 12, p.x + 4, p.y - 4);
    ctx.lineTo(p.x - 4, p.y - 4);
    ctx.quadraticCurveTo(p.x - 7, p.y - 12, p.x, p.y - 24 * flick);
    ctx.fill();
  } else {
    ctx.fillStyle = '#2c2118';
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 4, 9, 3, 0, 0, 7); ctx.fill();
  }
}

function drawDawnGate(ctx, state, cam) {
  const p = worldToScreen(cam, state.gate.x + 0.5, state.gate.y + 0.5);
  const open = state.gateOpen;
  const pulse = 0.8 + Math.sin(state.time * 3) * 0.2;
  // Sun disc halo behind the arch: the exit reads from across the room.
  const halo = ctx.createRadialGradient(p.x, p.y - 14, 4, p.x, p.y - 14, 58 * pulse);
  halo.addColorStop(0, open ? 'rgba(255,240,180,0.95)' : 'rgba(255,217,77,0.55)');
  halo.addColorStop(0.5, 'rgba(255,180,80,0.28)');
  halo.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(p.x, p.y - 14, 58 * pulse, 0, 7); ctx.fill();
  shadowEllipse(ctx, p.x, p.y + 16, 20, 5);
  // Stone pillars and arch.
  ctx.fillStyle = '#7a6a8f';
  ctx.fillRect(p.x - 19, p.y - 26, 8, 42);
  ctx.fillRect(p.x + 11, p.y - 26, 8, 42);
  ctx.fillStyle = '#9a88b8';
  ctx.fillRect(p.x - 19, p.y - 26, 3, 42);
  ctx.fillRect(p.x + 11, p.y - 26, 3, 42);
  ctx.strokeStyle = '#8a76a8'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(p.x, p.y - 24, 15, Math.PI, 0); ctx.stroke();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y - 24, 19, Math.PI, 0); ctx.stroke();
  // Doorway: dawn light when open, sealed dusk with keyholes when shut.
  const door = ctx.createLinearGradient(p.x, p.y - 38, p.x, p.y + 16);
  if (open) { door.addColorStop(0, '#fff7d6'); door.addColorStop(1, '#ffb347'); }
  else { door.addColorStop(0, '#4a3a63'); door.addColorStop(1, '#2c2140'); }
  ctx.fillStyle = door;
  ctx.beginPath();
  ctx.moveTo(p.x - 11, p.y + 16); ctx.lineTo(p.x - 11, p.y - 24);
  ctx.arc(p.x, p.y - 24, 11, Math.PI, 0);
  ctx.lineTo(p.x + 11, p.y + 16); ctx.closePath(); ctx.fill();
  if (open) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(p.x, p.y - 18, 6 + Math.sin(state.time * 4) * 1.2, 0, 7); ctx.fill();
  } else {
    const need = state.keysNeeded, have = state.keysHeld;
    for (let i = 0; i < need; i++) {
      const kx = p.x + (i - (need - 1) / 2) * 11;
      ctx.fillStyle = i < have ? '#ffd94d' : 'rgba(255,244,221,0.3)';
      ctx.beginPath(); ctx.arc(kx, p.y - 12, 3.4, 0, 7); ctx.fill();
      ctx.fillRect(kx - 1.2, p.y - 12, 2.4, 6);
    }
  }
  // Banner label so nobody wonders what the glowing arch is.
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  const label = open ? 'DAWN GATE - OPEN' : 'DAWN GATE';
  const tw = ctx.measureText(label).width + 12;
  ctx.fillStyle = 'rgba(36,26,48,0.85)';
  ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y - 58, tw, 15, 7); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(label, p.x, p.y - 47);
}

function drawShard(ctx, state, cam, shard) {
  const p = worldToScreen(cam, shard.x, shard.y);
  const bob = Math.sin(state.time * 3 + shard.bob) * 2;
  ctx.fillStyle = '#ffb347';
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.rotate(0.6 + Math.sin(state.time * 2 + shard.bob) * 0.3);
  ctx.beginPath();
  ctx.moveTo(0, -6); ctx.lineTo(4, 2); ctx.lineTo(0, 6); ctx.lineTo(-4, 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(2, 0); ctx.lineTo(0, 3); ctx.lineTo(-2, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawTrap(ctx, state, cam, trap) {
  const p = worldToScreen(cam, trap.x + 0.5, trap.y + 0.5);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 13, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#c9563c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 13, 6, 0, 0, 7); ctx.stroke();
  const up = trap.sprung > 0 ? 1 : 0.45 + Math.sin(state.time * 2 + trap.x) * 0.1;
  ctx.fillStyle = '#d9d9e8';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(p.x + i * 8 - 3, p.y + 8);
    ctx.lineTo(p.x + i * 8, p.y + 8 - 13 * up);
    ctx.lineTo(p.x + i * 8 + 3, p.y + 8);
    ctx.closePath(); ctx.fill();
  }
}

function drawPortal(ctx, state, cam, portal) {
  const p = worldToScreen(cam, portal.x + 0.5, portal.y + 0.5);
  const spin = state.time * 2.4 + portal.x;
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = hexAlpha(portal.hue, 0.85 - ring * 0.22);
    ctx.lineWidth = 3 - ring * 0.6;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 13 - ring * 3.4, 17 - ring * 4, 0, spin + ring, spin + ring + 4.4);
    ctx.stroke();
  }
  ctx.fillStyle = hexAlpha(portal.hue, 0.3);
  ctx.beginPath(); ctx.ellipse(p.x, p.y, 8, 12, 0, 0, 7); ctx.fill();
}

export function drawCartographer(ctx, state, cam) {
  const p = state.player;
  const s = worldToScreen(cam, p.x, p.y);
  const moving = Math.hypot(p.vx, p.vy) > 0.4;
  const bob = moving ? Math.abs(Math.sin(state.time * 11)) * 2.4 : Math.sin(state.time * 2.4) * 0.8;
  const blink = p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(s.x, s.y);
  if (blink) ctx.globalAlpha = 0.45;
  shadowEllipse(ctx, 0, 15, 13, 4.5);
  // Cloak: layered teal with a gold-trimmed hem, swaying as she walks.
  const sway = moving ? Math.sin(state.time * 11) * 2 : 0;
  const cloak = ctx.createLinearGradient(0, -18, 0, 16);
  cloak.addColorStop(0, '#2e8f86');
  cloak.addColorStop(1, '#175a57');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -17 - bob);
  ctx.bezierCurveTo(11, -14 - bob, 13, 2, 12 + sway, 15);
  ctx.quadraticCurveTo(6, 11, 0, 15);
  ctx.quadraticCurveTo(-6, 11, -12 + sway, 15);
  ctx.bezierCurveTo(-13, 2, -11, -14 - bob, 0, -17 - bob);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12 + sway, 15); ctx.quadraticCurveTo(0, 10, 12 + sway, 15); ctx.stroke();
  // Satchel with a rolled chart sticking out.
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath(); ctx.roundRect(-13, -2 - bob, 9, 10, 3); ctx.fill();
  ctx.fillStyle = '#f3e2b8';
  ctx.save(); ctx.translate(-10, -6 - bob); ctx.rotate(-0.5);
  ctx.fillRect(-2.4, -8, 4.8, 10); ctx.restore();
  // Hood and face in shadow, eyes catching lantern light.
  ctx.fillStyle = '#1d6b66';
  ctx.beginPath(); ctx.arc(0, -19 - bob, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(p.facing * 1.6, -18 - bob, 6.8, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2a18';
  ctx.beginPath(); ctx.arc(p.facing * 1.6 - 2.6, -19 - bob, 1.15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(p.facing * 1.6 + 2.6, -19 - bob, 1.15, 0, 7); ctx.fill();
  ctx.strokeStyle = '#b87a52'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(p.facing * 1.6, -15.6 - bob, 2.4, 0.25, Math.PI - 0.25); ctx.stroke();
  // Scarf tails.
  ctx.strokeStyle = '#ff8fb3'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -11 - bob);
  ctx.quadraticCurveTo(-13 - sway, -6, -11 - sway * 1.6, 1 + bob);
  ctx.stroke();
  // Lantern arm toward the aim direction.
  const aim = p.aimAngle;
  const hx = Math.cos(aim) * 13, hy = -6 - bob + Math.sin(aim) * 7;
  ctx.strokeStyle = '#175a57'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(p.facing * 6, -8 - bob); ctx.lineTo(hx, hy); ctx.stroke();
  drawLantern(ctx, hx, hy + 6, state.time);
  ctx.restore();
}

export function drawLantern(ctx, x, y, time) {
  const flick = 1 + Math.sin(time * 13) * 0.1;
  const g = ctx.createRadialGradient(x, y, 1, x, y, 26 * flick);
  g.addColorStop(0, 'rgba(255,244,190,0.95)');
  g.addColorStop(0.4, 'rgba(255,190,90,0.55)');
  g.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 26 * flick, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a3620';
  ctx.beginPath(); ctx.roundRect(x - 5.5, y - 8, 11, 15, 3); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.roundRect(x - 3.6, y - 5.6, 7.2, 10, 2); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(x, y - 4.4 * flick);
  ctx.quadraticCurveTo(x + 3, y, x + 1.8, y + 3.4);
  ctx.lineTo(x - 1.8, y + 3.4);
  ctx.quadraticCurveTo(x - 3, y, x, y - 4.4 * flick);
  ctx.fill();
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y - 9.5, 3.4, Math.PI, 0); ctx.stroke();
}

export function drawWarden(ctx, state, cam, w) {
  const s = worldToScreen(cam, w.x, w.y);
  const chase = w.mode === 'chase';
  const hover = Math.sin(state.time * 3 + w.phase) * 2;
  ctx.save();
  ctx.translate(s.x, s.y);
  shadowEllipse(ctx, 0, 16, 14, 4.5);
  // Tall indigo robe with a torn hem.
  const robe = ctx.createLinearGradient(0, -26, 0, 16);
  robe.addColorStop(0, chase ? '#5a2e6e' : '#3d3566');
  robe.addColorStop(1, '#1d1838');
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(0, -27 + hover);
  ctx.bezierCurveTo(12, -22 + hover, 14, 0, 13, 15);
  ctx.lineTo(7, 11); ctx.lineTo(2, 16); ctx.lineTo(-3, 11); ctx.lineTo(-8, 16); ctx.lineTo(-13, 15);
  ctx.bezierCurveTo(-14, 0, -12, -22 + hover, 0, -27 + hover);
  ctx.fill();
  ctx.strokeStyle = chase ? '#ff7a6b' : '#8a76c9';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-9, -8 + hover); ctx.quadraticCurveTo(0, -4 + hover, 9, -8 + hover); ctx.stroke();
  // Pale mask, glowing eyes (red when chasing).
  ctx.fillStyle = '#e8e4f2';
  ctx.beginPath(); ctx.ellipse(0, -24 + hover, 7.6, 9.4, 0, 0, 7); ctx.fill();
  ctx.fillStyle = chase ? '#ff4d3d' : '#5ee0c8';
  const eyeGlow = chase ? 3.2 : 2.2;
  ctx.beginPath(); ctx.arc(-3, -25 + hover, eyeGlow, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(3, -25 + hover, eyeGlow, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a4266'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-2.6, -18.4 + hover); ctx.lineTo(2.6, -18.4 + hover); ctx.stroke();
  // Horned circlet and staff with a cold crystal.
  ctx.strokeStyle = '#c9b8ff'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-6, -31 + hover); ctx.quadraticCurveTo(-11, -38 + hover, -8, -42 + hover); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -31 + hover); ctx.quadraticCurveTo(11, -38 + hover, 8, -42 + hover); ctx.stroke();
  const sx = w.facing * 15;
  ctx.strokeStyle = '#4a3620'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(sx, 14); ctx.lineTo(sx, -30 + hover); ctx.stroke();
  const cg = ctx.createRadialGradient(sx, -35 + hover, 1, sx, -35 + hover, 15);
  cg.addColorStop(0, chase ? 'rgba(255,120,100,0.9)' : 'rgba(160,220,255,0.85)');
  cg.addColorStop(1, 'rgba(120,180,255,0)');
  ctx.fillStyle = cg;
  ctx.beginPath(); ctx.arc(sx, -35 + hover, 15, 0, 7); ctx.fill();
  ctx.fillStyle = chase ? '#ff8a7a' : '#bfe9ff';
  ctx.save(); ctx.translate(sx, -35 + hover); ctx.rotate(0.5);
  ctx.fillRect(-3.6, -5.4, 7.2, 10.8); ctx.restore();
  if (chase) {
    ctx.fillStyle = '#ff7a6b';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -46 + hover);
  }
  ctx.restore();
}

function drawRouteLine(ctx, state, cam) {
  if (!state.routePath || state.routePath.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(58,34,8,0.75)';
  ctx.lineWidth = 6;
  ctx.setLineDash([1, 10]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const startShadow = worldToScreen(cam, state.player.x, state.player.y);
  ctx.moveTo(startShadow.x, startShadow.y);
  for (let i = state.routeIdx; i < state.routePath.length; i++) {
    const p = worldToScreen(cam, state.routePath[i].x + 0.5, state.routePath[i].y + 0.5);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 3.6;
  ctx.setLineDash([1, 10]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const start = worldToScreen(cam, state.player.x, state.player.y);
  ctx.moveTo(start.x, start.y);
  for (let i = state.routeIdx; i < state.routePath.length; i++) {
    const p = worldToScreen(cam, state.routePath[i].x + 0.5, state.routePath[i].y + 0.5);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const end = state.routePath[state.routePath.length - 1];
  const ep = worldToScreen(cam, end.x + 0.5, end.y + 0.5);
  const pulse = 1 + Math.sin(state.time * 5) * 0.18;
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(ep.x, ep.y, 11 * pulse, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(ep.x, ep.y, 3.4, 0, 7); ctx.fill();
  ctx.restore();
}

function drawFloodWater(ctx, state, cam, x0, x1, y0, y1) {
  if (!(state.eventKind === 'flood' && state.eventActive)) return;
  const level = clamp(state.eventT / 18, 0, 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (state.maze.tiles[y * state.maze.w + x] !== 0) continue;
      if (tileHash(x, y, state.seed ^ 31) > 0.25 + level * 0.75) continue;
      const p = worldToScreen(cam, x, y);
      ctx.fillStyle = 'rgba(90,200,250,0.55)';
      ctx.fillRect(p.x, p.y + TILE * (1 - level * 0.8), TILE + 1, TILE * level * 0.8 + 1);
      ctx.strokeStyle = 'rgba(200,240,255,0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const wy = p.y + TILE * (1 - level * 0.8) + Math.sin(state.time * 3 + x) * 1.6;
      ctx.moveTo(p.x, wy);
      ctx.quadraticCurveTo(p.x + TILE / 2, wy - 3, p.x + TILE, wy);
      ctx.stroke();
    }
  }
}

function drawEmberRain(ctx, state, cam) {
  if (!(state.eventKind === 'emberrain' && state.eventActive)) return;
  for (const spot of state.emberSpots || []) {
    const p = worldToScreen(cam, spot.x + 0.5, spot.y + 0.5);
    const warn = spot.t < 1.1;
    ctx.strokeStyle = warn ? 'rgba(255,90,60,0.95)' : 'rgba(255,154,61,0.7)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(p.x, p.y, 13 * (warn ? spot.t / 1.1 : 1), 0, 7); ctx.stroke();
    if (!warn) {
      const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, 18);
      g.addColorStop(0, 'rgba(255,220,150,0.95)');
      g.addColorStop(1, 'rgba(255,110,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, 18, 0, 7); ctx.fill();
    }
  }
}

function drawParticles(ctx, state, cam) {
  for (const pt of state.particles) {
    const p = worldToScreen(cam, pt.x, pt.y);
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, pt.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating score / pickup text.
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const p = worldToScreen(cam, f.x, f.y);
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillText(f.text, p.x + 1, p.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

// Warm lantern pool + aim cone; edges dim but the maze stays readable,
// and fog / flare change the radius so events show in frame.
function drawLanternLight(ctx, state, cam) {
  const p = worldToScreen(cam, state.player.x, state.player.y);
  let radius = state.lanternRadius * TILE * 1.55;
  if (state.eventKind === 'fog' && state.eventActive) radius *= 0.55;
  if (state.flareT > 0) radius *= 1 + (state.flareT / 1.6) * 0.9;
  const dark = ctx.createRadialGradient(p.x, p.y, radius * 0.32, p.x, p.y, radius * 1.5);
  dark.addColorStop(0, 'rgba(10,6,24,0)');
  dark.addColorStop(0.62, 'rgba(10,6,24,0.16)');
  dark.addColorStop(1, 'rgba(10,6,24,0.52)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, TOP_BAR, WORLD_W, WORLD_H);
  const warm = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, radius);
  warm.addColorStop(0, 'rgba(255,214,140,0.30)');
  warm.addColorStop(0.6, 'rgba(255,180,90,0.12)');
  warm.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = warm;
  ctx.beginPath(); ctx.arc(p.x, p.y, radius, 0, 7); ctx.fill();
  // Aim cone toward the mouse.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(state.player.aimAngle);
  const cone = ctx.createLinearGradient(0, 0, radius * 1.25, 0);
  cone.addColorStop(0, 'rgba(255,230,170,0.20)');
  cone.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(radius * 1.25, -radius * 0.42);
  ctx.quadraticCurveTo(radius * 1.42, 0, radius * 1.25, radius * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  if (state.flareT > 0) {
    const ringR = (1 - state.flareT / 1.6) * 8.5 * TILE + 30;
    ctx.strokeStyle = 'rgba(255,230,170,' + (state.flareT / 1.6 * 0.85) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(p.x, p.y, ringR, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,154,61,' + (state.flareT / 1.6 * 0.6) + ')';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(p.x, p.y, ringR * 0.82, 0, 7); ctx.stroke();
  }
}

// Beacon: a sun arrow at the screen edge pointing to the Dawn Gate
// (and, with the compass upgrade, a smaller key arrow).
function drawGateBeacon(ctx, state, cam) {
  const gateScreen = worldToScreen(cam, state.gate.x + 0.5, state.gate.y + 0.5);
  const onScreen = gateScreen.x > 30 && gateScreen.x < WORLD_W - 30 &&
    gateScreen.y > TOP_BAR + 30 && gateScreen.y < TOP_BAR + WORLD_H - 30;
  if (onScreen) return;
  const cx = WORLD_W / 2, cy = TOP_BAR + WORLD_H / 2;
  const angle = Math.atan2(gateScreen.y - cy, gateScreen.x - cx);
  const ex = clamp(gateScreen.x, 44, WORLD_W - 44);
  const ey = clamp(gateScreen.y, TOP_BAR + 44, TOP_BAR + WORLD_H - 44);
  const pulse = 1 + Math.sin(state.time * 4.4) * 0.12;
  ctx.save();
  ctx.translate(ex, ey);
  ctx.fillStyle = 'rgba(36,26,48,0.88)';
  ctx.beginPath(); ctx.arc(0, 0, 25 * pulse, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(15, 0); ctx.lineTo(-4, -8); ctx.lineTo(-1, 0); ctx.lineTo(-4, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  const tiles = Math.round(Math.hypot(state.gate.x + 0.5 - state.player.x, state.gate.y + 0.5 - state.player.y));
  ctx.fillText('GATE ' + tiles, ex, ey + 38);
}
