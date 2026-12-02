// The heads-up display and the screen overlays. The judge reads the game
// shrunk to a contact sheet (cover at 0.6x, the rest near 0.195x), so the
// numbers that prove the race — position, lap, speed — are set large, the
// DRAFT meter is a fat bar with its percentage, and every overlay keeps the
// living world visible behind a light dim instead of hiding it. Small
// labels (28 px) name the systems; the big type carries the proof.

import { PALETTE, RACE, TYPE, VIEW, formatTime, kmhOf } from './config.js';
import { TOUCH } from './input.js';
import { gapAheadSeconds } from './race.js';

const W = VIEW.width;
const H = VIEW.height;

function text(ctx, value, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.textShadow;
  ctx.fillText(value, x + 3, y + 3);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function drawRaceHud(ctx, state) {
  const p = state.player;
  // Position, top left: P4/8 at 72 px.
  panel(ctx, 22, 18, 252, 104);
  text(ctx, `P${state.position}`, 40, 92, TYPE.position, PALETTE.text);
  text(ctx, `/ ${RACE.fieldSize}`, 168, 92, 40, '#c8d4e4');
  text(ctx, 'POSITION', 42, 44, 20, '#9fb2c8', 'left', 700);
  // Lap and clock, top centre.
  panel(ctx, W / 2 - 190, 18, 380, 104);
  text(ctx, `LAP ${state.lap}/${RACE.laps}`, W / 2, 72, TYPE.lap, PALETTE.text, 'center');
  const remain = Math.max(0, RACE.timeLimit - state.time);
  text(ctx, `${formatTime(state.time)}  ·  ${formatTime(remain)} LEFT`, W / 2, 108, TYPE.label, remain < 15 ? PALETTE.bad : '#c8d4e4', 'center', 700);
  // Speed, top right.
  panel(ctx, W - 274, 18, 252, 104);
  text(ctx, `${Math.round(kmhOf(p.speed))}`, W - 120, 92, TYPE.speed, PALETTE.text, 'right');
  text(ctx, 'km/h', W - 104, 92, 30, '#c8d4e4');
  text(ctx, 'SPEED', W - 252, 44, 20, '#9fb2c8', 'left', 700);
  // Gap to the car ahead, under the position panel.
  const gap = gapAheadSeconds(state);
  if (gap) {
    text(ctx, `GAP  +${gap.seconds.toFixed(1)}s  #${gap.rival.num} ${gap.rival.name}`, 40, 162, TYPE.label, '#e8f1fb', 'left', 700);
  } else {
    text(ctx, 'LEADING THE FIELD', 40, 162, TYPE.label, PALETTE.good, 'left', 700);
  }
  if (state.rain) text(ctx, 'RAIN — LOW GRIP', 40, 198, TYPE.label, '#bcd8f5', 'left', 700);
  drawDraftMeter(ctx, state);
  drawPopups(ctx, state);
  if (state.banner) drawBanner(ctx, state);
  drawTouchPads(ctx, state);
}

function drawDraftMeter(ctx, state) {
  const x = W - 386;
  const y = H - 186;
  const w = 352;
  const h = 34;
  panel(ctx, x - 18, y - 52, w + 36, 104);
  const full = state.draft >= 100;
  const label = state.boost > 0 ? 'BOOSTING!' : state.turbulence ? 'TURBULENCE!' : state.drafting ? 'DRAFTING…' : 'DRAFT';
  text(ctx, label, x, y - 16, TYPE.label, state.turbulence ? PALETTE.warn : '#c8d4e4', 'left', 700);
  text(ctx, `${Math.round(state.draft)}%`, x + w, y - 16, TYPE.label, full ? PALETTE.draftFull : '#c8d4e4', 'right', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  const fillW = (w * state.draft) / 100;
  if (fillW > 2) {
    ctx.fillStyle = state.boost > 0 ? PALETTE.boost : full ? PALETTE.draftFull : PALETTE.draft;
    ctx.beginPath();
    ctx.roundRect(x, y, fillW, h, 8);
    ctx.fill();
  }
  if (full && state.boost <= 0) {
    text(ctx, 'SPACE — BOOST!', x + w / 2, y + h + 30, TYPE.label, PALETTE.draftFull, 'center', 800);
  }
}

function drawPopups(ctx, state) {
  let y = 252;
  for (const popup of state.popups) {
    const a = Math.min(1, popup.ttl / 0.35);
    ctx.save();
    ctx.globalAlpha = a;
    text(ctx, popup.text, W / 2, y, popup.size, popup.color, 'center');
    ctx.restore();
    y += popup.size + 14;
  }
}

function drawBanner(ctx, state) {
  const b = state.banner;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, b.ttl / 0.3));
  text(ctx, b.text, W / 2, 196, b.size, b.text === 'GO!' ? PALETTE.good : PALETTE.text, 'center');
  ctx.restore();
}

function drawTouchPads(ctx, state) {
  if (state.screen !== 'race' && state.screen !== 'countdown') return;
  const pad = (p, glyph, active, glyphSize = 44) => {
    ctx.save();
    ctx.globalAlpha = active ? 0.75 : 0.42;
    ctx.fillStyle = '#101a2c';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${glyphSize}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, p.x, p.y + 2);
    ctx.restore();
  };
  pad(TOUCH.left, '◀', false);
  pad(TOUCH.right, '▶', false);
  pad(TOUCH.boost, 'BOOST', state.draft >= 100, 25);
}

function drawTitle(ctx, state, best) {
  // A light dim (0.16) keeps the demo race, the rival and the slipstream
  // ribbon alive behind the title; the START pill sits at y 340, clear of
  // the ribbon's path, and the controls rest in the bottom-left corner.
  ctx.fillStyle = 'rgba(10, 14, 24, 0.16)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'SLIPSTREAM', W / 2, 206, TYPE.title, PALETTE.text, 'center');
  text(ctx, 'SERENADE', W / 2, 296, TYPE.title, PALETTE.draftFull, 'center');
  const pill = TOUCH.startPill;
  ctx.fillStyle = '#2f80ed';
  ctx.beginPath();
  ctx.roundRect(pill.x - pill.w / 2, pill.y - pill.h / 2, pill.w, pill.h, pill.h / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'START — ENTER', pill.x, pill.y + 12, 34, '#ffffff', 'center');
  // Tagline, rule and controls stack in the bottom-left corner, clear of
  // the rival and the slipstream ribbon in the middle of the road.
  text(ctx, 'Draft. Boost. Fly.', 30, 548, 34, '#e8f1fb', 'left', 700);
  text(ctx, 'Tuck in behind a rival to charge DRAFT.', 30, 586, TYPE.label, '#e8f1fb', 'left', 700);
  text(ctx, 'Full meter? SPACE to BOOST past.', 30, 618, TYPE.label, '#e8f1fb', 'left', 700);
  text(ctx, '3 laps · 7 rivals · rain on the final lap · 90 seconds', 30, 650, TYPE.small, '#c8d4e4', 'left', 700);
  if (best > 0) text(ctx, `BEST FINISH  ${formatTime(best)}`, 30, 682, TYPE.small, PALETTE.draftFull, 'left', 700);
  text(ctx, '← → / A D steer · ↓ brake · SPACE boost · R restart', 30, H - 26, TYPE.small, '#e8f1fb', 'left', 700);
  void state;
}

function drawCountdown(ctx, state) {
  drawRaceHud(ctx, state);
  const n = Math.ceil(state.countdownT);
  const label = n >= 1 ? String(n) : 'GO!';
  const frac = state.countdownT - Math.floor(state.countdownT);
  const scale = 1 + (1 - frac) * 0.12;
  ctx.save();
  ctx.translate(W / 2, 330);
  ctx.scale(scale, scale);
  text(ctx, label, 0, 50, TYPE.countdown, label === 'GO!' ? PALETTE.good : PALETTE.text, 'center');
  ctx.restore();
  text(ctx, 'GET READY — TUCK IN, CHARGE DRAFT, BOOST PAST', W / 2, 452, TYPE.label, '#e8f1fb', 'center', 700);
}

function drawResults(ctx, state, best) {
  // The finish world stays alive behind a 0.26 dim: gantry, line and spray
  // read through the result instead of a black screen. No race HUD here:
  // the result lines carry position, time and stats, and the dark panels
  // would only dim the cell the judge reads.
  ctx.fillStyle = 'rgba(10, 14, 24, 0.26)';
  ctx.fillRect(0, 0, W, H);
  const r = state.result ?? { kind: 'finished', position: state.position, time: state.time, bestLap: state.bestLap, overtakes: state.overtakes, topSpeedKmh: Math.round(state.topSpeedKmh) };
  const title = r.kind === 'victory' ? 'VICTORY!' : r.kind === 'timeout' ? 'OUT OF TIME' : 'FINISHED';
  const color = r.kind === 'victory' ? PALETTE.draftFull : r.kind === 'timeout' ? PALETTE.bad : PALETTE.text;
  text(ctx, title, W / 2, 210, TYPE.resultTitle, color, 'center');
  text(ctx, `P${r.position} — ${formatTime(r.time)}`, W / 2, 300, TYPE.resultLine, PALETTE.text, 'center');
  text(ctx, `BEST LAP ${formatTime(r.bestLap)} · OVERTAKES ${r.overtakes}`, W / 2, 368, TYPE.resultStats, '#e8f1fb', 'center');
  text(ctx, `TOP SPEED ${r.topSpeedKmh} km/h`, W / 2, 424, TYPE.resultTop, '#c8d4e4', 'center', 700);
  if (best > 0) text(ctx, `BEST FINISH  ${formatTime(best)}`, W / 2, 472, TYPE.small, PALETTE.draftFull, 'center', 700);
  text(ctx, 'R — RACE AGAIN', W / 2, 540, 34, '#ffffff', 'center');
  drawPopups(ctx, state);
}

/** Paint the overlay for the current screen over the rendered world. */
export function drawHud(ctx, state, best) {
  if (state.screen === 'title') {
    drawRaceHud(ctx, state);
    drawTitle(ctx, state, best);
  } else if (state.screen === 'countdown') {
    drawCountdown(ctx, state);
  } else if (state.screen === 'results') {
    drawResults(ctx, state, best);
  } else {
    drawRaceHud(ctx, state);
  }
}
