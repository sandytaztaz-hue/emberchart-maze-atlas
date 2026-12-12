// Six named companions who ride in the atlas margin. One guides each
// depth; their mood and dialog react to keys, wardens, gates and
// events, so the run always has a voice beside the lantern.

export const COMPANIONS = [
  {
    name: 'Pell', role: 'Moth-keeper', skin: '#f2c79b', hair: '#5a3a22', cloth: '#7a9e57', style: 'cap',
    lines: {
      start: 'Moths first, heroics second. Chart everything, Pell insists.',
      key: 'A Sun Key! The moths are doing a little parade.',
      warden: 'Warden close. Hold still, look like furniture.',
      gate: 'The Dawn Gate is open. Run like sunrise owes you money.',
      relic: 'Ooh, shiny and historically important. My favourite kind.',
      hurt: 'That looked expensive. Hearts are not moths, careful.',
      event: 'Something shifted. The moths felt it before I did.',
      idle: 'Every corridor you ink is a corridor that cannot lie to us.',
    },
  },
  {
    name: 'Sister Vey', role: 'Bell-ringer', skin: '#c98d64', hair: '#2e2a3a', cloth: '#6a5acd', style: 'veil',
    lines: {
      start: 'I rang the bell. Now the bell is timing you. Fair is fair.',
      key: 'One lock less between us and morning.',
      warden: 'A warden approaches. Breathe out, step soft.',
      gate: 'The gate sings open. Do not keep the dawn waiting.',
      relic: 'A relic. The archive will pretend it always had it.',
      hurt: 'Pain is a toll. Pay it once, not twice.',
      event: 'The deep changes its mind. Adapt, cartographer.',
      idle: 'Time is a corridor too. You are walking it well.',
    },
  },
  {
    name: 'Bram', role: 'Foundry smith', skin: '#a9714b', hair: '#1f1a17', cloth: '#b85c38', style: 'band',
    lines: {
      start: 'Mind the sparks. And the wardens. Mostly the wardens.',
      key: 'Good key. Solid teeth. I would have forged it heavier.',
      warden: 'Warden! If it grabs you, I am not reforging your hat.',
      gate: 'Gate is open! Move before it changes its mind!',
      relic: 'Ha! That belongs in a museum or my pocket. Museum, fine.',
      hurt: 'Walk it off. Braziers mend more than pride.',
      event: 'Feel that? The deep just rearranged the furniture.',
      idle: 'Shards buy upgrades. Upgrades buy mornings. Keep going.',
    },
  },
  {
    name: 'Ilo', role: 'Frost scribe', skin: '#f6dcc4', hair: '#bfe3f2', cloth: '#4a7d99', style: 'hood',
    lines: {
      start: 'I write what the ice whispers. Today it whispers: hurry.',
      key: 'A Sun Key, warm as a held breath. Noted.',
      warden: 'Warden near. Even the frost holds still.',
      gate: 'The Dawn Gate stands open. The page turns itself.',
      relic: 'A relic, perfectly preserved. History approves.',
      hurt: 'A crack in the ice, not the end of the lake.',
      event: 'The vault breathes differently now. Chart the change.',
      idle: 'Your atlas fills like frost on glass. Beautiful work.',
    },
  },
  {
    name: 'Maera', role: 'Thorn gardener', skin: '#8a5a3b', hair: '#274435', cloth: '#4c7a3f', style: 'leaf',
    lines: {
      start: 'The thorns lean to your light. Prune a path, gently.',
      key: 'Sun Key found. Even the roses turned to look.',
      warden: 'Warden in the hedges. Thorns, do your worst.',
      gate: 'The gate blooms open. Go, before it wilts shut.',
      relic: 'A relic among roots. The garden kept it safe for you.',
      hurt: 'Every gardener bleeds a little. Brazier, quickly.',
      event: 'The conservatory rearranges its moods again.',
      idle: 'A charted maze is a garden you can walk twice.',
    },
  },
  {
    name: 'Captain Rho', role: 'Sandglass navigator', skin: '#e0aa7e', hair: '#d9d9d9', cloth: '#8a6d3f', style: 'hat',
    lines: {
      start: 'Bearings set. The gate is that way, eventually, probably.',
      key: 'Sun Key secured. Log it, love it, keep moving.',
      warden: 'Warden on our stern. Evasive charting, now.',
      gate: 'Gate open, wind fair. Full sail, cartographer!',
      relic: 'Treasure! Officially a relic, unofficially treasure.',
      hurt: 'Hull breach of the heart. Patch at a brazier.',
      event: 'Currents shifted. New routes, same destination.',
      idle: 'A map half-inked is a promise half-kept. Finish it.',
    },
  },
];

export function companionForDepth(depthIndex) {
  return COMPANIONS[depthIndex % COMPANIONS.length];
}

// Mood follows the run: alarmed near wardens, delighted at the gate,
// worried on the last heart, otherwise cheerful. The portrait and the
// dialog toast both read this, so they never disagree.
export function companionMood(state) {
  if (state.gateOpen) return 'delighted';
  if (state.player.hearts <= 1) return 'worried';
  for (const w of state.wardens) {
    if (Math.hypot(w.x - state.player.x, w.y - state.player.y) < 3.2) return 'alarmed';
  }
  if (state.eventActive) return 'wary';
  return 'cheerful';
}

export const MOOD_LABEL = {
  delighted: 'delighted', worried: 'worried', alarmed: 'alarmed',
  wary: 'wary', cheerful: 'cheerful',
};
