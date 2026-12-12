// Simulation: run/depth state, the per-frame update (movement, dash,
// flare, pickups, wardens, events, timer), scoring and transitions
// between depths. Rendering and input live in their own modules.

import { DEPTHS, EVENTS } from './depths.js';
import { buildDepth, moveWithCollision, updateWardens } from './entities.js';
import { Atlas } from './atlas.js';
import { companionForDepth } from './companions.js';
import { derivedStats } from './upgrades.js';
import { checkFeats } from './feats.js';
import { findPath, smoothPath, nearestFloor } from './pathfind.js';
import { quakeWalls } from './maze.js';
import { Rng } from './rng.js';
import {
  SCORE, CATCH_TIME_PENALTY, TRAP_TIME_PENALTY, INVULN_TIME,
  FLARE_RADIUS, FLARE_TIME, BRAZIER_RADIUS, PICKUP_RADIUS, clamp, gradeFor,
} from './config.js';

export function createGameState(run) {
  return {
    screen: 'title',
    paused: false,
    atlasOpen: false,
    time: 0,
    run,
    slot: 0,
    depthIndex: 0,
    depth: DEPTHS[0],
    shopMessage: '',
    lastResult: null,
    loseReason: 'bell',
    toasts: [],
    dialog: '',
    banner: null,
    bannerT: 0,
    particles: [],
    floaters: [],
    frozen: false,
  };
}

export function startDepth(state, run, depthIndex) {
  const depth = DEPTHS[depthIndex];
  const built = buildDepth(run.seed, depthIndex, depth);
  const stats = derivedStats(run.upgrades);
  state.depthIndex = depthIndex;
  state.depth = depth;
  state.maze = built.maze;
  state.seed = built.seed;
  state.gate = built.gate;
  state.keys = built.keys;
  state.relics = built.relics;
  state.braziers = built.braziers;
  state.traps = built.traps;
  state.portals = built.portals;
  state.shards = built.shards;
  state.wardens = built.wardens;
  state.atlas = new Atlas(built.maze);
  state.companion = companionForDepth(depthIndex);
  state.player = {
    x: built.start.x + 0.5, y: built.start.y + 0.5,
    vx: 0, vy: 0, facing: 1, aimAngle: 0,
    hearts: stats.maxHearts, maxHearts: stats.maxHearts, invuln: 0,
  };
  state.checkpoint = { x: state.player.x, y: state.player.y };
  state.keysHeld = 0;
  state.keysNeeded = depth.keys;
  state.gateOpen = false;
  state.timeLeft = depth.bell;
  state.steps = 0;
  state.depthScore = 0;
  state.catches = 0;
  state.flares = stats.flareCharges;
  state.flareMax = stats.flareCharges;
  state.flareT = 0;
  state.dashT = 0;
  state.dashCooldown = 0;
  state.routePath = null;
  state.routeIdx = 0;
  state.eventKind = depth.event;
  state.eventActive = false;
  state.eventT = 0;
  state.eventFired = false;
  state.emberSpots = [];
  state.emberTimer = 0;
  state.portalCooldown = 0;
  state.lanternRadius = stats.lanternRadius;
  state.dialog = state.companion.lines.start;
  state.banner = { title: 'Depth ' + (depthIndex + 1) + ' - ' + depth.name, desc: depth.blurb };
  state.bannerT = 4.2;
  state.paused = false;
  state.atlasOpen = false;
  state.screen = 'playing';
  chartAround(state, run, state.lanternRadius);
  return state;
}

export function toast(state, text, kind) {
  state.toasts.push({ text, kind: kind || 'info', t: 4 });
  if (state.toasts.length > 4) state.toasts.shift();
}

export function say(state, lineKey) {
  const line = state.companion.lines[lineKey];
  if (line) state.dialog = line;
}

export function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.4 + Math.random() * 0.8) * (speed || 2.2);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7,
      life: 0.7, maxLife: 0.7, size: 2 + Math.random() * 2.6, color,
    });
  }
}

export function floater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color: color || '#ffd94d', life: 1.4 });
}

function chartAround(state, run, radius) {
  const stats = derivedStats(run.upgrades);
  const newly = state.atlas.chartAt(state.player.x, state.player.y, radius * stats.chartReach);
  if (newly > 0) state.depthScore += newly * SCORE.chartTile;
  state.atlas.noteRoute(state.player.x, state.player.y);
  return newly;
}

function awardFeats(state, run, audio, event) {
  for (const feat of checkFeats(run, state, event)) {
    run.score += SCORE.feat;
    toast(state, 'Feat unlocked: ' + feat.name + ' (+' + SCORE.feat + ')', 'feat');
    audio.play('feat');
  }
}

// Click-to-walk: chart a route over the tile grid and follow it.
export function chartRoute(state, run, audio, worldX, worldY) {
  const target = nearestFloor(state.maze, Math.floor(worldX), Math.floor(worldY), 5);
  if (!target) return false;
  const path = findPath(state.maze, Math.floor(state.player.x), Math.floor(state.player.y), target.x, target.y);
  if (!path || path.length < 2) return false;
  state.routePath = smoothPath(path);
  state.routeIdx = 1;
  run.routesWalked++;
  audio.play('route');
  toast(state, 'Route charted: ' + (path.length - 1) + ' tiles of ink.');
  awardFeats(state, run, audio);
  return true;
}

function fireEvent(state, run, audio) {
  state.eventActive = true;
  state.eventT = 0;
  state.eventFired = true;
  const ev = EVENTS[state.eventKind];
  state.banner = { title: ev.name, desc: ev.desc };
  state.bannerT = 5;
  say(state, 'event');
  audio.play('event');
  if (state.eventKind === 'bell') {
    state.timeLeft += 20;
    toast(state, 'Bell toll: wardens quicken, +20s on the bell.');
  } else if (state.eventKind === 'quake') {
    const fallen = quakeWalls(state.maze, state.seed ^ 0x51ab, 7);
    for (const t of fallen) {
      state.atlas.charted[t.y * state.maze.w + t.x] = 0;
      burst(state, t.x + 0.5, t.y + 0.5, '#d9c9a8', 10, 1.8);
    }
    toast(state, 'Quake: ' + fallen.length + ' walls cracked into shortcuts.');
  } else if (state.eventKind === 'flood') {
    toast(state, 'Flood rising: wading slows you down.');
  } else if (state.eventKind === 'fog') {
    toast(state, 'Fog bank: lantern shrinks, atlas still charts.');
  } else if (state.eventKind === 'emberrain') {
    toast(state, 'Ember rain: dodge the marked tiles.');
  }
}

function hurtPlayer(state, run, audio, reason) {
  if (state.player.invuln > 0) return;
  state.player.hearts--;
  state.player.invuln = INVULN_TIME;
  state.catches++;
  state.timeLeft = Math.max(0, state.timeLeft - CATCH_TIME_PENALTY);
  burst(state, state.player.x, state.player.y, '#ff7a6b', 18, 3);
  floater(state, state.player.x, state.player.y - 1, '-' + CATCH_TIME_PENALTY + 's', '#ff7a6b');
  audio.play('hurt');
  say(state, 'hurt');
  toast(state, reason + ' -1 heart, -' + CATCH_TIME_PENALTY + 's. Back to the last brazier.');
  state.player.x = state.checkpoint.x;
  state.player.y = state.checkpoint.y;
  state.routePath = null;
  for (const w of state.wardens) w.stun = Math.max(w.stun, 1.2);
  if (state.player.hearts <= 0) {
    state.loseReason = 'hearts';
    state.screen = 'lose';
    audio.play('lose');
  }
}

export function updatePlaying(state, run, input, audio, dt, camInfo) {
  const stats = derivedStats(run.upgrades);
  state.time += dt;
  run.totalTime += dt;
  state.bannerT = Math.max(0, state.bannerT - dt);
  for (const t of state.toasts) t.t -= dt;
  state.toasts = state.toasts.filter(t => t.t > 0);
  state.player.invuln = Math.max(0, state.player.invuln - dt);
  state.flareT = Math.max(0, state.flareT - dt);
  state.dashCooldown = Math.max(0, state.dashCooldown - dt);
  state.portalCooldown = Math.max(0, state.portalCooldown - dt);
  for (const trap of state.traps) trap.sprung = Math.max(0, trap.sprung - dt);

  // Bell timer + scheduled shifting event.
  state.timeLeft -= dt;
  const elapsed = state.depth.bell - state.timeLeft;
  if (!state.eventFired && elapsed >= state.depth.eventAt) fireEvent(state, run, audio);
  if (state.eventActive) state.eventT += dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.loseReason = 'bell';
    state.screen = 'lose';
    audio.play('lose');
    return;
  }

  // Aim: mouse position in world space.
  if (camInfo) {
    const wx = input.mouse.x / 34 + camInfo.x;
    const wy = (input.mouse.y - 58) / 34 + camInfo.y;
    state.player.aimAngle = Math.atan2(wy - state.player.y, wx - state.player.x);
  }

  // Movement: keyboard overrides a clicked route.
  const axis = input.axis();
  let moveX = axis.x, moveY = axis.y;
  if (moveX || moveY) state.routePath = null;
  else if (state.routePath && state.routeIdx < state.routePath.length) {
    const target = state.routePath[state.routeIdx];
    const dx = target.x + 0.5 - state.player.x;
    const dy = target.y + 0.5 - state.player.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.14) state.routeIdx++;
    else { moveX = dx / d; moveY = dy / d; }
    if (state.routeIdx >= state.routePath.length) state.routePath = null;
  }

  let speed = stats.moveSpeed;
  if (state.eventKind === 'flood' && state.eventActive) speed *= 0.68;
  const dashing = input.dashHeld() && state.dashCooldown <= 0 && (moveX || moveY);
  if (dashing && state.dashT <= 0) {
    state.dashT = 0.22;
    state.dashCooldown = stats.dashCooldown;
    run.dashes++;
    audio.play('dash');
    awardFeats(state, run, audio);
  }
  if (state.dashT > 0) {
    state.dashT -= dt;
    speed = 9.5;
    burst(state, state.player.x, state.player.y + 0.3, '#ffb347', 2, 0.8);
  }
  const prevX = state.player.x, prevY = state.player.y;
  moveWithCollision(state.maze, state.player, moveX * speed * dt, moveY * speed * dt, 0.3);
  const moved = Math.hypot(state.player.x - prevX, state.player.y - prevY);
  state.steps += moved;
  run.totalSteps += moved;
  state.player.vx = dt > 0 ? (state.player.x - prevX) / dt : 0;
  state.player.vy = dt > 0 ? (state.player.y - prevY) / dt : 0;
  if (moveX) state.player.facing = moveX < 0 ? -1 : 1;

  // Lantern flare: reveals and charts a wide radius.
  if (input.wasPressed(' ') && state.flares > 0) {
    state.flares--;
    state.flareT = FLARE_TIME;
    run.flaresUsed++;
    chartAround(state, run, FLARE_RADIUS);
    burst(state, state.player.x, state.player.y, '#ffe9a8', 26, 4);
    audio.play('flare');
    toast(state, 'Lantern flare! Corridors inked in a wide ring.');
    awardFeats(state, run, audio);
  }

  chartAround(state, run, state.lanternRadius);
  updatePickups(state, run, audio, stats);
  updateHazards(state, run, audio, dt);
  const caught = updateWardens(state, dt, stats.wardenSpeedMul);
  if (caught) hurtPlayer(state, run, audio, 'A warden caught you.');
  else {
    const near = state.wardens.some(w => w.mode === 'chase' &&
      Math.hypot(w.x - state.player.x, w.y - state.player.y) < 3.4);
    if (near && Math.random() < dt * 0.5) say(state, 'warden');
  }

  // Particles and floaters.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 2.4 * dt; pt.life -= dt;
  }
  state.particles = state.particles.filter(p => p.life > 0);
  for (const f of state.floaters) { f.y -= dt * 0.9; f.life -= dt; }
  state.floaters = state.floaters.filter(f => f.life > 0);

  // Gate interaction.
  const gateDist = Math.hypot(state.gate.x + 0.5 - state.player.x, state.gate.y + 0.5 - state.player.y);
  if (gateDist < 0.85) {
    if (state.gateOpen) completeDepth(state, run, audio);
    else if (input.wasPressed('e')) {
      toast(state, 'The Dawn Gate needs ' + (state.keysNeeded - state.keysHeld) + ' more Sun Keys.');
      audio.play('click');
    }
  }
  awardFeats(state, run, audio);
}

function updatePickups(state, run, audio, stats) {
  const p = state.player;
  const near = (x, y, r) => Math.hypot(x - p.x, y - p.y) < (r || PICKUP_RADIUS);
  for (const key of state.keys) {
    if (!key.taken && near(key.x + 0.5, key.y + 0.5, stats.magnetRadius)) {
      key.taken = true;
      state.keysHeld++;
      run.totalKeys++;
      state.depthScore += SCORE.key;
      burst(state, key.x + 0.5, key.y + 0.5, '#ffd94d', 20, 3);
      floater(state, key.x + 0.5, key.y - 0.4, 'SUN KEY +' + SCORE.key, '#ffd94d');
      audio.play('key');
      say(state, 'key');
      toast(state, 'Sun Key ' + state.keysHeld + ' of ' + state.keysNeeded + ' gathered.');
      if (state.keysHeld >= state.keysNeeded && !state.gateOpen) {
        state.gateOpen = true;
        run.gatesOpened++;
        say(state, 'gate');
        state.banner = { title: 'The Dawn Gate Is Open', desc: 'Follow the sun beacon. The depth bonus is yours to claim.' };
        state.bannerT = 4.5;
        audio.play('gate');
        burst(state, state.gate.x + 0.5, state.gate.y + 0.5, '#ffd94d', 40, 4);
      }
      awardFeats(state, run, audio);
    }
  }
  for (const item of state.relics) {
    if (!item.taken && near(item.x + 0.5, item.y + 0.5)) {
      item.taken = true;
      run.relicsFound++;
      if (!run.relicNames.includes(item.relic.name)) run.relicNames.push(item.relic.name);
      state.depthScore += SCORE.relic;
      burst(state, item.x + 0.5, item.y + 0.5, item.relic.hue, 24, 3.2);
      floater(state, item.x + 0.5, item.y - 0.4, item.relic.name + ' +' + SCORE.relic, item.relic.hue);
      audio.play('relic');
      say(state, 'relic');
      toast(state, 'Relic found: ' + item.relic.name + ' (' + run.relicsFound + '/12).', 'feat');
      awardFeats(state, run, audio);
    }
  }
  for (const shard of state.shards) {
    if (shard.taken) continue;
    const d = Math.hypot(shard.x - p.x, shard.y - p.y);
    if (d < stats.magnetRadius + 0.7 && d > 0.05) {
      shard.x += (p.x - shard.x) * 0.16;
      shard.y += (p.y - shard.y) * 0.16;
    }
    if (d < 0.5) {
      shard.taken = true;
      run.shards += 3;
      state.depthScore += SCORE.shard;
      audio.play('shard');
      awardFeats(state, run, audio);
    }
  }
  for (const b of state.braziers) {
    if (!b.lit && near(b.x + 0.5, b.y + 0.5, 0.85)) {
      b.lit = true;
      run.braziersLit++;
      state.checkpoint = { x: b.x + 0.5, y: b.y + 0.5 };
      if (state.player.hearts < state.player.maxHearts) state.player.hearts++;
      state.depthScore += SCORE.brazier;
      state.atlas.chartAt(b.x + 0.5, b.y + 0.5, BRAZIER_RADIUS);
      burst(state, b.x + 0.5, b.y + 0.5, '#ff9a3d', 22, 3);
      floater(state, b.x + 0.5, b.y - 0.5, 'Brazier lit +1 heart', '#ffb347');
      audio.play('brazier');
      toast(state, 'Brazier lit: checkpoint set, heart restored, map inked.');
      awardFeats(state, run, audio);
    }
  }
  if (state.portalCooldown <= 0) {
    for (const portal of state.portals) {
      if (near(portal.x + 0.5, portal.y + 0.5, 0.55)) {
        const other = state.portals[portal.pair];
        if (other) {
          burst(state, p.x, p.y, portal.hue, 18, 3);
          p.x = other.x + 0.5; p.y = other.y + 0.5;
          state.routePath = null;
          state.portalCooldown = 1.4;
          burst(state, p.x, p.y, portal.hue, 18, 3);
          audio.play('portal');
          toast(state, 'Portal step: the atlas redraws itself around you.');
        }
        break;
      }
    }
  }
}

function updateHazards(state, run, audio, dt) {
  const p = state.player;
  for (const trap of state.traps) {
    if (Math.floor(p.x) === trap.x && Math.floor(p.y) === trap.y && trap.sprung <= 0 && p.invuln <= 0) {
      trap.sprung = 2.4;
      state.timeLeft = Math.max(0, state.timeLeft - TRAP_TIME_PENALTY);
      p.invuln = 1.1;
      burst(state, p.x, p.y, '#d9d9e8', 12, 2.6);
      floater(state, p.x, p.y - 1, 'Spikes! -' + TRAP_TIME_PENALTY + 's', '#ff9a8a');
      audio.play('trap');
      toast(state, 'Spike trap sprung: -' + TRAP_TIME_PENALTY + 's on the bell.');
    }
  }
  if (state.eventKind === 'emberrain' && state.eventActive) {
    state.emberTimer -= dt;
    if (state.emberTimer <= 0) {
      state.emberTimer = 1.15;
      const rng = new Rng((state.seed ^ Math.floor(state.time * 10)) >>> 0);
      for (let i = 0; i < 3; i++) {
        const tx = clamp(Math.floor(p.x) + rng.int(-5, 5), 1, state.maze.w - 2);
        const ty = clamp(Math.floor(p.y) + rng.int(-4, 4), 1, state.maze.h - 2);
        if (state.maze.tiles[ty * state.maze.w + tx] === 0) state.emberSpots.push({ x: tx, y: ty, t: 0 });
      }
    }
    for (const spot of state.emberSpots) {
      spot.t += dt;
      if (spot.t >= 1.1 && spot.t < 1.35 && Math.floor(p.x) === spot.x && Math.floor(p.y) === spot.y && p.invuln <= 0) {
        p.invuln = 1.1;
        state.timeLeft = Math.max(0, state.timeLeft - 5);
        burst(state, p.x, p.y, '#ff9a3d', 14, 3);
        floater(state, p.x, p.y - 1, 'Ember burn! -5s', '#ffb347');
        audio.play('hurt');
      }
    }
    state.emberSpots = state.emberSpots.filter(s => s.t < 1.5);
  }
}

export function completeDepth(state, run, audio) {
  const stats = derivedStats(run.upgrades);
  const chart = state.atlas.percent();
  const breakdown = {
    gate: SCORE.gateBase + state.depthIndex * SCORE.depthBonus,
    time: Math.round(state.timeLeft * SCORE.secondLeft),
    chart: chart * 14,
    keys: state.keysHeld * SCORE.key,
    relics: state.relics.filter(r => r.taken).length * SCORE.relic,
    misc: 0,
    steps: Math.round(state.steps * stats.stepCost),
  };
  // depthScore already holds pickups + charting; reconcile to a clean
  // breakdown total so the results table always adds up.
  const total = Math.max(0, breakdown.gate + breakdown.time + breakdown.chart +
    breakdown.keys + breakdown.relics - breakdown.steps + Math.round(state.depthScore * 0.35));
  breakdown.misc = total - (breakdown.gate + breakdown.time + breakdown.chart +
    breakdown.keys + breakdown.relics - breakdown.steps);
  run.score += total;
  run.shards += 30 + state.depthIndex * 8 + Math.round(chart / 4);
  run.depthsCleared = Math.max(run.depthsCleared, state.depthIndex + 1);
  run.depthIndex = Math.min(7, state.depthIndex + 1);
  const result = {
    depth: state.depthIndex, score: total, grade: gradeFor(total).grade,
    chart, timeLeft: state.timeLeft, steps: state.steps, keys: state.keysHeld, breakdown,
  };
  run.results[state.depthIndex] = result;
  state.lastResult = result;
  state.screen = 'results';
  audio.play('win');
  burst(state, state.gate.x + 0.5, state.gate.y + 0.5, '#ffd94d', 50, 5);
  awardFeats(state, run, audio, 'depth-cleared');
}
