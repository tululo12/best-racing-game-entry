// Generator acak ber-seed (mulberry32) — deterministik untuk trek & partikel.
'use strict';

SS.makeRng = function (seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Pembantu rentang di atas rng dasar.
SS.rngRange = function (rng, lo, hi) {
  return lo + rng() * (hi - lo);
};

SS.rngInt = function (rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
};

SS.rngPick = function (rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
};

// Acak urutan salinan array (Fisher-Yates) tanpa mengubah aslinya.
SS.rngShuffle = function (rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
  }
  return out;
};

// Seed tampilan per frame: partikel hujan/spray identik pada frame yang sama.
SS.frameRng = function (seed, frame) {
  return SS.makeRng((seed * 2654435761 + frame * 40503) >>> 0);
};

