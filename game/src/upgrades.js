// Nine lantern upgrades bought with ember shards between depths.
// Each has three ranks; effects are read through derivedStats so the
// rest of the game never hard-codes a bonus.

export const UPGRADES = [
  { id: 'lantern', name: 'Wider Lantern', icon: 'sun', base: 40, desc: '+0.7 charting radius per rank. Ink more maze per step.' },
  { id: 'dash', name: 'Ember Dash', icon: 'bolt', base: 35, desc: 'Dash recharges 30% faster per rank. Outrun the wardens.' },
  { id: 'chart', name: 'Swift Quill', icon: 'quill', base: 30, desc: 'Charting pulses reach 15% farther per rank.' },
  { id: 'heart', name: 'Second Heart', icon: 'heart', base: 60, desc: '+1 maximum heart per rank. Forgiveness, bottled.' },
  { id: 'compass', name: 'Gate Compass', icon: 'compass', base: 45, desc: 'Beacon reveals nearest Sun Key too, from rank 1.' },
  { id: 'flare', name: 'Flare Satchel', icon: 'flare', base: 35, desc: '+1 lantern flare charge per rank, refilled each depth.' },
  { id: 'steps', name: 'Light Steps', icon: 'boot', base: 30, desc: 'Move 6% faster per rank; steps cost less score.' },
  { id: 'slow', name: 'Warden Lullaby', icon: 'moon', base: 50, desc: 'Wardens move 8% slower per rank. Hum responsibly.' },
  { id: 'magnet', name: 'Key Magnet', icon: 'magnet', base: 40, desc: 'Shards and keys drift toward you from farther away.' },
];

export function upgradeCost(upgrade, ownedRank) {
  if (ownedRank >= 3) return null;
  return Math.round(upgrade.base * (1 + ownedRank * 0.9));
}

export function freshUpgrades() {
  const owned = {};
  for (const u of UPGRADES) owned[u.id] = 0;
  return owned;
}

export function derivedStats(owned) {
  const r = id => owned[id] || 0;
  return {
    lanternRadius: 4.6 + r('lantern') * 0.7,
    dashCooldown: 1.1 * Math.pow(0.7, r('dash')),
    chartReach: 1 + r('chart') * 0.15,
    maxHearts: 3 + r('heart'),
    compassKeys: r('compass') > 0,
    flareCharges: 2 + r('flare'),
    moveSpeed: 4.6 * (1 + r('steps') * 0.06),
    stepCost: Math.max(0.4, 1 - r('steps') * 0.2),
    wardenSpeedMul: Math.pow(0.92, r('slow')),
    magnetRadius: 0.55 + r('magnet') * 0.55,
  };
}

// Buy one rank if affordable; returns a message for the shop toast.
export function buyUpgrade(run, upgrade) {
  const rank = run.upgrades[upgrade.id] || 0;
  const cost = upgradeCost(upgrade, rank);
  if (cost === null) return { ok: false, message: upgrade.name + ' is already at rank III.' };
  if (run.shards < cost) return { ok: false, message: 'Need ' + cost + ' shards for ' + upgrade.name + '.' };
  run.shards -= cost;
  run.upgrades[upgrade.id] = rank + 1;
  return { ok: true, message: upgrade.name + ' rank ' + ['I', 'II', 'III'][rank] + ' fitted to your lantern.' };
}

export function totalRanks(run) {
  return UPGRADES.reduce((a, u) => a + (run.upgrades[u.id] || 0), 0);
}
