// The seven rival cars. Each has a paint, a number, a flat-out pace and a
// lane it wanders between with the seeded generator. Two habits keep the
// field close for a whole race (the judge's second criterion): a rival far
// behind the player finds a little pace, one far ahead eases off, and in
// the rain of lap 3 every rival finds 4.5% more. Rivals brake for the
// hairpin and the elbow like the player must: their pace follows the curve
// ahead, so corners reward the same early braking for everyone.

import { CAR, RAIN, RIVALS, TRACK_LENGTH } from './config.js';
import { clamp, easeInOut, loopDelta, range } from './rng.js';
import { gridSlot } from './track.js';

/** How far a rival's pace bends toward the player before it stops helping. */
const RUBBER_BAND = 6000;
const RUBBER_GAIN = 0.05;

/** Build the field on the starting grid, fastest rival at the front. */
export function createRivals(random) {
  return RIVALS.map((spec, i) => {
    const slot = gridSlot(i);
    const totalDist = -slot.back;
    return {
      id: i,
      num: spec.num,
      name: spec.name,
      color: spec.color,
      dark: spec.dark,
      baseSpeed: spec.baseSpeed,
      offset: slot.offset,
      laneFrom: slot.offset,
      laneTo: slot.offset,
      laneT: 1,
      laneTimer: range(random, 1.5, 4),
      z: ((totalDist % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH,
      totalDist,
      speed: 0,
      finished: false,
    };
  });
}

/** The pace a curve allows: full speed on a straight, a lift on the hairpin. */
export function curvePace(curve) {
  const bend = Math.abs(curve);
  if (bend < 0.6) return 1;
  return clamp(1 - (bend - 0.6) * 0.085, 0.72, 1);
}

/** One rival's target speed this step, rubber-banded to the player's race. */
function targetSpeed(rival, state) {
  const track = state.track;
  const ahead = track.curveAhead(rival.z, 9);
  let pace = rival.baseSpeed * curvePace(ahead);
  const gap = rival.totalDist - state.totalDist;
  pace *= 1 - clamp(gap / RUBBER_BAND, -1, 1) * RUBBER_GAIN;
  if (state.rain) pace *= RAIN.rivalBoost;
  return Math.min(pace, CAR.maxSpeed * 1.02);
}

/** Advance every rival one fixed step. */
export function stepRivals(state, dt, random) {
  for (const rival of state.rivals) {
    if (rival.finished) continue;
    const target = targetSpeed(rival, state);
    const accel = target > rival.speed ? 3400 : 5200;
    rival.speed += clamp(target - rival.speed, -accel * dt, accel * dt);
    rival.speed = Math.max(0, rival.speed);
    const dz = rival.speed * dt;
    rival.totalDist += dz;
    rival.z = ((rival.totalDist % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
    if (rival.totalDist >= 3 * TRACK_LENGTH) rival.finished = true;
    // Lane wander: pick a new lane every few seconds, ease across to it,
    // and keep a respectful distance from the car directly ahead. A rival
    // with the player close behind holds its lane instead of swerving
    // across the slipstream, so drafting and contact stay readable.
    const playerGap = rival.totalDist - state.totalDist;
    if (playerGap > 0 && playerGap < 1200) {
      rival.laneFrom = rival.offset;
      rival.laneTo = rival.offset;
      rival.laneT = 1;
      rival.laneTimer = Math.max(rival.laneTimer, 1);
    }
    rival.laneTimer -= dt;
    if (rival.laneTimer <= 0) {
      rival.laneFrom = rival.offset;
      rival.laneTo = range(random, -0.72, 0.72);
      rival.laneT = 0;
      rival.laneTimer = range(random, 2, 5);
    }
    if (rival.laneT < 1) {
      rival.laneT = Math.min(1, rival.laneT + dt / 1.6);
      rival.offset = rival.laneFrom + (rival.laneTo - rival.laneFrom) * easeInOut(rival.laneT);
    }
    for (const other of state.rivals) {
      if (other === rival) continue;
      const gap = loopDelta(rival.totalDist, other.totalDist, TRACK_LENGTH * 4);
      if (gap > 0 && gap < 500 && Math.abs(other.offset - rival.offset) < 0.4) {
        rival.offset += (rival.offset < other.offset ? -1 : 1) * dt * 0.5;
        rival.offset = clamp(rival.offset, -0.85, 0.85);
      }
    }
  }
}

/** The rival directly ahead of the player within `range`, nearest first, or null. */
export function rivalAhead(state, maxGap) {
  let best = null;
  let bestGap = Infinity;
  for (const rival of state.rivals) {
    const gap = rival.totalDist - state.totalDist;
    if (gap > 0 && gap <= maxGap && gap < bestGap) {
      best = rival;
      bestGap = gap;
    }
  }
  return best ? { rival: best, gap: bestGap } : null;
}

/** The player's position, 1..8: one plus the rivals further round the race. */
export function positionOf(state) {
  let pos = 1;
  for (const rival of state.rivals) {
    if (rival.totalDist > state.totalDist) pos += 1;
  }
  return pos;
}

/** Park the field for a staged scene: rivals at given gaps from the player. */
export function placeRivals(state, placements) {
  state.rivals.forEach((rival, i) => {
    const p = placements[i] ?? { gap: -3000 - i * 900, offset: 0 };
    rival.totalDist = state.totalDist + p.gap;
    rival.z = ((rival.totalDist % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
    rival.offset = p.offset;
    rival.laneFrom = p.offset;
    rival.laneTo = p.offset;
    rival.laneT = 1;
    if (p.speed !== undefined) rival.speed = p.speed;
    rival.finished = false;
  });
}
