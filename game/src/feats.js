// Eighteen feats. Each watches the run and unlocks with a toast and
// score the moment its condition first holds. Checked centrally so
// no gameplay code needs to know feat names.

export const FEATS = [
  { id: 'first-ink', name: 'First Ink', desc: 'Chart 25% of a depth.' },
  { id: 'half-atlas', name: 'Half the Atlas', desc: 'Chart 50% of a depth.' },
  { id: 'full-atlas', name: 'The Whole Picture', desc: 'Chart 90% of a depth.' },
  { id: 'first-key', name: 'Key to Morning', desc: 'Take your first Sun Key.' },
  { id: 'gate-open', name: 'Dawn, Unlocked', desc: 'Open a Dawn Gate.' },
  { id: 'depth-1', name: 'Below Mossgate', desc: 'Clear the first depth.' },
  { id: 'depth-4', name: 'Halfway to Dawn', desc: 'Clear four depths.' },
  { id: 'campaign', name: 'Cartographer of Dawn', desc: 'Clear all eight depths.' },
  { id: 'relic-1', name: 'Relic Hunter', desc: 'Find a relic.' },
  { id: 'relic-6', name: 'Relic Archivist', desc: 'Find six relics.' },
  { id: 'relic-12', name: 'The Complete Collection', desc: 'Find all twelve relics.' },
  { id: 'untouched', name: 'Untouched', desc: 'Clear a depth without being caught.' },
  { id: 'swift', name: 'Beat the Bell', desc: 'Clear a depth with 60s to spare.' },
  { id: 'flare-10', name: 'Flare Artist', desc: 'Use ten lantern flares.' },
  { id: 'dash-25', name: 'Ember Streak', desc: 'Dash twenty-five times.' },
  { id: 'shards-200', name: 'Shard Baron', desc: 'Hold 200 ember shards at once.' },
  { id: 'brazier-5', name: 'Keeper of Flames', desc: 'Light five braziers.' },
  { id: 'route-10', name: 'Route Planner', desc: 'Walk ten clicked routes.' },
];

export function freshFeats() { return {}; }

// Returns newly unlocked feat objects; caller shows toasts + score.
export function checkFeats(run, state, event) {
  const unlocked = [];
  const chartPct = state && state.atlas ? state.atlas.percent() : 0;
  const conditions = {
    'first-ink': chartPct >= 25,
    'half-atlas': chartPct >= 50,
    'full-atlas': chartPct >= 90,
    'first-key': run.totalKeys >= 1,
    'gate-open': run.gatesOpened >= 1,
    'depth-1': run.depthsCleared >= 1,
    'depth-4': run.depthsCleared >= 4,
    'campaign': run.depthsCleared >= 8,
    'relic-1': run.relicsFound >= 1,
    'relic-6': run.relicsFound >= 6,
    'relic-12': run.relicsFound >= 12,
    'untouched': event === 'depth-cleared' && state && state.catches === 0,
    'swift': event === 'depth-cleared' && state && state.timeLeft >= 60,
    'flare-10': run.flaresUsed >= 10,
    'dash-25': run.dashes >= 25,
    'shards-200': run.shards >= 200,
    'brazier-5': run.braziersLit >= 5,
    'route-10': run.routesWalked >= 10,
  };
  for (const feat of FEATS) {
    if (!run.feats[feat.id] && conditions[feat.id]) {
      run.feats[feat.id] = true;
      unlocked.push(feat);
    }
  }
  return unlocked;
}

export function featCount(run) {
  return FEATS.filter(f => run.feats[f.id]).length;
}

// Feats still locked, for the pause / results summaries.
export function lockedFeats(run) {
  return FEATS.filter(f => !run.feats[f.id]);
}
