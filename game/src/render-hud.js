// HUD rendering: top status bar (timer, steps, keys, relics, score),
// the parchment atlas panel that fills as you chart, companion
// portrait + dialog, journey strip, controls legend and toasts.
// Buttons register their rectangles so mouse clicks can hit them.

import { VIEW_W, VIEW_H, TOP_BAR, BOTTOM_BAR, ATLAS_W, WORLD_W, UI, fmtTime, fmtScore, clamp, hexAlpha } from './config.js';
import { atlasLayout, atlasPins } from './atlas.js';
import { DEPTHS, EVENTS } from './depths.js';
import { featCount } from './feats.js';
import { companionMood, MOOD_LABEL } from './companions.js';
import { drawSunKeyIcon, drawRelicShape } from './render-world.js';

export const buttons = [];
export function registerButton(id, x, y, w, h) {
  buttons.push({ id, x, y, w, h });
}
export function clearButtons() { buttons.length = 0; }
export function buttonAt(x, y) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

export function panel(ctx, x, y, w, h, fill, edge) {
  ctx.fillStyle = fill || UI.panel;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = edge || UI.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function drawButton(ctx, id, x, y, w, h, label, opts) {
  const o = opts || {};
  registerButton(id, x, y, w, h);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  if (o.disabled) { grad.addColorStop(0, '#4a4258'); grad.addColorStop(1, '#332c42'); }
  else if (o.primary) { grad.addColorStop(0, '#ffb347'); grad.addColorStop(1, '#e07b2a'); }
  else { grad.addColorStop(0, '#4a3a63'); grad.addColorStop(1, '#33254d'); }
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = o.disabled ? '#6a5f7d' : UI.gold;
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = o.disabled ? '#9a8fae' : (o.primary ? '#3a2208' : UI.text);
  ctx.font = 'bold ' + (o.fontSize || 15) + 'px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function statChip(ctx, x, y, label, value, color, w) {
  ctx.fillStyle = 'rgba(255,244,221,0.08)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 40, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cbb98f';
  ctx.font = 'bold 9px Georgia, serif';
  ctx.fillText(label, x + 9, y + 14);
  ctx.fillStyle = color;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(value, x + 9, y + 33);
}

export function drawHeartIcon(ctx, x, y, s, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? '#ff6b81' : 'rgba(255,244,221,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.85);
  ctx.bezierCurveTo(-s * 1.25, -s * 0.1, -s * 0.55, -s * 1.05, 0, -s * 0.4);
  ctx.bezierCurveTo(s * 0.55, -s * 1.05, s * 1.25, -s * 0.1, 0, s * 0.85);
  ctx.fill();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(-s * 0.34, -s * 0.34, s * 0.2, 0, 7); ctx.fill();
  }
  ctx.restore();
}

export function drawTopBar(ctx, state, run) {
  const grad = ctx.createLinearGradient(0, 0, 0, TOP_BAR);
  grad.addColorStop(0, '#32254d');
  grad.addColorStop(1, '#241a30');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, TOP_BAR);
  ctx.fillStyle = UI.gold;
  ctx.fillRect(0, TOP_BAR - 2, VIEW_W, 2);
  // Lantern mark + title.
  ctx.save();
  ctx.translate(26, 29);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 20);
  g.addColorStop(0, 'rgba(255,230,170,0.9)');
  g.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a3620';
  ctx.beginPath(); ctx.roundRect(-6, -10, 12, 19, 3); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.roundRect(-4, -7, 8, 13, 2); ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('EMBERCHART', 48, 27);
  ctx.fillStyle = '#cbb98f';
  ctx.font = '12px Georgia, serif';
  ctx.fillText('Depth ' + (state.depthIndex + 1) + ' of 8 - ' + state.depth.name, 49, 45);

  const urgent = state.timeLeft < 30;
  statChip(ctx, 300, 9, 'BELL TIMER', fmtTime(state.timeLeft), urgent ? '#ff7a6b' : UI.text, 96);
  // Timer bar under the chip value.
  ctx.fillStyle = 'rgba(255,244,221,0.15)';
  ctx.fillRect(309, 44, 78, 3);
  ctx.fillStyle = urgent ? '#ff7a6b' : UI.teal;
  ctx.fillRect(309, 44, 78 * clamp(state.timeLeft / state.depth.bell, 0, 1), 3);
  statChip(ctx, 404, 9, 'STEPS', String(Math.floor(state.steps)), UI.text, 78);
  statChip(ctx, 490, 9, 'SCORE', fmtScore(run.score + state.depthScore), UI.gold, 104);
  // Sun Keys.
  ctx.fillStyle = 'rgba(255,244,221,0.08)';
  ctx.beginPath(); ctx.roundRect(602, 9, 118, 40, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.35)'; ctx.stroke();
  ctx.fillStyle = '#cbb98f'; ctx.font = 'bold 9px Georgia, serif';
  ctx.fillText('SUN KEYS', 611, 23);
  for (let i = 0; i < state.keysNeeded; i++) {
    ctx.globalAlpha = i < state.keysHeld ? 1 : 0.28;
    drawSunKeyIcon(ctx, 622 + i * 24, 34, 4.6, i < state.keysHeld);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = state.gateOpen ? UI.good : '#cbb98f';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(state.gateOpen ? 'OPEN' : state.keysHeld + '/' + state.keysNeeded, 714, 38);
  ctx.textAlign = 'left';
  statChip(ctx, 728, 9, 'RELICS', run.relicsFound + '/12', UI.rose, 76);
  statChip(ctx, 812, 9, 'SHARDS', String(run.shards), UI.ember, 76);
  // Hearts + flares.
  for (let i = 0; i < state.player.maxHearts; i++) {
    drawHeartIcon(ctx, 908 + i * 21, 24, 8, i < state.player.hearts);
  }
  ctx.fillStyle = '#cbb98f'; ctx.font = 'bold 9px Georgia, serif';
  ctx.fillText('FLARES', 900, 47);
  for (let i = 0; i < state.flareMax; i++) {
    ctx.fillStyle = i < state.flares ? '#ffd94d' : 'rgba(255,244,221,0.2)';
    ctx.beginPath(); ctx.arc(946 + i * 15, 43, 5, 0, 7); ctx.fill();
  }
  drawButton(ctx, 'pause', 1036, 11, 66, 36, state.paused ? 'Resume' : 'Pause', { fontSize: 13 });
  drawButton(ctx, 'mute', 1110, 11, 66, 36, run.muted ? 'Unmute' : 'Mute', { fontSize: 13 });
  drawButton(ctx, 'atlas', 1184, 11, 82, 36, 'Atlas (M)', { fontSize: 13 });
}

// The parchment atlas panel: inked corridors, pins, player marker,
// chart percentage, companion portrait and dialog, journey progress.
export function drawAtlasPanel(ctx, state, run) {
  const x = WORLD_W, y = TOP_BAR, w = ATLAS_W, h = VIEW_H - TOP_BAR - BOTTOM_BAR;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#f7e7c0');
  grad.addColorStop(0.55, UI.parchment);
  grad.addColorStop(1, UI.parchmentDark);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#8a6d3f'; ctx.lineWidth = 3;
  ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  ctx.strokeStyle = 'rgba(138,109,63,0.5)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 9, y + 9, w - 18, h - 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.ink;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('PARCHMENT ATLAS', x + w / 2, y + 30);
  ctx.font = 'italic 11.5px Georgia, serif';
  ctx.fillStyle = UI.inkSoft;
  ctx.fillText(state.depth.name + ' - inked by lantern light', x + w / 2, y + 47);

  const mapX = x + 18, mapY = y + 58, mapW = w - 36, mapH = 214;
  ctx.fillStyle = 'rgba(255,250,235,0.55)';
  ctx.beginPath(); ctx.roundRect(mapX - 5, mapY - 5, mapW + 10, mapH + 10, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(107,82,51,0.6)'; ctx.stroke();
  drawAtlasMap(ctx, state, mapX, mapY, mapW, mapH);

  const pct = state.atlas.percent();
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.ink;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('Charted ' + pct + '%', mapX, mapY + mapH + 30);
  ctx.font = '11.5px Georgia, serif';
  ctx.fillStyle = UI.inkSoft;
  ctx.fillText(state.atlas.chartedCount + ' of ' + state.atlas.floorTotal + ' corridors inked', mapX + 108, mapY + mapH + 30);
  // Chart progress bar with a quill tip.
  const barY = mapY + mapH + 38;
  ctx.fillStyle = 'rgba(107,82,51,0.25)';
  ctx.beginPath(); ctx.roundRect(mapX, barY, mapW, 11, 5); ctx.fill();
  const fillGrad = ctx.createLinearGradient(mapX, 0, mapX + mapW, 0);
  fillGrad.addColorStop(0, '#b87333');
  fillGrad.addColorStop(1, '#e8a33d');
  ctx.fillStyle = fillGrad;
  ctx.beginPath(); ctx.roundRect(mapX, barY, Math.max(11, mapW * pct / 100), 11, 5); ctx.fill();

  drawCompanionCard(ctx, state, x + 18, barY + 24, w - 36, 118);
  drawMarginNotes(ctx, state, run, x + 18, barY + 152, w - 36, 78);
  drawJourneyStrip(ctx, state, run, x + 18, y + h - 58, w - 36);
}

export function drawAtlasMap(ctx, state, x, y, w, h) {
  const layout = atlasLayout(state.maze, x, y, w, h);
  const { ox, oy, cell } = layout;
  // Uncharted parchment stays blank; charted floor inks in sepia,
  // charted walls as hatched blocks, so the map visibly fills.
  for (let ty = 0; ty < state.maze.h; ty++) {
    for (let tx = 0; tx < state.maze.w; tx++) {
      const idx = ty * state.maze.w + tx;
      const charted = state.atlas.charted[idx];
      if (!charted) continue;
      const px = ox + tx * cell, py = oy + ty * cell;
      if (state.maze.tiles[idx] === 0) {
        ctx.fillStyle = (tx + ty) % 2 ? '#e9d3a0' : '#f0dcb2';
        ctx.fillRect(px, py, cell + 0.6, cell + 0.6);
      } else {
        ctx.fillStyle = '#7a5c38';
        ctx.fillRect(px, py, cell + 0.6, cell + 0.6);
        ctx.fillStyle = 'rgba(243,226,184,0.35)';
        ctx.fillRect(px, py, cell + 0.6, Math.max(1, cell * 0.32));
      }
    }
  }
  // Ink route breadcrumb.
  if (state.atlas.route.length > 1) {
    ctx.strokeStyle = 'rgba(146,64,44,0.85)';
    ctx.lineWidth = Math.max(1.6, cell * 0.34);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    state.atlas.route.forEach((t, i) => {
      const px = ox + (t.x + 0.5) * cell, py = oy + (t.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  // Pins: keys, relics, braziers, portals, gate sun.
  for (const pin of atlasPins(state)) {
    const px = ox + (pin.x + 0.5) * cell, py = oy + (pin.y + 0.5) * cell;
    if (pin.kind === 'gate') {
      const pulse = 1 + Math.sin(state.time * 4) * 0.15;
      ctx.fillStyle = state.gateOpen ? '#ffb347' : '#ffd94d';
      ctx.strokeStyle = '#8a5a14'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(px, py, Math.max(6, cell * 0.85) * pulse, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#c9962e';
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + state.time * 0.6;
        ctx.beginPath();
        ctx.moveTo(px + Math.cos(a) * cell * 0.95, py + Math.sin(a) * cell * 0.95);
        ctx.lineTo(px + Math.cos(a) * cell * 1.35, py + Math.sin(a) * cell * 1.35);
        ctx.stroke();
      }
    } else if (pin.kind === 'key') {
      drawSunKeyIcon(ctx, px, py - 2, Math.max(3.2, cell * 0.42), false);
    } else if (pin.kind === 'relic') {
      ctx.fillStyle = '#ff8fb3';
      ctx.save(); ctx.translate(px, py); ctx.rotate(Math.PI / 4);
      const s = Math.max(3.4, cell * 0.42);
      ctx.fillRect(-s / 1.4, -s / 1.4, s * 1.42, s * 1.42);
      ctx.restore();
    } else if (pin.kind === 'brazier') {
      ctx.fillStyle = '#ff9a3d';
      ctx.beginPath(); ctx.arc(px, py, Math.max(3, cell * 0.4), 0, 7); ctx.fill();
      ctx.fillStyle = '#fff0c0';
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.4, cell * 0.18), 0, 7); ctx.fill();
    } else if (pin.kind === 'portal') {
      ctx.strokeStyle = '#2e8f86'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px, py, Math.max(3.6, cell * 0.46), 0, 7); ctx.stroke();
    }
  }
  // Player marker with lantern ring.
  const px = ox + state.player.x * cell, py = oy + state.player.y * cell;
  ctx.strokeStyle = 'rgba(232,163,61,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(px, py, state.lanternRadius * cell, 0, 7); ctx.stroke();
  ctx.fillStyle = '#175a57';
  ctx.beginPath(); ctx.arc(px, py, Math.max(4, cell * 0.52), 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff4dd'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(px, py, Math.max(1.8, cell * 0.22), 0, 7); ctx.fill();
  // Compass rose in the corner.
  drawCompassRose(ctx, x + w - 24, y + 24, 17);
}

export function drawCompassRose(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(107,82,51,0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    ctx.fillStyle = i === 0 ? '#b8402e' : '#6b5233';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + 0.42) * r * 0.34, Math.sin(a + 0.42) * r * 0.34);
    ctx.lineTo(Math.cos(a - 0.42) * r * 0.34, Math.sin(a - 0.42) * r * 0.34);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#3a2a18';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r - 3);
  ctx.restore();
}

// Companion portrait: drawn face with per-companion hair/hat style and
// a mood-driven expression, plus their current dialog line.
export function drawCompanionPortrait(ctx, companion, x, y, r, mood) {
  ctx.save();
  ctx.translate(x, y);
  const bg = ctx.createRadialGradient(0, -r * 0.3, r * 0.2, 0, 0, r * 1.25);
  bg.addColorStop(0, '#fff7e0');
  bg.addColorStop(1, '#e2c892');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a6d3f'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r - 1.5, 0, 7); ctx.clip();
  // Shoulders / cloth.
  ctx.fillStyle = companion.cloth;
  ctx.beginPath();
  ctx.ellipse(0, r * 1.05, r * 0.85, r * 0.62, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,217,77,0.85)';
  ctx.beginPath(); ctx.arc(0, r * 0.62, r * 0.13, 0, 7); ctx.fill();
  // Face.
  ctx.fillStyle = companion.skin;
  ctx.beginPath(); ctx.ellipse(0, -r * 0.08, r * 0.52, r * 0.62, 0, 0, 7); ctx.fill();
  // Hair / headwear by style.
  ctx.fillStyle = companion.hair;
  const style = companion.style;
  if (style === 'cap') {
    ctx.beginPath(); ctx.ellipse(0, -r * 0.52, r * 0.58, r * 0.34, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(-r * 0.62, -r * 0.56, r * 1.24, r * 0.13);
  } else if (style === 'veil' || style === 'hood') {
    ctx.beginPath(); ctx.ellipse(0, -r * 0.12, r * 0.72, r * 0.82, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    ctx.fillRect(-r * 0.72, -r * 0.2, r * 0.2, r * 0.85);
    ctx.fillRect(r * 0.52, -r * 0.2, r * 0.2, r * 0.85);
  } else if (style === 'band') {
    ctx.fillRect(-r * 0.56, -r * 0.62, r * 1.12, r * 0.24);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(0, -r * 0.5, r * 0.1, 0, 7); ctx.fill();
  } else if (style === 'leaf') {
    ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r * 0.6, r * 0.3, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#7fe08a';
    for (let i = -2; i <= 2; i++) {
      ctx.save(); ctx.translate(i * r * 0.24, -r * 0.66); ctx.rotate(i * 0.4);
      ctx.beginPath(); ctx.ellipse(0, -r * 0.14, r * 0.11, r * 0.22, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
  } else { // hat
    ctx.beginPath(); ctx.ellipse(0, -r * 0.5, r * 0.78, r * 0.2, 0, 0, 7); ctx.fill();
    ctx.fillRect(-r * 0.44, -r * 0.98, r * 0.88, r * 0.52);
    ctx.fillStyle = '#ffd94d'; ctx.fillRect(-r * 0.44, -r * 0.58, r * 0.88, r * 0.1);
  }
  // Eyes + brows + mouth by mood.
  const eyeY = -r * 0.14, eyeDX = r * 0.21;
  ctx.fillStyle = '#2c2118';
  const eyeR = mood === 'alarmed' ? r * 0.085 : r * 0.062;
  ctx.beginPath(); ctx.arc(-eyeDX, eyeY, eyeR, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(eyeDX, eyeY, eyeR, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = Math.max(1.6, r * 0.045); ctx.lineCap = 'round';
  const browLift = mood === 'alarmed' || mood === 'delighted' ? -r * 0.06 : 0;
  ctx.beginPath(); ctx.moveTo(-eyeDX - r * 0.12, eyeY - r * 0.17 + browLift); ctx.lineTo(-eyeDX + r * 0.12, eyeY - r * 0.2 + browLift); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(eyeDX - r * 0.12, eyeY - r * 0.2 + browLift); ctx.lineTo(eyeDX + r * 0.12, eyeY - r * 0.17 + browLift); ctx.stroke();
  ctx.strokeStyle = '#8a4a33'; ctx.lineWidth = Math.max(1.8, r * 0.055);
  ctx.beginPath();
  if (mood === 'delighted' || mood === 'cheerful') ctx.arc(0, r * 0.14, r * 0.2, 0.2, Math.PI - 0.2);
  else if (mood === 'worried' || mood === 'alarmed') ctx.arc(0, r * 0.42, r * 0.17, Math.PI + 0.35, -0.35);
  else { ctx.moveTo(-r * 0.14, r * 0.24); ctx.lineTo(r * 0.14, r * 0.24); }
  ctx.stroke();
  // Cheeks.
  ctx.fillStyle = 'rgba(255,140,140,0.4)';
  ctx.beginPath(); ctx.arc(-r * 0.36, r * 0.1, r * 0.11, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.36, r * 0.1, r * 0.11, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
}

export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawCompanionCard(ctx, state, x, y, w, h) {
  ctx.fillStyle = 'rgba(255,250,235,0.6)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(107,82,51,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  const mood = companionMood(state);
  drawCompanionPortrait(ctx, state.companion, x + 42, y + 46, 34, mood);
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.ink;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(state.companion.name, x + 86, y + 30);
  ctx.font = 'italic 11.5px Georgia, serif';
  ctx.fillStyle = UI.inkSoft;
  ctx.fillText(state.companion.role + ' - ' + MOOD_LABEL[mood], x + 86, y + 47);
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = UI.ink;
  const lines = wrapText(ctx, '\u201C' + state.dialog + '\u201D', w - 96).slice(0, 3);
  lines.forEach((line, i) => ctx.fillText(line, x + 86, y + 68 + i * 16));
}

export function drawJourneyStrip(ctx, state, run, x, y, w) {
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.ink;
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText('JOURNEY TO DAWN', x, y - 6);
  const step = w / 8;
  ctx.strokeStyle = 'rgba(107,82,51,0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + step / 2, y + 14);
  ctx.lineTo(x + w - step / 2, y + 14);
  ctx.stroke();
  DEPTHS.forEach((d, i) => {
    const cx = x + step * i + step / 2;
    const done = i < run.depthsCleared;
    const current = i === state.depthIndex;
    ctx.fillStyle = done ? '#e8a33d' : current ? '#175a57' : 'rgba(255,250,235,0.8)';
    ctx.beginPath(); ctx.arc(cx, y + 14, current ? 13 : 10.5, 0, 7); ctx.fill();
    ctx.strokeStyle = current ? '#ffd94d' : '#8a6d3f';
    ctx.lineWidth = current ? 2.6 : 1.4; ctx.stroke();
    ctx.fillStyle = done || current ? '#fff4dd' : UI.inkSoft;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(done ? '\u2713' : String(i + 1), cx, y + 18);
    ctx.fillStyle = UI.inkSoft;
    ctx.font = '8.6px Georgia, serif';
    const tiny = ['Moss', 'Arch', 'Found', 'Frost', 'Thorn', 'Sand', 'Cryst', 'Dawn'][i];
    ctx.fillText(tiny, cx, y + 38);
  });
  ctx.textAlign = 'left';
}

export function drawBottomBar(ctx, state) {
  const y = VIEW_H - BOTTOM_BAR;
  const grad = ctx.createLinearGradient(0, y, 0, VIEW_H);
  grad.addColorStop(0, '#2c2140');
  grad.addColorStop(1, '#1d1529');
  ctx.fillStyle = grad;
  ctx.fillRect(0, y, VIEW_W, BOTTOM_BAR);
  ctx.fillStyle = UI.gold;
  ctx.fillRect(0, y, VIEW_W, 2);
  const items = [
    ['WASD', 'Move'], ['Shift', 'Dash'], ['Space', 'Flare'], ['E', 'Gate'],
    ['Click', 'Chart route'], ['Mouse', 'Aim lantern'], ['M', 'Atlas'],
    ['P', 'Pause'], ['R', 'Restart'], ['N', 'Mute'],
  ];
  let x = 16;
  ctx.textAlign = 'left';
  for (const [key, label] of items) {
    ctx.font = 'bold 11.5px Georgia, serif';
    const kw = ctx.measureText(key).width + 12;
    ctx.fillStyle = 'rgba(255,244,221,0.12)';
    ctx.beginPath(); ctx.roundRect(x, y + 12, kw, 24, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,77,0.45)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = UI.gold;
    ctx.textAlign = 'center';
    ctx.fillText(key, x + kw / 2, y + 28);
    x += kw + 6;
    ctx.fillStyle = '#e8dcc0';
    ctx.font = '12.5px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y + 28);
    x += ctx.measureText(label).width + 18;
  }
  // Objective reminder at the right end.
  ctx.textAlign = 'right';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = state.gateOpen ? UI.good : UI.gold;
  const objective = state.gateOpen
    ? 'Reach the Dawn Gate!'
    : 'Find ' + (state.keysNeeded - state.keysHeld) + ' more Sun Key' + (state.keysNeeded - state.keysHeld === 1 ? '' : 's');
  ctx.fillText(objective, VIEW_W - 16, y + 29);
  ctx.textAlign = 'left';
}

// Event banner across the top of the world view.
export function drawEventBanner(ctx, state) {
  if (!state.banner || state.bannerT <= 0) return;
  const alpha = clamp(state.bannerT, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  const w = 560, x = (WORLD_W - w) / 2, y = TOP_BAR + 14;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, 'rgba(90,46,110,0.92)');
  grad.addColorStop(0.5, 'rgba(146,64,44,0.94)');
  grad.addColorStop(1, 'rgba(90,46,110,0.92)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x, y, w, 52, 12); ctx.fill();
  ctx.strokeStyle = UI.gold; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText(state.banner.title, WORLD_W / 2, y + 23);
  ctx.fillStyle = UI.text;
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText(state.banner.desc, WORLD_W / 2, y + 41);
  ctx.restore();
}

// Toasts stack at the lower-left of the world view.
export function drawToasts(ctx, state) {
  let y = VIEW_H - BOTTOM_BAR - 16;
  ctx.textAlign = 'left';
  for (let i = state.toasts.length - 1; i >= 0; i--) {
    const toast = state.toasts[i];
    const alpha = clamp(toast.t, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 13.5px Georgia, serif';
    const w = Math.min(430, ctx.measureText(toast.text).width + 34);
    const grad = ctx.createLinearGradient(14, y - 34, 14 + w, y - 34);
    grad.addColorStop(0, toast.kind === 'feat' ? 'rgba(146,104,20,0.95)' : 'rgba(36,26,48,0.92)');
    grad.addColorStop(1, toast.kind === 'feat' ? 'rgba(90,64,16,0.95)' : 'rgba(58,42,84,0.92)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(14, y - 34, w, 34, 9); ctx.fill();
    ctx.strokeStyle = toast.kind === 'feat' ? UI.gold : 'rgba(255,217,77,0.55)';
    ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = toast.kind === 'feat' ? '#ffe98a' : UI.text;
    ctx.fillText(toast.text, 30, y - 12);
    ctx.restore();
    y -= 42;
  }
}

// Margin notes under the companion: objective, shifting event,
// relics hidden in this depth and feat progress, in atlas ink.
export function drawMarginNotes(ctx, state, run, x, y, w, h) {
  ctx.fillStyle = 'rgba(255,250,235,0.6)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(107,82,51,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.ink;
  ctx.font = 'bold 12.5px Georgia, serif';
  ctx.fillText('MARGIN NOTES', x + 12, y + 20);
  ctx.font = '12.5px Georgia, serif';
  const objective = state.gateOpen
    ? 'Objective: reach the Dawn Gate (sun beacon).'
    : 'Objective: ' + state.keysHeld + '/' + state.keysNeeded + ' Sun Keys, then the Dawn Gate.';
  ctx.fillText(objective, x + 12, y + 39);
  const ev = EVENTS[state.eventKind];
  ctx.fillText('Shifting event: ' + ev.name + (state.eventActive ? ' (active)' : ''), x + 12, y + 56);
  const foundHere = state.relics.filter(r => r.taken).length;
  ctx.fillStyle = UI.inkSoft;
  ctx.font = 'italic 11.5px Georgia, serif';
  ctx.fillText('Relics here: ' + foundHere + ' of ' + state.relics.length + ' found - Feats ' + featCount(run) + '/18', x + 12, y + 72);
}
