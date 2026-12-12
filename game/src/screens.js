// Full screens drawn over the live world: title with save slots,
// atlas overlay, between-depths upgrade shop, per-depth results with
// score graph, campaign win, bell-expired lose screen and pause.

import { VIEW_W, VIEW_H, TOP_BAR, UI, fmtTime, fmtScore, clamp, gradeFor, hexAlpha } from './config.js';
import { DEPTHS, RELICS } from './depths.js';
import { UPGRADES, upgradeCost } from './upgrades.js';
import { FEATS, featCount } from './feats.js';
import { panel, drawButton, drawAtlasMap, drawCompanionPortrait, drawJourneyStrip, wrapText, drawHeartIcon } from './render-hud.js';
import { drawSunKeyIcon, drawRelicShape, drawLantern } from './render-world.js';
import { companionForDepth } from './companions.js';
import { slotSummary } from './save.js';

function dimWorld(ctx, alpha) {
  ctx.fillStyle = 'rgba(16,10,28,' + (alpha || 0.62) + ')';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawTitleScreen(ctx, state, run) {
  dimWorld(ctx, 0.45);
  const x = 250, y = 66, w = 780, h = 588;
  panel(ctx, x, y, w, h, 'rgba(36,26,48,0.96)', UI.gold);
  ctx.textAlign = 'center';
  drawLantern(ctx, VIEW_W / 2 - 252, y + 74, state.time);
  drawLantern(ctx, VIEW_W / 2 + 252, y + 74, state.time + 2);
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERCHART', VIEW_W / 2, y + 92);
  ctx.fillStyle = UI.text;
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText('Your lantern charts the maze. Ink eight depths, gather the Sun Keys,', VIEW_W / 2, y + 124);
  ctx.fillText('and open every Dawn Gate before the bell runs out.', VIEW_W / 2, y + 147);
  // Inventory strip: the whole campaign at a glance.
  const inv = ['8 named depths', '6 companions', '12 relics', '9 lantern upgrades', '5 shifting events', '18 feats'];
  ctx.font = 'bold 13.5px Georgia, serif';
  let ix = VIEW_W / 2 - 348;
  for (const item of inv) {
    const iw = ctx.measureText(item).width + 22;
    ctx.fillStyle = 'rgba(255,217,77,0.14)';
    ctx.beginPath(); ctx.roundRect(ix, y + 164, iw, 28, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,77,0.55)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#ffe98a';
    ctx.fillText(item, ix + iw / 2, y + 183);
    ix += iw + 9;
  }
  // Journey preview with depth names.
  drawJourneyStrip(ctx, state, run, x + 60, y + 226, w - 120);
  ctx.fillStyle = '#cbb98f';
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText('Mossgate Crypt - Flooded Archive - Ember Foundry - Frostbound Vault - Thorn Conservatory - Sandglass Observatory - Crystal Hollow - Dawnspire Crown', VIEW_W / 2, y + 292);
  // Save slots.
  ctx.fillStyle = UI.text;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText('Choose a save slot', VIEW_W / 2, y + 330);
  for (let slot = 0; slot < 3; slot++) {
    const sx = x + 52 + slot * 236, sy = y + 346, sw = 216, sh = 104;
    const summary = slotSummary(slot);
    panel(ctx, sx, sy, sw, sh, summary ? 'rgba(74,58,99,0.95)' : 'rgba(52,40,72,0.9)', summary ? UI.gold : '#6a5f7d');
    ctx.fillStyle = UI.gold;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText('Slot ' + (slot + 1), sx + sw / 2, sy + 26);
    ctx.fillStyle = UI.text;
    ctx.font = '13px Georgia, serif';
    if (summary) {
      ctx.fillText('Depth ' + (summary.depthIndex + 1) + ' - ' + DEPTHS[summary.depthIndex].name, sx + sw / 2, sy + 50);
      ctx.fillText('Score ' + fmtScore(summary.score) + ' - Relics ' + summary.relics + '/12', sx + sw / 2, sy + 70);
      ctx.fillStyle = '#cbb98f';
      ctx.fillText('Feats ' + summary.feats + '/18 - click to continue', sx + sw / 2, sy + 90);
    } else {
      ctx.fillText('Empty page', sx + sw / 2, sy + 54);
      ctx.fillStyle = '#cbb98f';
      ctx.fillText('Click to begin a new atlas', sx + sw / 2, sy + 76);
    }
    // Invisible full-card button registered through drawButton shape.
    ctx.save();
    ctx.globalAlpha = 0;
    drawButton(ctx, 'slot-' + slot, sx, sy, sw, sh, '');
    ctx.restore();
  }
  drawButton(ctx, 'new-run', VIEW_W / 2 - 150, y + 472, 300, 50, 'Begin the Descent', { primary: true, fontSize: 18 });
  ctx.fillStyle = '#cbb98f';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('WASD / arrows move - Shift dash - Space flare - click floor to chart a route - M atlas - P pause', VIEW_W / 2, y + 552);
}

// Big atlas overlay: the parchment map at full size with route ink,
// relic pins, the depth list and chart statistics.
export function drawAtlasOverlay(ctx, state, run) {
  dimWorld(ctx, 0.55);
  const x = 90, y = 44, w = 1100, h = 632;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#f7e7c0');
  grad.addColorStop(1, '#e2c892');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#8a6d3f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(138,109,63,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 10); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.ink;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('The Parchment Atlas - ' + state.depth.name, VIEW_W / 2, y + 48);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = UI.inkSoft;
  ctx.fillText('Every corridor your lantern has lit, inked for good. Charted ' + state.atlas.percent() + '% - ' +
    state.atlas.chartedCount + ' of ' + state.atlas.floorTotal + ' corridors.', VIEW_W / 2, y + 72);
  // Map area left, depth ledger right.
  const mapX = x + 36, mapY = y + 92, mapW = 700, mapH = 400;
  ctx.fillStyle = 'rgba(255,250,235,0.55)';
  ctx.beginPath(); ctx.roundRect(mapX - 6, mapY - 6, mapW + 12, mapH + 12, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(107,82,51,0.6)'; ctx.stroke();
  drawAtlasMap(ctx, state, mapX, mapY, mapW, mapH);
  const lx = x + 776, lw = 288;
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.ink;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('Depth Ledger', lx, mapY + 8);
  DEPTHS.forEach((d, i) => {
    const ry = mapY + 22 + i * 40;
    const done = i < run.depthsCleared;
    const current = i === state.depthIndex;
    ctx.fillStyle = current ? 'rgba(23,90,87,0.16)' : 'rgba(255,250,235,0.45)';
    ctx.beginPath(); ctx.roundRect(lx, ry, lw, 34, 7); ctx.fill();
    ctx.strokeStyle = current ? '#175a57' : 'rgba(107,82,51,0.4)';
    ctx.lineWidth = current ? 1.8 : 1; ctx.stroke();
    ctx.fillStyle = done ? '#b87333' : current ? '#175a57' : UI.inkSoft;
    ctx.beginPath(); ctx.arc(lx + 18, ry + 17, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff4dd';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(done ? '\u2713' : String(i + 1), lx + 18, ry + 21);
    ctx.textAlign = 'left';
    ctx.fillStyle = UI.ink;
    ctx.font = 'bold 13.5px Georgia, serif';
    ctx.fillText(d.name, lx + 38, ry + 21);
    const result = run.results[i];
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = UI.inkSoft;
    ctx.textAlign = 'right';
    ctx.fillText(result ? fmtScore(result.score) + ' (' + result.grade + ')' : current ? state.atlas.percent() + '% inked' : d.keys + ' keys', lx + lw - 10, ry + 21);
    ctx.textAlign = 'left';
  });
  // Legend row.
  const legendY = mapY + mapH + 38;
  ctx.font = 'bold 12.5px Georgia, serif';
  ctx.fillStyle = UI.ink;
  let gx = mapX;
  const legend = [['gate', 'Dawn Gate'], ['key', 'Sun Key'], ['relic', 'Relic'], ['brazier', 'Brazier'], ['portal', 'Portal'], ['route', 'Your ink route']];
  for (const [kind, label] of legend) {
    if (kind === 'gate') { ctx.fillStyle = '#ffd94d'; ctx.beginPath(); ctx.arc(gx + 8, legendY - 4, 7, 0, 7); ctx.fill(); ctx.strokeStyle = '#8a5a14'; ctx.stroke(); }
    else if (kind === 'key') drawSunKeyIcon(ctx, gx + 8, legendY - 6, 4, false);
    else if (kind === 'relic') { ctx.fillStyle = '#ff8fb3'; ctx.save(); ctx.translate(gx + 8, legendY - 4); ctx.rotate(Math.PI / 4); ctx.fillRect(-4.5, -4.5, 9, 9); ctx.restore(); }
    else if (kind === 'brazier') { ctx.fillStyle = '#ff9a3d'; ctx.beginPath(); ctx.arc(gx + 8, legendY - 4, 5.5, 0, 7); ctx.fill(); }
    else if (kind === 'portal') { ctx.strokeStyle = '#2e8f86'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(gx + 8, legendY - 4, 6, 0, 7); ctx.stroke(); }
    else { ctx.strokeStyle = 'rgba(146,64,44,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(gx, legendY - 4); ctx.lineTo(gx + 16, legendY - 4); ctx.stroke(); }
    ctx.fillStyle = UI.ink;
    ctx.fillText(label, gx + 20, legendY);
    gx += 20 + ctx.measureText(label).width + 26;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.inkSoft;
  ctx.font = 'italic 13px Georgia, serif';
  ctx.fillText('Ink is permanent: what your lantern has seen, the atlas remembers.', mapX, y + h - 34);
  drawButton(ctx, 'close-atlas', x + w - 256, y + h - 58, 220, 42, 'Close Atlas (M)', { primary: true, fontSize: 15 });
}

// Upgrade icon glyphs, drawn (never emoji): sun, bolt, quill, heart,
// compass, flare, boot, moon, magnet.
export function drawUpgradeIcon(ctx, icon, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  if (icon === 'sun') {
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
      ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, s * 0.52, 0, 7); ctx.fill();
  } else if (icon === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(s * 0.25, -s); ctx.lineTo(-s * 0.55, s * 0.15); ctx.lineTo(-s * 0.02, s * 0.15);
    ctx.lineTo(-s * 0.25, s); ctx.lineTo(s * 0.55, -s * 0.15); ctx.lineTo(s * 0.02, -s * 0.15);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'quill') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, s * 0.9);
    ctx.quadraticCurveTo(-s * 0.6, -s * 0.7, s * 0.85, -s * 0.95);
    ctx.quadraticCurveTo(s * 0.75, s * 0.35, -s * 0.35, s * 0.75);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(36,26,48,0.7)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-s * 0.7, s * 0.9); ctx.lineTo(s * 0.7, -s * 0.8); ctx.stroke();
  } else if (icon === 'heart') {
    drawHeartIcon(ctx, 0, 0, s * 0.95, true);
  } else if (icon === 'compass') {
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.92, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.78); ctx.lineTo(s * 0.3, 0); ctx.lineTo(0, s * 0.78); ctx.lineTo(-s * 0.3, 0);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'flare') {
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.75, -s * 0.1, s * 0.45, s * 0.7);
    ctx.quadraticCurveTo(s * 0.2, s, 0, s);
    ctx.quadraticCurveTo(-s * 0.2, s, -s * 0.45, s * 0.7);
    ctx.quadraticCurveTo(-s * 0.75, -s * 0.1, 0, -s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,244,221,0.9)';
    ctx.beginPath(); ctx.arc(0, s * 0.42, s * 0.3, 0, 7); ctx.fill();
  } else if (icon === 'boot') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, -s); ctx.lineTo(s * 0.2, -s); ctx.lineTo(s * 0.2, s * 0.25);
    ctx.quadraticCurveTo(s * 0.95, s * 0.45, s * 0.9, s * 0.85);
    ctx.lineTo(-s * 0.45, s * 0.85);
    ctx.closePath(); ctx.fill();
  } else if (icon === 'moon') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.9, 0, 7); ctx.fill();
    ctx.fillStyle = '#3d2f57';
    ctx.beginPath(); ctx.arc(s * 0.42, -s * 0.3, s * 0.74, 0, 7); ctx.fill();
  } else { // magnet
    ctx.lineWidth = s * 0.52;
    ctx.beginPath(); ctx.arc(0, -s * 0.1, s * 0.62, Math.PI, 0); ctx.stroke();
    ctx.lineWidth = s * 0.52;
    ctx.beginPath(); ctx.moveTo(-s * 0.62, -s * 0.1); ctx.lineTo(-s * 0.62, s * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.62, -s * 0.1); ctx.lineTo(s * 0.62, s * 0.8); ctx.stroke();
    ctx.fillStyle = '#fff4dd';
    ctx.fillRect(-s * 0.88, s * 0.55, s * 0.52, s * 0.3);
    ctx.fillRect(s * 0.36, s * 0.55, s * 0.52, s * 0.3);
  }
  ctx.restore();
}

// Between-depths shop: nine upgrade cards, companion panel, shard
// balance, run stats and the last depth's result summary.
export function drawShopScreen(ctx, state, run) {
  dimWorld(ctx, 0.58);
  const x = 70, y = 40, w = 1140, h = 640;
  panel(ctx, x, y, w, h, 'rgba(36,26,48,0.97)', UI.gold);
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 32px Georgia, serif';
  ctx.fillText('Lanternwright\u2019s Stall', x + 34, y + 52);
  ctx.fillStyle = UI.text;
  ctx.font = '14.5px Georgia, serif';
  const next = DEPTHS[Math.min(7, run.depthIndex)];
  ctx.fillText('Depth cleared. Spend ember shards before descending into ' + next.name + '.', x + 34, y + 78);
  // Shard balance pill.
  ctx.fillStyle = 'rgba(255,154,61,0.16)';
  ctx.beginPath(); ctx.roundRect(x + w - 300, y + 26, 262, 48, 12); ctx.fill();
  ctx.strokeStyle = UI.ember; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = UI.ember;
  ctx.save(); ctx.translate(x + w - 268, y + 50); ctx.rotate(0.6);
  ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 3); ctx.lineTo(0, 11); ctx.lineTo(-7, 3); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(run.shards + ' ember shards', x + w - 248, y + 57);
  // Nine cards, 3 x 3.
  const cardW = 262, cardH = 128, gap = 16;
  const gridX = x + 34, gridY = y + 102;
  UPGRADES.forEach((u, i) => {
    const cx = gridX + (i % 3) * (cardW + gap);
    const cy = gridY + Math.floor(i / 3) * (cardH + gap);
    const rank = run.upgrades[u.id] || 0;
    const cost = upgradeCost(u, rank);
    const afford = cost !== null && run.shards >= cost;
    panel(ctx, cx, cy, cardW, cardH, afford ? 'rgba(74,58,99,0.96)' : 'rgba(52,40,72,0.92)', rank >= 3 ? UI.good : afford ? UI.gold : '#6a5f7d');
    const iconBg = ctx.createRadialGradient(cx + 36, cy + 38, 3, cx + 36, cy + 38, 30);
    iconBg.addColorStop(0, 'rgba(255,217,77,0.4)');
    iconBg.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = iconBg;
    ctx.beginPath(); ctx.arc(cx + 36, cy + 38, 30, 0, 7); ctx.fill();
    drawUpgradeIcon(ctx, u.icon, cx + 36, cy + 38, 17, UI.gold);
    ctx.textAlign = 'left';
    ctx.fillStyle = UI.text;
    ctx.font = 'bold 16.5px Georgia, serif';
    ctx.fillText(u.name, cx + 72, cy + 34);
    // Rank pips.
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = r < rank ? UI.gold : 'rgba(255,244,221,0.22)';
      ctx.beginPath(); ctx.arc(cx + 76 + r * 17, cy + 52, 5.5, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#cbb98f';
    ctx.font = '11.5px Georgia, serif';
    ctx.fillText(rank >= 3 ? 'Rank III - complete' : 'Rank ' + ['0', 'I', 'II'][rank] + ' of III', cx + 132, cy + 56);
    ctx.fillStyle = '#e8dcc0';
    ctx.font = '12.5px Georgia, serif';
    wrapText(ctx, u.desc, cardW - 28).slice(0, 2).forEach((line, li) => ctx.fillText(line, cx + 14, cy + 80 + li * 15));
    if (cost === null) drawButton(ctx, 'buy-' + u.id, cx + cardW - 108, cy + cardH - 40, 94, 30, 'MAX', { disabled: true, fontSize: 13 });
    else drawButton(ctx, 'buy-' + u.id, cx + cardW - 108, cy + cardH - 40, 94, 30, cost + ' shards', { primary: afford, disabled: !afford, fontSize: 13 });
  });
  // Right column: companion + stats + last result.
  const rx = x + 880, rw = 226;
  panel(ctx, rx, gridY, rw, 196, 'rgba(74,58,99,0.9)', '#8a76c9');
  const companion = companionForDepth(run.depthIndex);
  drawCompanionPortrait(ctx, companion, rx + rw / 2, gridY + 58, 42, 'cheerful');
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.text;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(companion.name + ' joins you', rx + rw / 2, gridY + 126);
  ctx.font = 'italic 12px Georgia, serif';
  ctx.fillStyle = '#cbb98f';
  wrapText(ctx, companion.lines.start, rw - 28).slice(0, 3)
    .forEach((line, li) => ctx.fillText(line, rx + rw / 2, gridY + 146 + li * 15));
  panel(ctx, rx, gridY + 212, rw, 204, 'rgba(52,40,72,0.92)', '#6a5f7d');
  ctx.textAlign = 'left';
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('Run so far', rx + 16, gridY + 238);
  const stats = [
    ['Score', fmtScore(run.score)],
    ['Depths cleared', run.depthsCleared + ' / 8'],
    ['Relics', run.relicsFound + ' / 12'],
    ['Feats', featCount(run) + ' / 18'],
    ['Sun Keys', String(run.totalKeys)],
    ['Total steps', String(Math.floor(run.totalSteps))],
  ];
  ctx.font = '13px Georgia, serif';
  stats.forEach(([label, value], i) => {
    const sy = gridY + 264 + i * 24;
    ctx.fillStyle = '#cbb98f';
    ctx.fillText(label, rx + 16, sy);
    ctx.fillStyle = UI.text;
    ctx.textAlign = 'right';
    ctx.fillText(value, rx + rw - 16, sy);
    ctx.textAlign = 'left';
  });
  if (state.shopMessage) {
    ctx.textAlign = 'center';
    ctx.fillStyle = UI.teal;
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(state.shopMessage, x + 446, y + h - 76);
  }
  drawButton(ctx, 'descend', x + 296, y + h - 62, 300, 46, 'Descend to ' + next.short, { primary: true, fontSize: 17 });
  drawButton(ctx, 'save-quit', x + 612, y + h - 62, 180, 46, 'Save & Title', { fontSize: 15 });
}

// Per-depth results: score breakdown, grade seal and a bar graph of
// every depth cleared so far.
export function drawResultsScreen(ctx, state, run) {
  dimWorld(ctx, 0.55);
  const r = state.lastResult;
  if (!r) return;
  const x = 240, y = 64, w = 800, h = 592;
  panel(ctx, x, y, w, h, 'rgba(36,26,48,0.97)', UI.gold);
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText(DEPTHS[r.depth].name + ' - Charted!', VIEW_W / 2, y + 56);
  ctx.fillStyle = UI.text;
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('The Dawn Gate closes behind you. The atlas keeps the ink.', VIEW_W / 2, y + 82);
  // Grade seal.
  const grade = gradeFor(r.score);
  ctx.save();
  ctx.translate(x + 150, y + 196);
  ctx.rotate(-0.1);
  const seal = ctx.createRadialGradient(0, -10, 6, 0, 0, 74);
  seal.addColorStop(0, grade.color);
  seal.addColorStop(1, 'rgba(146,104,20,0.95)');
  ctx.fillStyle = seal;
  ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff4dd'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 56, 0, 7); ctx.stroke();
  ctx.fillStyle = '#3a2208';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText(grade.grade, 0, 26);
  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillText('GRADE', 0, 48);
  ctx.restore();
  // Breakdown table.
  const rows = [
    ['Gate bonus', r.breakdown.gate],
    ['Time left (' + fmtTime(r.timeLeft) + ')', r.breakdown.time],
    ['Charted ' + r.chart + '% of corridors', r.breakdown.chart],
    ['Sun Keys x ' + r.keys, r.breakdown.keys],
    ['Relics found', r.breakdown.relics],
    ['Shards + braziers', r.breakdown.misc],
    ['Steps (' + Math.floor(r.steps) + ')', -r.breakdown.steps],
    ['Depth score', r.score],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([label, value], i) => {
    const ry = y + 122 + i * 34;
    const last = i === rows.length - 1;
    if (last) {
      ctx.fillStyle = 'rgba(255,217,77,0.16)';
      ctx.beginPath(); ctx.roundRect(x + 270, ry - 22, 470, 32, 8); ctx.fill();
    }
    ctx.fillStyle = last ? UI.gold : '#e8dcc0';
    ctx.font = (last ? 'bold 18px' : '15px') + ' Georgia, serif';
    ctx.fillText(label, x + 288, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = value < 0 ? '#ff9a8a' : last ? UI.gold : UI.text;
    ctx.fillText((value < 0 ? '-' : '+') + fmtScore(Math.abs(value)), x + 724, ry);
    ctx.textAlign = 'left';
  });
  // Score graph across depths.
  const gx = x + 70, gy = y + 428, gw = w - 140, gh = 96;
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('Score by depth', gx, gy - 12);
  ctx.strokeStyle = 'rgba(255,244,221,0.3)';
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.stroke();
  const maxScore = Math.max(4000, ...run.results.map(v => v.score));
  const barW = gw / 8;
  DEPTHS.forEach((d, i) => {
    const result = run.results[i];
    const bx = gx + i * barW + 12;
    const bh = result ? Math.max(8, gh * result.score / maxScore) : 6;
    const grad = ctx.createLinearGradient(0, gy + gh - bh, 0, gy + gh);
    grad.addColorStop(0, result ? d.palette.accent : 'rgba(255,244,221,0.18)');
    grad.addColorStop(1, result ? d.palette.wallSide : 'rgba(255,244,221,0.08)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(bx, gy + gh - bh, barW - 24, bh, 5); ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = UI.text;
    ctx.font = 'bold 12px Georgia, serif';
    if (result) ctx.fillText(fmtScore(result.score), bx + (barW - 24) / 2, gy + gh - bh - 8);
    ctx.fillStyle = '#cbb98f';
    ctx.font = '10.5px Georgia, serif';
    ctx.fillText(d.short, bx + (barW - 24) / 2, gy + gh + 17);
    ctx.textAlign = 'left';
  });
  const isLast = r.depth >= 7;
  drawButton(ctx, 'results-next', VIEW_W / 2 - 160, y + h - 62, 320, 46,
    isLast ? 'See the Dawn' : 'Visit the Lanternwright', { primary: true, fontSize: 17 });
}

export function drawCampaignWin(ctx, state, run) {
  dimWorld(ctx, 0.5);
  // Dawn rays behind the panel.
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    const ray = ctx.createLinearGradient(0, 0, 560, 0);
    ray.addColorStop(0, 'rgba(255,217,77,0.28)');
    ray.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(560, -26); ctx.lineTo(560, 26);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const x = 290, y = 84, w = 700, h = 552;
  panel(ctx, x, y, w, h, 'rgba(36,26,48,0.96)', UI.gold);
  ctx.textAlign = 'center';
  drawSunKeyIcon(ctx, VIEW_W / 2, y + 76, 26, true);
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('THE ATLAS IS COMPLETE', VIEW_W / 2, y + 168);
  ctx.fillStyle = UI.text;
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Eight depths charted, every Dawn Gate opened. Morning, mapped.', VIEW_W / 2, y + 198);
  const lines = [
    ['Final score', fmtScore(run.score)],
    ['Relics', run.relicsFound + ' / 12'],
    ['Feats', featCount(run) + ' / 18'],
    ['Sun Keys gathered', String(run.totalKeys)],
    ['Total steps', String(Math.floor(run.totalSteps))],
    ['Time in the deep', fmtTime(run.totalTime)],
  ];
  ctx.font = '16px Georgia, serif';
  lines.forEach(([label, value], i) => {
    const ly = y + 244 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbb98f';
    ctx.fillText(label, x + 170, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = UI.text;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(value, x + w - 170, ly);
    ctx.font = '16px Georgia, serif';
  });
  // Relic shelf.
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText('Relics of the descent', VIEW_W / 2, y + 472);
  RELICS.forEach((relic, i) => {
    const rx = VIEW_W / 2 + (i - 5.5) * 46;
    ctx.globalAlpha = run.relicNames.includes(relic.name) ? 1 : 0.18;
    drawRelicShape(ctx, rx, y + 502, 13, relic);
  });
  ctx.globalAlpha = 1;
  drawButton(ctx, 'win-title', VIEW_W / 2 - 140, y + h - 64, 280, 46, 'Return to Title', { primary: true, fontSize: 16 });
}

export function drawLoseScreen(ctx, state, run) {
  dimWorld(ctx, 0.62);
  const x = 340, y = 130, w = 600, h = 460;
  panel(ctx, x, y, w, h, 'rgba(40,24,40,0.97)', '#ff7a6b');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff9a8a';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(state.loseReason === 'hearts' ? 'THE LANTERN GOES OUT' : 'THE BELL HAS TOLLED', VIEW_W / 2, y + 74);
  ctx.fillStyle = UI.text;
  ctx.font = 'italic 15.5px Georgia, serif';
  const msg = state.loseReason === 'hearts'
    ? 'The wardens snuffed your last heart in ' + state.depth.name + '.'
    : 'Time ran out in ' + state.depth.name + ' with the gate still sealed.';
  ctx.fillText(msg, VIEW_W / 2, y + 108);
  ctx.fillText('But the atlas keeps every corridor you inked. Chart it again, faster.', VIEW_W / 2, y + 132);
  const stats = [
    ['Charted', state.atlas.percent() + '%'],
    ['Sun Keys', state.keysHeld + ' / ' + state.keysNeeded],
    ['Steps', String(Math.floor(state.steps))],
    ['Score banked', fmtScore(run.score)],
    ['Depth', (state.depthIndex + 1) + ' of 8 - ' + state.depth.name],
  ];
  ctx.font = '16px Georgia, serif';
  stats.forEach(([label, value], i) => {
    const ly = y + 186 + i * 36;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbb98f';
    ctx.fillText(label, x + 130, ly);
    ctx.textAlign = 'right';
    ctx.fillStyle = UI.text;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(value, x + w - 130, ly);
    ctx.font = '16px Georgia, serif';
  });
  drawButton(ctx, 'retry', VIEW_W / 2 - 240, y + h - 76, 220, 48, 'Retry Depth (R)', { primary: true, fontSize: 16 });
  drawButton(ctx, 'lose-title', VIEW_W / 2 + 20, y + h - 76, 220, 48, 'Save & Title', { fontSize: 16 });
}

export function drawPauseScreen(ctx, state, run) {
  dimWorld(ctx, 0.55);
  const x = 430, y = 150, w = 420, h = 420;
  panel(ctx, x, y, w, h, 'rgba(36,26,48,0.97)', UI.gold);
  ctx.textAlign = 'center';
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 36px Georgia, serif';
  ctx.fillText('PAUSED', VIEW_W / 2, y + 64);
  ctx.fillStyle = UI.text;
  ctx.font = '14.5px Georgia, serif';
  ctx.fillText(state.depth.name + ' - charted ' + state.atlas.percent() + '% - bell ' + fmtTime(state.timeLeft), VIEW_W / 2, y + 94);
  drawButton(ctx, 'resume', VIEW_W / 2 - 130, y + 126, 260, 46, 'Resume (P)', { primary: true, fontSize: 16 });
  drawButton(ctx, 'pause-restart', VIEW_W / 2 - 130, y + 186, 260, 46, 'Restart Depth (R)', { fontSize: 16 });
  drawButton(ctx, 'pause-mute', VIEW_W / 2 - 130, y + 246, 260, 46, run.muted ? 'Unmute (N)' : 'Mute (N)', { fontSize: 16 });
  drawButton(ctx, 'pause-title', VIEW_W / 2 - 130, y + 306, 260, 46, 'Save & Title', { fontSize: 16 });
  ctx.fillStyle = '#cbb98f';
  ctx.font = '12.5px Georgia, serif';
  ctx.fillText('Feats unlocked: ' + featCount(run) + ' / 18', VIEW_W / 2, y + 388);
}
