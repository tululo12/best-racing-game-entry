// A small seeded random number generator (mulberry32): the same seed gives
// the same track, the same rival wander and the same rain, which is what
// makes the screenshot scenes repeatable frame for frame.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random float in [lo, hi). */
export function range(random, lo, hi) {
  return lo + random() * (hi - lo);
}

/** A random integer in [lo, hi], both ends included. */
export function intRange(random, lo, hi) {
  return lo + Math.floor(random() * (hi - lo + 1));
}

/** One item of a list, chosen by the generator. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length) % list.length];
}

/** Clamp a number into [lo, hi]. */
export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

/** Linear interpolation from a to b by t in [0, 1]. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Ease-in-out over t in [0, 1], for road sections and rival lane changes. */
export function easeInOut(t) {
  return t * t * (3 - 2 * t);
}

/** The shortest signed distance from a to b on a loop of the given length. */
export function loopDelta(a, b, length) {
  let d = (b - a) % length;
  if (d > length / 2) d -= length;
  if (d < -length / 2) d += length;
  return d;
}
