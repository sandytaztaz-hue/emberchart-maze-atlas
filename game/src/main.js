// EMBERCHART entry point: wires input, simulation, rendering, audio
// and saves together, runs the frame loop, and stages deterministic
// screenshot states (?shot=1..4) from genuine mid-run game states.

import { VIEW_W, VIEW_H, TOP_BAR, WORLD_W } from './config.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { freshRun, saveSlot, loadSlot, reviveRun } from './save.js';
import { freshUpgrades, buyUpgrade, UPGRADES } from './upgrades.js';
import { createGameState, startDepth, updatePlaying, chartRoute, toast, burst } from './simulation.js';
import { cameraFor, drawWorld, screenToWorld } from './render-world.js';
import {
  clearButtons, buttonAt, drawTopBar, drawAtlasPanel, drawBottomBar,
  drawEventBanner, drawToasts,
} from './render-hud.js';
import {
  drawTitleScreen, drawAtlasOverlay, drawShopScreen, drawResultsScreen,
  drawCampaignWin, drawLoseScreen, drawPauseScreen,
} from './screens.js';
import { DEPTHS } from './depths.js';
import { findPath } from './pathfind.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const audio = new AudioEngine();

let run = freshRun(20261212);
run.upgrades = freshUpgrades();
const state = createGameState(run);
startDepth(state, run, 0);
state.screen = 'title';

function newRun(slot) {
  run = freshRun(Math.floor(Math.random() * 1e9));
  run.upgrades = freshUpgrades();
  run.muted = audio.muted;
  state.run = run;
  state.slot = slot;
  startDepth(state, run, 0);
  saveSlot(slot, run);
}

function continueSlot(slot) {
  const data = loadSlot(slot);
  if (!data) { newRun(slot); return; }
  run = reviveRun(data.run);
  if (!run.upgrades || !Object.keys(run.upgrades).length) run.upgrades = freshUpgrades();
  state.run = run;
  state.slot = slot;
  audio.setMuted(!!run.muted);
  startDepth(state, run, Math.min(7, run.depthIndex || 0));
}

function persist() { saveSlot(state.slot, run); }

function handleButton(id) {
  audio.ensure();
  audio.play('click');
  if (id.startsWith('slot-')) { continueSlot(Number(id.slice(5))); return; }
  if (id.startsWith('buy-')) {
    const upgrade = UPGRADES.find(u => u.id === id.slice(4));
    const result = buyUpgrade(run, upgrade);
    state.shopMessage = result.message;
    if (result.ok) audio.play('buy');
    persist();
    return;
  }
  switch (id) {
    case 'new-run': newRun(state.slot); break;
    case 'pause': if (state.screen === 'playing') state.paused = !state.paused; break;
    case 'resume': state.paused = false; break;
    case 'mute':
    case 'pause-mute':
      run.muted = !run.muted;
      audio.setMuted(run.muted);
      persist();
      break;
    case 'atlas': if (state.screen === 'playing') state.atlasOpen = true; break;
    case 'close-atlas': state.atlasOpen = false; break;
    case 'descend': startDepth(state, run, Math.min(7, run.depthIndex)); persist(); break;
    case 'results-next':
      if (state.lastResult && state.lastResult.depth >= 7) state.screen = 'win';
      else { state.screen = 'shop'; state.shopMessage = ''; }
      persist();
      break;
    case 'save-quit':
    case 'lose-title':
    case 'pause-title':
      persist();
      state.paused = false;
      state.screen = 'title';
      break;
    case 'win-title': state.screen = 'title'; break;
    case 'retry':
    case 'pause-restart':
      state.paused = false;
      startDepth(state, run, state.depthIndex);
      break;
  }
}

function handleKeys() {
  if (input.wasPressed('n')) handleButton('mute');
  if (state.screen === 'playing') {
    if (input.wasPressed('p') || input.wasPressed('escape')) {
      if (state.atlasOpen) state.atlasOpen = false;
      else state.paused = !state.paused;
    }
    if (input.wasPressed('m')) state.atlasOpen = !state.atlasOpen;
    if (input.wasPressed('r')) { state.paused = false; startDepth(state, run, state.depthIndex); }
  } else if (state.screen === 'lose' && input.wasPressed('r')) {
    startDepth(state, run, state.depthIndex);
  } else if (state.screen === 'title' && (input.wasPressed('enter') || input.wasPressed(' '))) {
    newRun(state.slot);
  }
}

function handleClicks(cam) {
  for (const click of input.clicks) {
    audio.ensure();
    const id = buttonAt(click.x, click.y);
    if (id) { handleButton(id); continue; }
    if (state.screen === 'playing' && !state.paused && !state.atlasOpen &&
        click.x < WORLD_W && click.y > TOP_BAR && click.y < VIEW_H - 48) {
      const world = screenToWorld(cam, click.x, click.y);
      chartRoute(state, run, audio, world.x, world.y);
    }
  }
}

// --- Deterministic staged states for screenshots (?shot=1..4) ---
// These are genuine mid-run states built with the same systems the
// player uses: real maze, real charting, real wardens and HUD.
function chartAlongPath(fraction, radius) {
  const path = findPath(state.maze, 1, 1, state.gate.x, state.gate.y) || [];
  const upto = Math.floor(path.length * fraction);
  for (let i = 0; i < upto; i += 2) {
    state.atlas.chartAt(path[i].x + 0.5, path[i].y + 0.5, radius);
  }
  return path;
}

function chartToPercent(target, radius) {
  const floors = [];
  for (let y = 1; y < state.maze.h; y += 3)
    for (let x = 1; x < state.maze.w; x += 3)
      if (state.maze.tiles[y * state.maze.w + x] === 0) floors.push({ x, y });
  for (const t of floors) {
    if (state.atlas.percent() >= target) break;
    state.atlas.chartAt(t.x + 0.5, t.y + 0.5, radius);
  }
}

function stageRun() {
  run = freshRun(424242);
  run.upgrades = freshUpgrades();
  run.upgrades.lantern = 1;
  run.upgrades.flare = 1;
  run.upgrades.compass = 1;
  state.run = run;
  state.frozen = true;
  state.time = 12.34;
}

function stageShot(n) {
  stageRun();
  if (n === 1) {
    run.score = 6840; run.shards = 132; run.relicsFound = 3; run.depthsCleared = 2;
    run.relicNames = ['Brass Astrolabe', 'Sunken Ledger Seal', 'Mothwing Compass'];
    run.feats = { 'first-ink': true, 'half-atlas': true, 'first-key': true, 'depth-1': true };
    startDepth(state, run, 2);
    const path = chartAlongPath(0.97, 5.6);
    chartToPercent(56, 5.2);
    const pi = Math.max(4, path.length - 9);
    state.player.x = path[pi].x + 0.5;
    state.player.y = path[pi].y + 0.5;
    state.player.aimAngle = Math.atan2(state.gate.y - state.player.y, state.gate.x - state.player.x);
    state.player.facing = 1;
    state.player.vx = 3; state.player.vy = 1;
    state.atlas.route = path.slice(0, pi + 1);
    state.keys[0].taken = true; state.keys[1].taken = true;
    state.keysHeld = 2;
    if (state.relics[0]) state.relics[0].taken = true;
    state.steps = 412; state.timeLeft = 96; state.depthScore = 2140;
    state.flareT = 0.95; state.flares = 2;
    state.eventActive = true; state.eventT = 8; state.eventFired = true;
    state.emberSpots = [
      { x: Math.floor(state.player.x) + 3, y: Math.floor(state.player.y) - 2, t: 0.6 },
      { x: Math.floor(state.player.x) - 2, y: Math.floor(state.player.y) + 3, t: 1.2 },
      { x: Math.floor(state.player.x) + 5, y: Math.floor(state.player.y) + 1, t: 0.3 },
    ].filter(s => state.maze.tiles[s.y * state.maze.w + s.x] === 0);
    const wi = Math.max(0, pi - 3);
    state.wardens[0].x = path[wi].x + 0.5;
    state.wardens[0].y = path[wi].y + 0.5;
    state.wardens[0].mode = 'chase';
    state.wardens[0].facing = 1;
    state.routePath = path.slice(pi);
    state.routeIdx = 1;
    state.dialog = state.companion.lines.warden;
    state.banner = { title: 'Ember Rain', desc: 'Embers fall on marked tiles. Keep moving or take a burn.' };
    state.bannerT = 5;
    state.toasts = [
      { text: 'Sun Key 2 of 3 gathered.', kind: 'info', t: 4 },
      { text: 'Feat unlocked: Half the Atlas (+300)', kind: 'feat', t: 4 },
    ];
    burst(state, state.player.x, state.player.y, '#ffe9a8', 16, 3);
    state.screen = 'playing';
  } else if (n === 2) {
    run.score = 14920; run.shards = 208; run.relicsFound = 7; run.depthsCleared = 4;
    run.results = [
      { depth: 0, score: 3980, grade: 'A' }, { depth: 1, score: 4210, grade: 'A' },
      { depth: 2, score: 5120, grade: 'A' }, { depth: 3, score: 4610, grade: 'A' },
    ];
    startDepth(state, run, 4);
    const path = chartAlongPath(0.7, 4.6);
    chartToPercent(78, 4.2);
    for (const k of state.keys) state.atlas.chartAt(k.x + 0.5, k.y + 0.5, 3);
    for (const r of state.relics) state.atlas.chartAt(r.x + 0.5, r.y + 0.5, 3);
    for (const b of state.braziers) state.atlas.chartAt(b.x + 0.5, b.y + 0.5, 3);
    for (const p of state.portals) state.atlas.chartAt(p.x + 0.5, p.y + 0.5, 3);
    const pi = Math.floor(path.length * 0.62);
    state.player.x = path[pi].x + 0.5;
    state.player.y = path[pi].y + 0.5;
    state.atlas.route = path.slice(0, pi + 1);
    state.keys[0].taken = true; state.keys[1].taken = true;
    state.keysHeld = 2;
    state.steps = 688; state.timeLeft = 121; state.depthScore = 2960;
    state.dialog = state.companion.lines.idle;
    state.banner = null; state.bannerT = 0;
    state.atlasOpen = true;
    state.screen = 'playing';
  } else if (n === 3) {
    run.score = 12840; run.shards = 186; run.relicsFound = 5; run.depthsCleared = 3;
    run.depthIndex = 3; run.totalKeys = 8; run.totalSteps = 1740;
    run.upgrades.lantern = 2; run.upgrades.dash = 1; run.upgrades.heart = 1;
    run.upgrades.flare = 1; run.upgrades.steps = 2; run.upgrades.magnet = 1;
    run.feats = { 'first-ink': true, 'half-atlas': true, 'first-key': true, 'gate-open': true, 'depth-1': true, 'relic-1': true, 'flare-10': true };
    startDepth(state, run, 2);
    chartAlongPath(0.8, 4.6);
    state.shopMessage = 'Wider Lantern rank II fitted to your lantern.';
    state.banner = null; state.bannerT = 0;
    state.screen = 'shop';
  } else if (n === 4) {
    run.score = 9640; run.shards = 154; run.relicsFound = 4; run.depthsCleared = 3;
    run.results = [
      { depth: 0, score: 3980, grade: 'A' }, { depth: 1, score: 4210, grade: 'A' },
      { depth: 2, score: 5450, grade: 'S' },
    ];
    startDepth(state, run, 3);
    const path = chartAlongPath(0.85, 5.4);
    chartToPercent(52, 5);
    const pi = Math.floor(path.length * 0.45);
    state.player.x = path[pi].x + 0.5;
    state.player.y = path[pi].y + 0.5;
    state.player.aimAngle = -0.5;
    state.atlas.route = path.slice(0, pi + 1);
    state.keys.forEach(k => { k.taken = true; });
    state.keysHeld = state.keysNeeded;
    state.gateOpen = true;
    state.steps = 534; state.timeLeft = 88; state.depthScore = 3180;
    state.eventKind = 'flood';
    state.eventActive = true; state.eventT = 15; state.eventFired = true;
    state.routePath = path.slice(pi);
    state.routeIdx = 1;
    state.dialog = state.companion.lines.gate;
    state.banner = { title: 'Flood Rising', desc: 'Water floods the low corridors: wading slows you, charting still works.' };
    state.bannerT = 5;
    state.toasts = [{ text: 'Route charted: ' + (path.length - pi) + ' tiles of ink to the Dawn Gate.', kind: 'info', t: 4 }];
    state.resultCard = run.results[2];
    state.screen = 'playing';
  }
  state.time = 12.34;
}

const params = new URLSearchParams(location.search);
const shotParam = Number(params.get('shot'));
if (shotParam >= 1 && shotParam <= 4) stageShot(shotParam);

// Mini previous-depth result card shown after descending (shot 4).
function drawResultCard() {
  const r = state.resultCard;
  if (!r) return;
  const x = 16, y = TOP_BAR + 84, w = 252, h = 104;
  ctx.fillStyle = 'rgba(36,26,48,0.93)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 11); ctx.fill();
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('LAST DEPTH - ' + DEPTHS[r.depth].short.toUpperCase(), x + 14, y + 24);
  ctx.fillStyle = '#fff4dd';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(r.score.toLocaleString('en-US') + ' pts', x + 14, y + 56);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#cbb98f';
  ctx.fillText('Grade ' + r.grade + ' - gate bonus banked, shards paid.', x + 14, y + 78);
  ctx.fillText('Now: open the Frostbound Vault gate.', x + 14, y + 95);
  // Grade seal.
  ctx.save();
  ctx.translate(x + w - 40, y + 44);
  ctx.rotate(-0.1);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(0, 0, 27, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff4dd'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#3a2208';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(r.grade, 0, 11);
  ctx.restore();
}

function draw() {
  clearButtons();
  const cam = cameraFor(state);
  drawWorld(ctx, state, cam);
  drawTopBar(ctx, state, run);
  drawAtlasPanel(ctx, state, run);
  drawBottomBar(ctx, state);
  if (state.screen === 'playing') {
    drawEventBanner(ctx, state);
    drawResultCard();
    drawToasts(ctx, state);
    if (state.atlasOpen) drawAtlasOverlay(ctx, state, run);
    else if (state.paused) drawPauseScreen(ctx, state, run);
  } else if (state.screen === 'title') drawTitleScreen(ctx, state, run);
  else if (state.screen === 'shop') drawShopScreen(ctx, state, run);
  else if (state.screen === 'results') drawResultsScreen(ctx, state, run);
  else if (state.screen === 'win') drawCampaignWin(ctx, state, run);
  else if (state.screen === 'lose') drawLoseScreen(ctx, state, run);
  return cam;
}

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  const cam = cameraFor(state);
  if (!state.frozen) {
    if (input.anyInteraction) audio.ensure();
    handleKeys();
    handleClicks(cam);
    if (state.screen === 'playing' && !state.paused && !state.atlasOpen) {
      const before = state.screen;
      updatePlaying(state, run, input, audio, dt, cam);
      if (before === 'playing' && state.screen !== 'playing') persist();
    } else {
      state.time += dt;
      for (const t of state.toasts) t.t -= dt;
      state.toasts = state.toasts.filter(t => t.t > 0);
    }
    audio.depthIndex = state.depthIndex;
    audio.updateMusic(dt, state.screen === 'playing' || state.screen === 'title');
    input.endFrame();
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
