// rng.js — a tiny seeded random source so battles can be replayed exactly.
// Normal play seeds from the clock; screenshot scenes seed with a fixed number.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  // mulberry32: fast, decent spread, identical on every machine.
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollPercent(rng) {
  return Math.floor(rng() * 100);
}

export function pickFrom(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

// Deterministic per-tile hash, used for terrain speckles that never flicker.
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
