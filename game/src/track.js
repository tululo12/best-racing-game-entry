// The circuit: 876 segments of 200 units, built from named sections so the
// lap has a shape a player remembers — the start straight under the gantry,
// the Serenade Sweep's long right, a left hairpin that rewards braking
// early, the esses, a blind crest, and the run home. Curves and hills ease
// in and out; roadside sprites (trees, lamps, braking boards, banners) are
// placed by the seeded generator, so one seed always builds one circuit.
//
// Segment 1 carries the chequered finish line and segment 2 the gantry over
// it: the line the lap counter counts and the banner the results screen
// frames. Sprite kinds: 'tree', 'pine', 'lamp', 'rock', 'sign', 'banner',
// 'gantry'. A sprite's offset is in road half-widths from the centre line.

import { SEG_LEN, SEGMENTS, TRACK_LENGTH } from './config.js';
import { clamp, easeInOut, intRange, pick, range } from './rng.js';

export const FINISH_SEGMENT = 1;
export const GANTRY_SEGMENT = 2;

/** Sections as [segments, curve, hill]: curve eases 0->curve->0, hill is the section's climb. */
const SECTIONS = [
  [52, 0, 0],        // start straight
  [76, 1.6, 260],    // Serenade Sweep, opening right
  [62, 2.4, 120],    // the Sweep tightens
  [44, 0, -180],     // short chute
  [68, -3.1, -60],   // the Hairpin: brake early or run wide
  [52, -1.2, 200],   // hairpin exit, climbing
  [48, 1.8, 90],     // esses, right
  [48, -1.9, -140],  // esses, left
  [42, 0.8, 420],    // the Crest: blind over the top
  [56, -0.9, -380],  // falling away
  [64, 2.0, 60],     // Carousel right
  [48, 0, 0],        // back straight
  [56, -2.2, 150],   // the Elbow, left
  [48, 1.1, -90],    // gentle right onto the home run
  [40, 0, 0],        // home straight approach
  [42, -1.4, 40],    // last kink
  [30, 0, 0],        // run to the line
];

const SPRITE_KINDS = ['tree', 'tree', 'pine', 'pine', 'lamp', 'rock', 'sign', 'banner'];

function buildSegments(random) {
  const segments = [];
  let y = 0;
  const push = (curve, dy) => {
    const index = segments.length;
    segments.push({
      index,
      curve,
      y1: y,
      y2: y + dy,
      z1: index * SEG_LEN,
      z2: (index + 1) * SEG_LEN,
      sprites: [],
      colour: Math.floor(index / 3) % 2,
    });
    y += dy;
  };
  for (const [count, curve, hill] of SECTIONS) {
    const third = Math.max(1, Math.floor(count / 3));
    for (let i = 0; i < count; i += 1) {
      let c;
      if (i < third) c = curve * easeInOut(i / third);
      else if (i >= count - third) c = curve * easeInOut((count - 1 - i) / third);
      else c = curve;
      const dy = (hill / count) * (i < count / 2 ? easeInOut(i / (count / 2)) * 2 : easeInOut((count - i) / (count / 2)) * 2);
      push(c, dy);
    }
  }
  // Top up or trim to the exact lap length, then settle the last climb so
  // the loop closes at the start line's height.
  while (segments.length < SEGMENTS) push(0, 0);
  segments.length = SEGMENTS;
  const settle = -y / 24;
  for (let i = SEGMENTS - 24; i < SEGMENTS; i += 1) {
    segments[i].y1 += settle * (i - (SEGMENTS - 24));
    segments[i].y2 += settle * (i - (SEGMENTS - 24) + 1);
  }
  return segments;
}

function dressRoadside(segments, random) {
  for (let i = 6; i < SEGMENTS; i += 1) {
    const seg = segments[i];
    if (i % 7 === 0) {
      seg.sprites.push({ kind: 'lamp', offset: -1.7, scale: 1 });
      seg.sprites.push({ kind: 'lamp', offset: 1.7, scale: 1 });
    }
    if (random() < 0.55) {
      const side = random() < 0.5 ? -1 : 1;
      seg.sprites.push({
        kind: pick(random, SPRITE_KINDS),
        offset: side * range(random, 1.9, 3.4),
        scale: range(random, 0.8, 1.5),
      });
    }
    if (random() < 0.22) {
      const side = random() < 0.5 ? -1 : 1;
      seg.sprites.push({
        kind: pick(random, ['tree', 'pine', 'rock']),
        offset: side * range(random, 3.6, 5.2),
        scale: range(random, 1.1, 1.9),
      });
    }
  }
  // Braking boards before the two corners that punish a late brake.
  const boards = [196, 204, 212, 620, 628, 636];
  for (const at of boards) {
    segments[at % SEGMENTS].sprites.push({ kind: 'sign', offset: 1.55, scale: 1.15 });
  }
  // The finish furniture: line on segment 1, gantry over segment 2.
  segments[GANTRY_SEGMENT].sprites.push({ kind: 'gantry', offset: 0, scale: 1 });
  segments[0].sprites.push({ kind: 'banner', offset: -2.1, scale: 1.2 });
  segments[3].sprites.push({ kind: 'banner', offset: 2.1, scale: 1.2 });
  segments[4].sprites.push({ kind: 'sign', offset: -1.55, scale: 1.1 });
}

/** Build the circuit for a seed: segments, length, and the lookups the race and renderer use. */
export function createTrack(random) {
  const segments = buildSegments(random);
  dressRoadside(segments, random);
  return {
    segments,
    trackLength: TRACK_LENGTH,
    segmentLength: SEG_LEN,
    /** The segment under a track position z (any real number; wraps). */
    segmentAt(z) {
      const wrapped = ((z % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
      return segments[Math.floor(wrapped / SEG_LEN) % SEGMENTS];
    },
    /** Curve strength a little ahead of z, for steering feel and the autopilot. */
    curveAhead(z, aheadSegments = 6) {
      return this.segmentAt(z + aheadSegments * SEG_LEN).curve;
    },
    /** Road height at z, interpolated inside its segment. */
    heightAt(z) {
      const seg = this.segmentAt(z);
      const t = clamp((z - seg.z1) / SEG_LEN, 0, 1);
      return seg.y1 + (seg.y2 - seg.y1) * t;
    },
  };
}

/** A starting-grid slot: two columns behind the line, player last-but-one row. */
export function gridSlot(index) {
  const row = Math.floor(index / 2);
  const col = index % 2 === 0 ? -0.45 : 0.45;
  return { offset: col, back: 300 + row * 420 };
}
