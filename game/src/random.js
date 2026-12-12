// random.js — seeded randomness so a run is reproducible from its seed.
// A mulberry32 generator: tiny, fast, and good enough for shuffling a deck.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let state = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
  if (state === 0) state = 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    // Pick n distinct items, optionally weighted by weightOf(item).
    sample(arr, n, weightOf) {
      const pool = arr.slice();
      const out = [];
      while (out.length < n && pool.length > 0) {
        let total = 0;
        const weights = pool.map((item) => {
          const w = weightOf ? Math.max(0.01, weightOf(item)) : 1;
          total += w;
          return w;
        });
        let roll = next() * total;
        let idx = 0;
        while (idx < pool.length - 1 && roll > weights[idx]) {
          roll -= weights[idx];
          idx++;
        }
        out.push(pool.splice(idx, 1)[0]);
      }
      return out;
    },
  };
}
