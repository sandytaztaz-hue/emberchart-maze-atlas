// Three save slots in localStorage. A slot holds the whole run:
// depth, score, shards, upgrades, feats, relics and per-depth results.

const PREFIX = 'emberchart-slot-';

export function freshRun(seed) {
  return {
    seed: seed || Math.floor(Math.random() * 1e9),
    depthIndex: 0,
    score: 0,
    shards: 25,
    upgrades: {},
    feats: {},
    relicNames: [],
    results: [],          // {depth, score, grade, chart, timeLeft, steps}
    totalKeys: 0,
    gatesOpened: 0,
    relicsFound: 0,
    depthsCleared: 0,
    flaresUsed: 0,
    dashes: 0,
    braziersLit: 0,
    routesWalked: 0,
    totalSteps: 0,
    totalTime: 0,
    muted: false,
  };
}

export function saveSlot(slot, run) {
  try {
    localStorage.setItem(PREFIX + slot, JSON.stringify({ run, savedAt: Date.now() }));
    return true;
  } catch (e) { return false; }
}

export function loadSlot(slot) {
  try {
    const raw = localStorage.getItem(PREFIX + slot);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && data.run ? data : null;
  } catch (e) { return null; }
}

export function clearSlot(slot) {
  try { localStorage.removeItem(PREFIX + slot); } catch (e) { /* ignore */ }
}

export function slotSummary(slot) {
  const data = loadSlot(slot);
  if (!data) return null;
  const r = data.run;
  return {
    depthIndex: r.depthIndex,
    score: r.score,
    relics: r.relicsFound,
    feats: Object.keys(r.feats || {}).length,
    savedAt: data.savedAt,
  };
}

// Merge a loaded run over a fresh one so older saves never miss fields.
export function reviveRun(saved) {
  const run = freshRun(saved && saved.seed);
  if (!saved) return run;
  for (const key of Object.keys(run)) {
    if (saved[key] !== undefined) run[key] = saved[key];
  }
  return run;
}
