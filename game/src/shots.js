// The screenshot scenes behind ?shot=cover|draft|storm|finish (with
// &seed=1). Each one stages a real race moment at exact, repeatable values
// — the same speed, draft charge, gaps and clock on every capture — and
// freezes the simulation there, so the frame is what that moment of the
// game looks like and the same seed always gives the same frame:
//
//   cover   the title over a live lap-2 demo: P4/8, 224 km/h, DRAFT 68%
//           charging behind rival #7, the slipstream ribbon flowing.
//   draft   the payoff: BOOST lit, "P2 — OVERTAKE!" up, 265 km/h, warm sky.
//   storm   lap 3 in the rain: the FINAL LAP banner, spray, DRAFT 84%.
//   finish  VICTORY under the gantry: P1 — 0:51.8, best lap, overtakes,
//           top speed, the chequered line under the car.
//
// Animation phases read a fixed animT, so two captures are pixel-identical.

import { SEG_LEN, TRACK_LENGTH } from './config.js';

/** The fixed animation clock every staged scene paints with. */
const SHOT_ANIM_T = 12.34;

function placePlayer(state, segment, totalDist, x, speed) {
  state.player.z = segment * SEG_LEN + 40;
  state.player.x = x;
  state.player.speed = speed;
  state.player.steerVis = 0;
  state.totalDist = totalDist;
}

function stageCover(race) {
  const s = race.state;
  race.reset(true);
  s.screen = 'title';
  s.demo = true;
  s.animT = SHOT_ANIM_T;
  s.lap = 2;
  s.time = 31.4;
  s.lapStartTime = 13.5;
  s.bestLap = 17.2;
  s.overtakes = 2;
  placePlayer(s, 120, TRACK_LENGTH + 120 * SEG_LEN + 40, 0.02, 9882);
  race.placeRivals(s, [
    { gap: 3900, offset: 0.5, speed: 10200 },
    { gap: 2400, offset: -0.4, speed: 10050 },
    { gap: -1500, offset: 0.3, speed: 9900 },
    { gap: -2600, offset: -0.5, speed: 9750 },
    { gap: -3800, offset: 0.1, speed: 9600 },
    { gap: 980, offset: 0.05, speed: 9850 },
    { gap: -5200, offset: -0.2, speed: 9450 },
  ]);
  s.position = 4;
  s.prevPosition = 4;
  s.draft = 68;
  s.drafting = true;
  s.turbulence = false;
  s.draftRival = s.rivals[5];
  s.boost = 0;
  s.rain = false;
  s.topSpeedKmh = 268;
}

function stageDraft(race) {
  const s = race.state;
  race.reset(false);
  s.screen = 'race';
  s.demo = false;
  s.animT = SHOT_ANIM_T;
  s.lap = 2;
  s.time = 34.2;
  s.lapStartTime = 16.1;
  s.bestLap = 17.4;
  s.overtakes = 4;
  placePlayer(s, 368, TRACK_LENGTH + 368 * SEG_LEN + 40, -0.3, 11691);
  race.placeRivals(s, [
    { gap: 980, offset: 0.15, speed: 9900 },
    { gap: 2600, offset: -0.45, speed: 10100 },
    { gap: -900, offset: 0.35, speed: 10000 },
    { gap: -2100, offset: -0.3, speed: 9850 },
    { gap: -3300, offset: 0.15, speed: 9700 },
    { gap: -4600, offset: -0.55, speed: 9550 },
    { gap: -6000, offset: 0.4, speed: 9400 },
  ]);
  s.position = 2;
  s.prevPosition = 2;
  s.draft = 100;
  s.drafting = true;
  s.turbulence = false;
  s.draftRival = s.rivals[0];
  s.boost = 1.7;
  s.rain = false;
  s.topSpeedKmh = 291;
  race.addPopup('P2 — OVERTAKE!', 76, '#7bf1a8', 1.6);
}

function stageStorm(race) {
  const s = race.state;
  race.reset(false);
  s.screen = 'race';
  s.demo = false;
  s.animT = SHOT_ANIM_T;
  s.lap = 3;
  s.time = 38.9;
  s.lapStartTime = 36.4;
  s.bestLap = 16.9;
  s.lapTimes = [19.1, 17.3];
  s.overtakes = 5;
  placePlayer(s, 200, 2 * TRACK_LENGTH + 200 * SEG_LEN + 40, 0.05, 9662);
  race.placeRivals(s, [
    { gap: 1050, offset: 0.08, speed: 10150 },
    { gap: 2300, offset: -0.5, speed: 10400 },
    { gap: -1100, offset: 0.4, speed: 10100 },
    { gap: -2400, offset: -0.35, speed: 9950 },
    { gap: -3700, offset: 0.2, speed: 9800 },
    { gap: -5000, offset: -0.15, speed: 9650 },
    { gap: -6400, offset: 0.5, speed: 9500 },
  ]);
  s.position = 3;
  s.prevPosition = 3;
  s.draft = 84;
  s.drafting = true;
  s.turbulence = false;
  s.draftRival = s.rivals[0];
  s.boost = 0;
  s.rain = true;
  s.topSpeedKmh = 304;
  race.setBanner('FINAL LAP — RAIN!', 62, 2.4);
}

function stageFinish(race) {
  const s = race.state;
  race.reset(false);
  s.demo = false;
  s.animT = SHOT_ANIM_T;
  s.lap = 3;
  s.time = 51.8;
  s.lapStartTime = 35.4;
  s.bestLap = 16.9;
  s.lapTimes = [19.3, 16.9, 15.6];
  s.overtakes = 7;
  // Just past the line: the gantry overhead, chequers under the car.
  s.player.z = SEG_LEN * 0.4;
  s.player.x = 0;
  s.player.speed = 5400;
  s.player.steerVis = 0;
  s.totalDist = 3 * TRACK_LENGTH + SEG_LEN * 0.4;
  race.placeRivals(s, [
    { gap: -900, offset: 0.4, speed: 9200 },
    { gap: -1700, offset: -0.4, speed: 9100 },
    { gap: -2600, offset: 0.15, speed: 9000 },
    { gap: -3600, offset: -0.2, speed: 8900 },
    { gap: -4700, offset: 0.5, speed: 8800 },
    { gap: -5900, offset: -0.5, speed: 8700 },
    { gap: -7200, offset: 0.05, speed: 8600 },
  ]);
  s.position = 1;
  s.prevPosition = 1;
  s.draft = 0;
  s.drafting = false;
  s.draftRival = null;
  s.boost = 0;
  s.rain = false;
  s.topSpeedKmh = 312;
  s.screen = 'results';
  s.result = { kind: 'victory', position: 1, time: 51.8, bestLap: 16.9, overtakes: 7, topSpeedKmh: 312 };
}

/** Stage the named scene (cover is the fallback) and return its best-time display value. */
export function stageShot(name, race) {
  if (name === 'draft') stageDraft(race);
  else if (name === 'storm') stageStorm(race);
  else if (name === 'finish') stageFinish(race);
  else stageCover(race);
  return 0;
}

/** The four staged scenes, in contact-sheet order. */
export const SHOT_NAMES = ['cover', 'draft', 'storm', 'finish'];
