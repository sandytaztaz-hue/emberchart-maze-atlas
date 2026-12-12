// Seeded random number generation. Every depth, event and placement
// derives from one seed so a run is reproducible and screenshots stage
// the exact same maze every time.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class Rng {
  constructor(seed) {
    this.state = (typeof seed === 'string' ? hashSeed(seed) : seed >>> 0) || 1;
  }
  next() {
    // mulberry32: small, fast, good enough for maze carving.
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(lo, hi) { return lo + this.next() * (hi - lo); }
  int(lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  chance(p) { return this.next() < p; }
  shuffle(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }
  fork(label) { return new Rng(hashSeed(this.state + ':' + label)); }
}

export function depthSeed(runSeed, depthIndex) {
  return hashSeed('emberchart:' + runSeed + ':depth:' + depthIndex);
}

// A fresh random run seed for new save slots.
export function randomRunSeed() {
  return Math.floor(Math.random() * 1e9);
}
