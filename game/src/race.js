// The race simulation: the player's car, the slipstream, the laps and the
// clock, advanced in fixed 1/60 s steps. The signature mechanic is the
// DRAFT: tuck in behind a rival and the meter charges; at full, Space
// spends it on a 2.3 s BOOST past flat-out pace. Sit too close and the
// turbulence shakes the car and slows the charge; touch a rival and the
// contact cuts your speed; run off the road and the grass scrubs it away.
// Lap 3 brings rain: less grip for the player, more pace for the rivals.
//
// Screens: 'title' (a demo race runs behind the title), 'countdown',
// 'race', 'results'. Results kinds: 'victory' (P1-3), 'finished' (P4-8),
// 'timeout' (the 90 s limit). The state object is exposed whole as
// window.__raceState so playtests and screenshot staging can read it.

import { CAR, CONTACT, DRAFT, RACE, RAIN, TRACK_LENGTH, kmhOf } from './config.js';
import { clamp, loopDelta } from './rng.js';
import { createTrack } from './track.js';
import { createRivals, placeRivals, positionOf, rivalAhead, stepRivals } from './rivals.js';

export const EVENT_BOOST = 1;
export const EVENT_OVERTAKE = 2;
export const EVENT_CONTACT = 4;
export const EVENT_LAP = 8;
export const EVENT_FINISH = 16;
export const EVENT_COUNT = 32;

export function createRace(random) {
  const track = createTrack(random);
  const state = {
    screen: 'title',
    track,
    time: 0,
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: 0,
    totalDist: 0,
    position: 8,
    prevPosition: 8,
    overtakes: 0,
    draft: 0,
    drafting: false,
    turbulence: false,
    draftGrace: 0,
    draftPrev: 0,
    draftRival: null,
    boost: 0,
    rain: false,
    countdownT: 0,
    countdownShown: 4,
    popups: [],
    banner: null,
    result: null,
    topSpeedKmh: 0,
    contactCd: 0,
    shake: 0,
    player: { x: 0, z: 0, speed: 0, steerVis: 0 },
    rivals: createRivals(random),
    demo: true,
    animT: 0,
  };

  function reset(toTitle) {
    // The player starts centred, a row behind the last rival, so the launch
    // is clean: the field pulls away together instead of a first-second shunt.
    state.time = 0;
    state.lap = 1;
    state.lapStartTime = 0;
    state.lapTimes = [];
    state.bestLap = 0;
    state.totalDist = -2100;
    state.position = 8;
    state.prevPosition = 8;
    state.overtakes = 0;
    state.draft = 0;
    state.drafting = false;
    state.turbulence = false;
    state.draftGrace = 0;
    state.draftPrev = 0;
    state.draftRival = null;
    state.boost = 0;
    state.rain = false;
    state.popups = [];
    state.banner = null;
    state.result = null;
    state.topSpeedKmh = 0;
    state.contactCd = 0;
    state.shake = 0;
    state.player.x = 0;
    state.player.speed = 0;
    state.player.z = ((state.totalDist % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
    state.rivals = createRivals(random);
    state.demo = toTitle;
    state.screen = toTitle ? 'title' : 'countdown';
    state.countdownT = RACE.countdownSeconds;
    state.countdownShown = 4;
  }

  function addPopup(text, size, color, seconds = 1.6) {
    state.popups.push({ text, size, color, ttl: seconds, maxTtl: seconds });
    if (state.popups.length > 3) state.popups.shift();
  }

  function setBanner(text, size = 62, seconds = 2.4) {
    state.banner = { text, size, ttl: seconds, maxTtl: seconds };
  }

  function finishRace(kind) {
    state.screen = 'results';
    state.result = {
      kind,
      position: state.position,
      time: state.time,
      bestLap: state.bestLap,
      overtakes: state.overtakes,
      topSpeedKmh: Math.round(state.topSpeedKmh),
    };
  }

  function stepPlayer(dt, input) {
    const p = state.player;
    const seg = track.segmentAt(p.z);
    const speedPct = p.speed / CAR.maxSpeed;
    const grip = state.rain ? RAIN.steerScale : 1;
    const centrifugalScale = state.rain ? RAIN.centrifugalScale : 1;
    // Steering and the curve's outward push.
    const steer = input.steer * CAR.steerRate * grip;
    p.x += steer * speedPct * dt;
    p.x -= seg.curve * CAR.centrifugal * centrifugalScale * speedPct * speedPct * dt;
    p.steerVis += (input.steer - p.steerVis) * Math.min(1, dt * 10);
    const offroad = Math.abs(p.x) > 1;
    // Speed: auto-gas toward the pace, brake against it, grass scrubbing.
    const top = state.boost > 0 ? CAR.maxSpeed * CAR.boostMultiplier : CAR.maxSpeed;
    if (input.brake) {
      p.speed -= CAR.brake * dt;
    } else {
      const accel = (state.boost > 0 ? CAR.boostAccel : CAR.accel) * (state.rain ? RAIN.accelScale : 1);
      p.speed += accel * dt * (1 - (p.speed / top) * 0.55);
    }
    p.speed -= p.speed * CAR.drag * speedPct * dt * 0.12;
    if (offroad && p.speed > CAR.offroadLimit) p.speed -= CAR.offroadDecel * dt;
    if (p.speed > top) p.speed = Math.max(top, p.speed - 6000 * dt);
    p.speed = clamp(p.speed, 0, CAR.maxSpeed * CAR.boostMultiplier);
    p.x = clamp(p.x, -2.6, 2.6);
    const dz = p.speed * dt;
    p.z = ((p.z + dz) % TRACK_LENGTH + TRACK_LENGTH) % TRACK_LENGTH;
    state.totalDist += dz;
    state.topSpeedKmh = Math.max(state.topSpeedKmh, kmhOf(p.speed));
    state.shake = state.turbulence ? 1 : offroad && p.speed > 2000 ? 0.6 : Math.max(0, state.shake - dt * 3);
    return offroad;
  }

  function stepDraft(dt, input, events) {
    const ahead = rivalAhead(state, DRAFT.range);
    const p = state.player;
    // The grace arms the moment the meter becomes full, however it got
    // there, so a Space press a few frames after the slipstream ends fires.
    if (state.draft >= 100 && state.draftPrev < 100) state.draftGrace = DRAFT.fullGraceSeconds;
    state.drafting = false;
    state.turbulence = false;
    state.draftRival = null;
    if (ahead && ahead.gap >= DRAFT.minGap && Math.abs(ahead.rival.offset - p.x) < DRAFT.laneWidth && p.speed > 3000) {
      state.drafting = true;
      state.draftRival = ahead.rival;
      state.turbulence = ahead.gap < DRAFT.turbulenceGap;
      const fill = DRAFT.fillRate * (state.turbulence ? DRAFT.turbulenceFillScale : 1);
      state.draft = clamp(state.draft + fill * dt, 0, 100);
      if (state.draft >= 100) state.draftGrace = DRAFT.fullGraceSeconds;
    } else if (state.draft >= 100 && state.draftGrace > 0) {
      // A full meter holds for a beat after the slipstream ends, so the
      // Space press that arrives a few frames later still fires the boost.
      state.draftGrace -= dt;
    } else {
      state.draft = clamp(state.draft - DRAFT.decayRate * dt, 0, 100);
    }
    if (state.boost > 0) state.boost = Math.max(0, state.boost - dt);
    if (input.boost && state.boost <= 0 && state.draft >= 100) {
      state.boost = CAR.boostSeconds;
      state.draft = 0;
      state.draftGrace = 0;
      addPopup('BOOST!', 76, '#ff9f43', 1.1);
      events.value |= EVENT_BOOST;
    }
    state.draftPrev = state.draft;
  }

  function stepContact(dt, events) {
    state.contactCd = Math.max(0, state.contactCd - dt);
    if (state.contactCd > 0) return;
    const p = state.player;
    for (const rival of state.rivals) {
      const gap = rival.totalDist - state.totalDist;
      if (gap > -40 && gap <= CONTACT.gap && Math.abs(rival.offset - p.x) < CONTACT.laneWidth && p.speed > rival.speed + 800) {
        p.speed = Math.min(p.speed, rival.speed * CONTACT.speedScale);
        p.x += (p.x < rival.offset ? -1 : 1) * CONTACT.push;
        state.contactCd = CONTACT.cooldownSeconds;
        state.shake = 1.4;
        if (!state.demo) addPopup('CONTACT!', 62, '#ff7b72', 1.2);
        events.value |= EVENT_CONTACT;
        return;
      }
    }
  }

  function stepProgress(events) {
    const lapNow = clamp(Math.floor(state.totalDist / TRACK_LENGTH) + 1, 1, RACE.laps);
    if (lapNow > state.lap) {
      const lapTime = state.time - state.lapStartTime;
      state.lapTimes.push(lapTime);
      state.bestLap = state.bestLap === 0 ? lapTime : Math.min(state.bestLap, lapTime);
      state.lapStartTime = state.time;
      state.lap = lapNow;
      events.value |= EVENT_LAP;
      if (state.lap === RACE.laps) {
        state.rain = true;
        if (!state.demo) setBanner('FINAL LAP — RAIN!');
      } else if (!state.demo) {
        setBanner(`LAP ${state.lap}`, 62, 1.8);
      }
    }
    state.position = positionOf(state);
    if (!state.demo && state.position < state.prevPosition) {
      state.overtakes += state.prevPosition - state.position;
      addPopup(`P${state.position} — OVERTAKE!`, 76, '#7bf1a8');
      events.value |= EVENT_OVERTAKE;
    }
    state.prevPosition = state.position;
    if (state.demo) {
      // The attract loop never ends: wrap the demo field to the grid.
      if (state.totalDist >= RACE.laps * TRACK_LENGTH || state.time > 75) reset(true);
      return;
    }
    if (state.totalDist >= RACE.laps * TRACK_LENGTH) {
      const lapTime = state.time - state.lapStartTime;
      state.lapTimes.push(lapTime);
      state.bestLap = state.bestLap === 0 ? lapTime : Math.min(state.bestLap, lapTime);
      finishRace(state.position <= 3 ? 'victory' : 'finished');
      events.value |= EVENT_FINISH;
    } else if (state.time >= RACE.timeLimit) {
      finishRace('timeout');
      events.value |= EVENT_FINISH;
    }
  }

  function stepTimers(dt) {
    for (const popup of state.popups) popup.ttl -= dt;
    state.popups = state.popups.filter((p) => p.ttl > 0);
    if (state.banner) {
      state.banner.ttl -= dt;
      if (state.banner.ttl <= 0) state.banner = null;
    }
  }

  function step(dt, input) {
    const events = { value: 0 };
    state.animT += dt;
    stepTimers(dt);
    if (state.screen === 'countdown') {
      state.countdownT -= dt;
      const shown = Math.ceil(state.countdownT);
      if (shown !== state.countdownShown && shown >= 0) {
        state.countdownShown = shown;
        events.value |= EVENT_COUNT;
      }
      if (state.countdownT <= 0) {
        state.screen = 'race';
        state.time = 0;
        state.lapStartTime = 0;
        state.prevPosition = state.position;
        setBanner('GO!', 96, 0.9);
      }
      return events.value;
    }
    if (state.screen === 'results') return events.value;
    // Title demo and the race share the driving model.
    const drive = state.demo ? autopilotInput(state) : input;
    stepPlayer(dt, drive);
    stepRivals(state, dt, random);
    stepDraft(dt, drive, events);
    stepContact(dt, events);
    if (!state.demo) state.time += dt;
    else state.time += dt;
    stepProgress(events);
    return events.value;
  }

  reset(true);
  return { state, step, reset, addPopup, setBanner, finishRace, placeRivals };
}

/** The demo/autopilot driver: hold the road, chase the slipstream, boost when full. */
export function autopilotInput(state) {
  const p = state.player;
  const track = state.track;
  const curve = track.curveAhead(p.z, 7);
  const ahead = rivalAhead(state, 2600);
  let target = clamp(-curve * 0.16, -0.55, 0.55);
  if (ahead && ahead.gap < 2200) target = clamp(ahead.rival.offset, -0.7, 0.7);
  const steer = clamp((target - p.x) * 2.4, -1, 1);
  const bend = Math.abs(track.curveAhead(p.z, 12));
  const brake = bend > 2.2 && p.speed > 8200;
  return { steer, brake, boost: state.draft >= 100 };
}

/** The gap to the car ahead in seconds of travel, or null when leading. */
export function gapAheadSeconds(state) {
  const ahead = rivalAhead(state, Infinity);
  if (!ahead) return null;
  const closing = Math.max(400, state.player.speed);
  return { rival: ahead.rival, gap: ahead.gap, seconds: ahead.gap / closing };
}

/** Distance to the finish in metres (one world unit is a metre on the HUD). */
export function metresToFinish(state) {
  return Math.max(0, Math.round(RACE.laps * TRACK_LENGTH - state.totalDist));
}

export { loopDelta };
