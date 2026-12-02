// Boot and the one loop: input is read every frame, the race advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Enter or a tap starts the countdown from
// the title; R restarts instantly from anywhere; Space spends a full DRAFT
// meter on boost. The best finishing time is kept in this browser.
//
// ?seed=N fixes the circuit and the field. ?shot=cover|draft|storm|finish
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot. ?sim=1 runs the
// autopilot through a whole race synchronously and reports the result on
// window.__simResult, for balance checks. window.__raceState exposes the
// live state to playtests.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './rng.js';
import { ACTION_BOOST, ACTION_CONFIRM, ACTION_RESTART, createInput } from './input.js';
import { EVENT_BOOST, EVENT_CONTACT, EVENT_COUNT, EVENT_FINISH, EVENT_OVERTAKE, autopilotInput, createRace } from './race.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const sim = params.get('sim');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(createRandom(seed));
const renderer = createRenderer(canvas);
window.__raceState = race.state;

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const best = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race.state, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runSim() {
  race.reset(false);
  race.state.screen = 'race';
  race.state.demo = false;
  let steps = 0;
  const limit = 60 * 120;
  while (race.state.screen === 'race' && steps < limit) {
    race.step(STEP, autopilotInput(race.state));
    steps += 1;
  }
  const s = race.state;
  window.__simResult = {
    screen: s.screen,
    kind: s.result?.kind ?? null,
    position: s.result?.position ?? s.position,
    time: +s.time.toFixed(2),
    lapTimes: s.lapTimes.map((t) => +t.toFixed(2)),
    bestLap: +s.bestLap.toFixed(2),
    overtakes: s.overtakes,
    topSpeedKmh: Math.round(s.topSpeedKmh),
    steps,
  };
  renderer.draw(s, 0);
}

function runGame() {
  const input = createInput(canvas, { width: 1280, height: 720 });
  const audio = createAudio();
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let wasResults = false;
  let pendingBoost = false;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race.reset(false);
    accumulator = 0;
    wasResults = false;
    announce('Countdown. Three laps against seven rivals.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions) audio.unlock();
    const s = race.state;
    if (actions & ACTION_RESTART && s.screen !== 'title') startRace();
    else if (actions & ACTION_CONFIRM && (s.screen === 'title' || s.screen === 'results')) startRace();
    return actions;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (actions & ACTION_BOOST) pendingBoost = true;
    const s = race.state;
    let events = 0;
    let stepped = false;
    while (accumulator >= STEP) {
      const drive = {
        steer: input.steer(),
        brake: input.braking(),
        boost: pendingBoost,
      };
      events |= race.step(STEP, drive);
      accumulator -= STEP;
      stepped = true;
    }
    // A boost press is held until a simulation step has seen it, so a press
    // landing in a frame with no step is never dropped.
    if (stepped) pendingBoost = false;
    if (events & EVENT_BOOST) audio.boost();
    if (events & EVENT_OVERTAKE) audio.overtake();
    if (events & EVENT_CONTACT) audio.contact();
    if (events & EVENT_COUNT) audio.count(s.countdownT <= 0);
    if (events & EVENT_FINISH) {
      audio.finish(s.result?.kind === 'victory');
      announce(s.result?.kind === 'victory' ? `Victory, P${s.result.position}.` : s.result?.kind === 'timeout' ? 'Out of time.' : `Finished P${s.result?.position}.`);
    }
    if (s.screen === 'results' && !wasResults) {
      wasResults = true;
      if (s.result && s.result.kind !== 'timeout' && (best === 0 || s.result.time < best)) {
        best = s.result.time;
        saveBest(best);
      }
    }
    audio.update(s);
    renderer.draw(s, best);
  }

  announce('Slipstream Serenade. Press Enter to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else if (sim) runSim();
else runGame();
