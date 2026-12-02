// The renderer: a pseudo-3D road drawn segment by segment on a 1280x720
// canvas. The sky answers the race — bright day, warm violet under boost,
// grey under rain — hills slide with the curve, and the road itself carries
// the story: red-white kerbs, a chequered finish line under a gantry,
// dashed slipstream ribbons flowing from a rival to the player while the
// draft charges, spray and 280 rain streaks on the wet final lap, boost
// flames and speed lines when the meter is spent. Cars are vector-drawn
// silhouettes told apart by paint, spoiler and number.
//
// All animation phases read state.animT (advanced by the fixed-step loop),
// never the wall clock, so a staged screenshot scene paints the same frame
// on every capture.

import { CAMERA_DEPTH, CAMERA_HEIGHT, DRAW_SEGMENTS, PALETTE, PLAYER_PAINT, ROAD_WIDTH, SEG_LEN, TRACK_LENGTH, VIEW } from './config.js';
import { clamp, lerp } from './rng.js';
import { FINISH_SEGMENT } from './track.js';
import { drawHud } from './hud.js';

const W = VIEW.width;
const H = VIEW.height;
const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;

  function project(x, y, z, camX, camY, camZ) {
    const dz = Math.max(1, z - camZ);
    const scale = CAMERA_DEPTH / dz;
    return {
      scale,
      x: W / 2 + (scale * (x - camX) * W) / 2,
      y: H / 2 - (scale * (y - camY) * H) / 2,
      w: (scale * ROAD_WIDTH * W) / 2,
    };
  }

  function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  function drawSky(state, curveShift) {
    const boost = state.boost > 0;
    const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
    if (state.rain) {
      grad.addColorStop(0, PALETTE.skyTopRain);
      grad.addColorStop(1, PALETTE.skyBottomRain);
    } else if (boost) {
      grad.addColorStop(0, PALETTE.skyTopBoost);
      grad.addColorStop(1, PALETTE.skyBottomBoost);
    } else {
      grad.addColorStop(0, PALETTE.skyTopDay);
      grad.addColorStop(1, PALETTE.skyBottomDay);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Sun (or a pale disc behind cloud in the rain), drifting with the curve.
    const sunX = W * 0.7 - curveShift * 30;
    ctx.fillStyle = state.rain ? 'rgba(230,238,246,0.5)' : PALETTE.sunDay;
    ctx.beginPath();
    ctx.arc(sunX, 108, state.rain ? 34 : 46, 0, Math.PI * 2);
    ctx.fill();
    // Cloud bands, two layers at different parallax.
    ctx.fillStyle = state.rain ? 'rgba(52,64,80,0.5)' : 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 7; i += 1) {
      const cx = ((i * 230 + 90 - curveShift * (14 + i * 3)) % (W + 260) + W + 260) % (W + 260) - 130;
      const cy = 52 + (i % 3) * 30;
      const cw = 58 + (i % 4) * 16;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, 11 + (i % 3) * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hills: far ridge then near ridge, both sliding against the curve.
    ridge(H * 0.52, 46, curveShift * 60, state.rain ? '#46604e' : PALETTE.hillFar);
    ridge(H * 0.56, 30, curveShift * 110, state.rain ? '#38503f' : PALETTE.hillNear);
  }

  function ridge(baseY, amp, shift, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= W; x += 32) {
      const y = baseY - amp * (0.55 + 0.45 * Math.sin((x + shift) * 0.006)) - amp * 0.3 * Math.sin((x + shift) * 0.017);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawFinishLine(p1, p2) {
    // Eight-by-two chequers across the road, projected like the road itself.
    const rows = 2;
    const cols = 8;
    for (let r = 0; r < rows; r += 1) {
      const yA = lerp(p1.y, p2.y, r / rows);
      const yB = lerp(p1.y, p2.y, (r + 1) / rows);
      const wA = lerp(p1.w, p2.w, r / rows);
      const wB = lerp(p1.w, p2.w, (r + 1) / rows);
      const xA = lerp(p1.x, p2.x, r / rows);
      const xB = lerp(p1.x, p2.x, (r + 1) / rows);
      for (let c = 0; c < cols; c += 1) {
        const t0 = c / cols;
        const t1 = (c + 1) / cols;
        polygon(
          xA - wA + 2 * wA * t0, yA, xA - wA + 2 * wA * t1, yA,
          xB - wB + 2 * wB * t1, yB, xB - wB + 2 * wB * t0, yB,
          (r + c) % 2 === 0 ? '#f4f6f8' : '#14181f',
        );
      }
    }
  }

  function drawGantry(p) {
    // Two pillars and a chequered banner over the road at the line, with the
    // race name on a dark strip under the chequers, sized to fit the span.
    const w = p.w * 2;
    const h = w * 0.36;
    const x = p.x - p.w;
    const y = p.y - h;
    const pillarW = Math.max(3, w * 0.045);
    ctx.fillStyle = '#2b3442';
    ctx.fillRect(x - pillarW * 0.4, y, pillarW, h);
    ctx.fillRect(x + w - pillarW * 0.6, y, pillarW, h);
    const bannerH = Math.min(h * 0.42, 175);
    const cols = 14;
    const rows = 2;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f4f6f8' : '#14181f';
        ctx.fillRect(x + (w * c) / cols, y + (bannerH * r) / rows, w / cols + 1, bannerH / rows + 1);
      }
    }
    const stripH = bannerH * 0.45;
    ctx.fillStyle = '#24344d';
    ctx.fillRect(x, y + bannerH, w, stripH);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(x, y + bannerH + stripH, w, Math.max(2, h * 0.03));
    if (w > 200 && w < 950) {
      // The name reads on approach; overhead at the line the chequers alone
      // frame the results instead of lettering behind them.
      ctx.fillStyle = '#f4f6f8';
      ctx.font = `800 ${Math.round(Math.min(stripH * 0.66, w / 17))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SLIPSTREAM SERENADE', p.x, y + bannerH + stripH / 2 + 1);
    }
  }

  function drawSprite(sprite, p, state) {
    const w = p.w * 2;
    const scale = p.scale;
    const baseX = p.x + sprite.offset * p.w;
    const baseY = p.y;
    const unit = Math.max(2, w * 0.16 * (sprite.scale ?? 1));
    ctx.save();
    switch (sprite.kind) {
      case 'gantry':
        drawGantry(p);
        break;
      case 'tree':
      case 'pine': {
        ctx.fillStyle = '#5a4030';
        ctx.fillRect(baseX - unit * 0.07, baseY - unit * 0.5, unit * 0.14, unit * 0.5);
        ctx.fillStyle = sprite.kind === 'pine' ? '#2e6b46' : '#3d8a52';
        if (sprite.kind === 'pine') {
          ctx.beginPath();
          ctx.moveTo(baseX, baseY - unit * 1.7);
          ctx.lineTo(baseX - unit * 0.42, baseY - unit * 0.4);
          ctx.lineTo(baseX + unit * 0.42, baseY - unit * 0.4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(baseX, baseY - unit * 0.95, unit * 0.5, 0, Math.PI * 2);
          ctx.arc(baseX - unit * 0.34, baseY - unit * 0.7, unit * 0.34, 0, Math.PI * 2);
          ctx.arc(baseX + unit * 0.34, baseY - unit * 0.7, unit * 0.34, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'lamp': {
        ctx.fillStyle = '#39424f';
        ctx.fillRect(baseX - unit * 0.035, baseY - unit * 1.5, unit * 0.07, unit * 1.5);
        ctx.fillStyle = state.rain ? '#ffe9a8' : '#d7dee8';
        ctx.beginPath();
        ctx.arc(baseX, baseY - unit * 1.55, unit * 0.11, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'rock': {
        ctx.fillStyle = '#7c8794';
        ctx.beginPath();
        ctx.moveTo(baseX - unit * 0.4, baseY);
        ctx.lineTo(baseX - unit * 0.18, baseY - unit * 0.34);
        ctx.lineTo(baseX + unit * 0.16, baseY - unit * 0.42);
        ctx.lineTo(baseX + unit * 0.4, baseY);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'sign': {
        ctx.fillStyle = '#39424f';
        ctx.fillRect(baseX - unit * 0.04, baseY - unit * 0.85, unit * 0.08, unit * 0.85);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(baseX - unit * 0.34, baseY - unit * 1.3, unit * 0.68, unit * 0.48);
        ctx.strokeStyle = '#14181f';
        ctx.lineWidth = Math.max(1, unit * 0.03);
        ctx.strokeRect(baseX - unit * 0.34, baseY - unit * 1.3, unit * 0.68, unit * 0.48);
        if (unit > 26) {
          ctx.fillStyle = '#14181f';
          ctx.font = `800 ${Math.round(unit * 0.3)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('▼▼▼', baseX, baseY - unit * 1.05);
        }
        break;
      }
      case 'banner': {
        ctx.fillStyle = '#39424f';
        ctx.fillRect(baseX - unit * 0.04, baseY - unit * 1.6, unit * 0.08, unit * 1.6);
        ctx.fillStyle = '#2f80ed';
        ctx.fillRect(baseX - unit * 0.5, baseY - unit * 1.65, unit, unit * 0.42);
        if (unit > 30) {
          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${Math.round(unit * 0.24)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('DRAFT!', baseX, baseY - unit * 1.43);
        }
        break;
      }
      default:
        break;
    }
    ctx.restore();
    void scale;
  }

  function drawCarShape(cx, baseY, w, paint, opts = {}) {
    // A rear-view racer silhouette: wide body, cabin, spoiler, wheels, lights.
    const h = w * 0.46;
    const lean = opts.lean ?? 0;
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.rotate(lean * 0.02);
    // Shadow.
    ctx.fillStyle = 'rgba(10,14,20,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.02, w * 0.52, h * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#14181f';
    const wheelW = w * 0.13;
    const wheelH = h * 0.34;
    ctx.fillRect(-w * 0.5, -wheelH, wheelW, wheelH);
    ctx.fillRect(w * 0.5 - wheelW, -wheelH, wheelW, wheelH);
    // Body.
    ctx.fillStyle = paint.color;
    ctx.beginPath();
    ctx.moveTo(-w * 0.48, -h * 0.12);
    ctx.lineTo(-w * 0.44, -h * 0.52);
    ctx.lineTo(-w * 0.3, -h * 0.62);
    ctx.lineTo(w * 0.3, -h * 0.62);
    ctx.lineTo(w * 0.44, -h * 0.52);
    ctx.lineTo(w * 0.48, -h * 0.12);
    ctx.closePath();
    ctx.fill();
    // Cabin glass.
    ctx.fillStyle = '#17202e';
    ctx.beginPath();
    ctx.moveTo(-w * 0.26, -h * 0.6);
    ctx.lineTo(-w * 0.19, -h * 0.88);
    ctx.lineTo(w * 0.19, -h * 0.88);
    ctx.lineTo(w * 0.26, -h * 0.6);
    ctx.closePath();
    ctx.fill();
    // Roof stripe and spoiler.
    ctx.fillStyle = paint.dark;
    ctx.fillRect(-w * 0.07, -h * 0.9, w * 0.14, h * 0.3);
    ctx.fillRect(-w * 0.5, -h * 1.02, w, h * 0.09);
    ctx.fillRect(-w * 0.42, -h * 0.93, w * 0.07, h * 0.16);
    ctx.fillRect(w * 0.35, -h * 0.93, w * 0.07, h * 0.16);
    // Rear lights and number plate.
    ctx.fillStyle = opts.braking ? '#ff5b4d' : '#c0392b';
    ctx.fillRect(-w * 0.44, -h * 0.44, w * 0.2, h * 0.1);
    ctx.fillRect(w * 0.24, -h * 0.44, w * 0.2, h * 0.1);
    if (w > 46) {
      ctx.fillStyle = '#f4f6f8';
      ctx.fillRect(-w * 0.11, -h * 0.46, w * 0.22, h * 0.2);
      ctx.fillStyle = '#14181f';
      ctx.font = `800 ${Math.round(h * 0.17)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(opts.num ?? ''), 0, -h * 0.35);
    }
    // Exhausts, and boost flames when lit.
    ctx.fillStyle = '#2b3442';
    ctx.fillRect(-w * 0.2, -h * 0.12, w * 0.09, h * 0.07);
    ctx.fillRect(w * 0.11, -h * 0.12, w * 0.09, h * 0.07);
    if (opts.flames) {
      const flick = 0.85 + 0.3 * Math.sin((opts.animT ?? 0) * 40);
      for (const fx of [-w * 0.155, w * 0.155]) {
        const len = h * 0.58 * flick;
        const grad = ctx.createLinearGradient(fx, -h * 0.08, fx, -h * 0.08 + len);
        grad.addColorStop(0, '#ffe9a8');
        grad.addColorStop(0.45, '#ff9f43');
        grad.addColorStop(1, 'rgba(255,90,40,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(fx - w * 0.045, -h * 0.08);
        ctx.lineTo(fx, -h * 0.08 + len);
        ctx.lineTo(fx + w * 0.045, -h * 0.08);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSpray(cx, baseY, w, animT, strength) {
    // Two-layer rooster tail behind a car in the rain.
    ctx.save();
    for (const [alpha, spread, lift] of [[0.55, 0.7, 0.55], [0.38, 0.95, 0.8]]) {
      ctx.fillStyle = `rgba(226,238,248,${alpha * strength})`;
      for (let i = 0; i < 11; i += 1) {
        const t = i / 10;
        const wob = Math.sin(animT * 9 + i * 1.7) * w * 0.035;
        const x = cx + (t - 0.5) * w * spread + wob;
        const y = baseY - w * 0.05 - Math.sin(t * Math.PI) * w * 0.2 * lift;
        ctx.beginPath();
        ctx.ellipse(x, y, w * (0.07 + t * 0.06), w * 0.05, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSlipstream(state, rivalScreen, playerScreen) {
    // A translucent wind wedge plus dashed ribbons flowing from the rival's
    // tail to the player's nose, wide enough to read at contact-sheet scale.
    if (!rivalScreen) return;
    const t = state.animT;
    ctx.save();
    const rx = rivalScreen.x;
    const ry = rivalScreen.y - rivalScreen.w * 0.1;
    const px = playerScreen.x;
    const py = playerScreen.y - playerScreen.w * 0.32;
    ctx.fillStyle = 'rgba(120,225,250,0.20)';
    ctx.beginPath();
    ctx.moveTo(rx - rivalScreen.w * 0.3, ry);
    ctx.lineTo(rx + rivalScreen.w * 0.3, ry);
    ctx.lineTo(px + playerScreen.w * 0.2, py);
    ctx.lineTo(px - playerScreen.w * 0.2, py);
    ctx.closePath();
    ctx.fill();
    for (let band = -1; band <= 1; band += 1) {
      const x1 = rx + band * rivalScreen.w * 0.22;
      const x2 = px + band * playerScreen.w * 0.18;
      ctx.strokeStyle = band === 0 ? 'rgba(165,245,255,0.95)' : 'rgba(120,225,250,0.65)';
      ctx.lineWidth = Math.max(3, playerScreen.w * 0.028);
      ctx.setLineDash([18, 12]);
      ctx.lineDashOffset = -t * 280;
      ctx.beginPath();
      ctx.moveTo(x1, ry);
      ctx.quadraticCurveTo((x1 + x2) / 2, (ry + py) / 2 - 12, x2, py);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRain(state) {
    // 280 seeded streaks: position from a fixed hash, fall phase from animT,
    // so staged frames repeat exactly while live rain still moves.
    ctx.save();
    ctx.strokeStyle = 'rgba(210,228,245,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const t = state.animT;
    for (let i = 0; i < 280; i += 1) {
      const hx = ((i * 2654435761) >>> 0) / 4294967296;
      const hy = ((i * 2246822519 + 3266489917) >>> 0) / 4294967296;
      const speed = 620 + (i % 5) * 90;
      const x = hx * (W + 120) - 60 + ((t * 130) % 140);
      const y = ((hy * H + t * speed) % (H + 60)) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 34);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawSpeedLines(state) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    const t = state.animT;
    for (let i = 0; i < 26; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const y = ((i * 97 + t * 900) % H + H) % H;
      const x = side < 0 ? 18 + (i % 4) * 26 : W - 18 - (i % 4) * 26;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - side * 46, y + 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWorld(state) {
    const track = state.track;
    const player = state.player;
    const baseSeg = track.segmentAt(player.z);
    const basePct = ((player.z % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const playerSeg = track.segmentAt(player.z + PLAYER_Z);
    const playerPct = (((player.z + PLAYER_Z) % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const playerY = lerp(playerSeg.y1, playerSeg.y2, playerPct);
    const maxY = H;
    let x = 0;
    let dx = -(baseSeg.curve * basePct);
    let curveShift = 0;
    const shakeX = state.shake > 0 ? Math.sin(state.animT * 55) * 4 * state.shake : 0;
    const camX = player.x * ROAD_WIDTH + shakeX * 8;
    const camY = CAMERA_HEIGHT + playerY;
    const camZ = player.z - PLAYER_Z;

    // Project the visible segments near to far, remembering screen places.
    // A segment is visible when its far edge rises above the crest line the
    // nearer road has reached (screen y grows downward, so p1.y > p2.y).
    const placed = [];
    let crest = maxY;
    for (let n = 0; n < DRAW_SEGMENTS; n += 1) {
      const seg = track.segments[(baseSeg.index + n) % track.segments.length];
      const looped = seg.index < baseSeg.index;
      const zOff = looped ? TRACK_LENGTH : 0;
      const p1 = project(0, seg.y1, seg.z1 + zOff, camX - x, camY, camZ);
      const p2 = project(0, seg.y2, seg.z2 + zOff, camX - x - dx, camY, camZ);
      x += dx;
      dx += seg.curve;
      curveShift += seg.curve;
      seg._p1 = p1;
      seg._p2 = p2;
      seg._clip = crest;
      if (p1.y <= p2.y || p2.y >= crest) {
        seg._skip = true;
      } else {
        seg._skip = false;
        placed.push(seg);
        crest = p2.y;
      }
    }
    drawSky(state, curveShift / DRAW_SEGMENTS);
    // Paint far to near so nearer road covers farther sprites.
    const rivalScreens = new Map();
    for (let n = placed.length - 1; n >= 0; n -= 1) {
      const seg = placed[n];
      const p1 = seg._p1;
      const p2 = seg._p2;
      const rain = state.rain;
      const grass = seg.colour === 0 ? (rain ? PALETTE.grassRainLight : PALETTE.grassLight) : (rain ? PALETTE.grassRainDark : PALETTE.grassDark);
      ctx.fillStyle = grass;
      ctx.fillRect(0, p2.y, W, p1.y - p2.y);
      const kerbW1 = p1.w * 0.16;
      const kerbW2 = p2.w * 0.16;
      const kerb = seg.colour === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      polygon(p1.x - p1.w - kerbW1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - kerbW2, p2.y, kerb);
      polygon(p1.x + p1.w + kerbW1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + kerbW2, p2.y, kerb);
      const road = seg.colour === 0 ? (rain ? PALETTE.roadRainLight : PALETTE.roadLight) : (rain ? PALETTE.roadRainDark : PALETTE.roadDark);
      polygon(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);
      if (rain) {
        // Wet sheen down the middle of the road.
        polygon(p1.x - p1.w * 0.45, p1.y, p1.x + p1.w * 0.45, p1.y, p2.x + p2.w * 0.45, p2.y, p2.x - p2.w * 0.45, p2.y, 'rgba(210,228,245,0.16)');
      }
      if (seg.colour === 0) {
        const laneW1 = p1.w * 0.03;
        const laneW2 = p2.w * 0.03;
        for (const laneX of [-0.34, 0.34]) {
          polygon(
            p1.x + laneX * p1.w - laneW1, p1.y, p1.x + laneX * p1.w + laneW1, p1.y,
            p2.x + laneX * p2.w + laneW2, p2.y, p2.x + laneX * p2.w - laneW2, p2.y,
            PALETTE.lane,
          );
        }
      }
      if (seg.index === FINISH_SEGMENT) drawFinishLine(p1, p2);
    }
    // Sprites and rivals, far to near, clipped by the hill crest in front.
    for (let n = placed.length - 1; n >= 0; n -= 1) {
      const seg = placed[n];
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, seg._clip);
      ctx.clip();
      for (const sprite of seg.sprites) drawSprite(sprite, seg._p1, state);
      for (const rival of state.rivals) {
        const rSeg = track.segmentAt(rival.z);
        if (rSeg !== seg) continue;
        const pct = (((rival.z % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
        const p = {
          scale: lerp(seg._p1.scale, seg._p2.scale, pct),
          x: lerp(seg._p1.x, seg._p2.x, pct) + rival.offset * lerp(seg._p1.w, seg._p2.w, pct),
          y: lerp(seg._p1.y, seg._p2.y, pct),
          w: lerp(seg._p1.w, seg._p2.w, pct),
        };
        const carW = clamp(p.w * 0.38, 4, 560);
        if (state.rain) drawSpray(p.x, p.y, carW, state.animT + rival.id, 1);
        drawCarShape(p.x, p.y, carW, rival, { num: rival.num, braking: rival.speed < 9000, animT: state.animT });
        rivalScreens.set(rival.id, { x: p.x, y: p.y, w: carW });
      }
      ctx.restore();
    }
    return rivalScreens;
  }

  function drawPlayer(state, rivalScreens) {
    const p = state.player;
    const speedPct = p.speed / 12000;
    const bounce = Math.sin(state.animT * 18) * 2.2 * speedPct + (state.shake > 0 ? Math.sin(state.animT * 47) * 3 * state.shake : 0);
    const carW = 348;
    const cx = W / 2 + p.steerVis * 26;
    const baseY = H - 26 + bounce;
    const screen = { x: cx, y: baseY, w: carW };
    if (state.drafting && state.draftRival) {
      drawSlipstream(state, rivalScreens.get(state.draftRival.id), screen);
    }
    if (state.rain) drawSpray(cx, baseY, carW, state.animT, 1.1);
    drawCarShape(cx, baseY, carW, PLAYER_PAINT, {
      num: 1,
      lean: p.steerVis,
      flames: state.boost > 0,
      animT: state.animT,
      braking: false,
    });
    if (state.boost > 0) drawSpeedLines(state);
    if (state.rain) drawRain(state);
  }

  return {
    /** Paint one frame: world, player, then the HUD for the current screen. */
    draw(state, best) {
      const rivalScreens = drawWorld(state);
      drawPlayer(state, rivalScreens);
      drawHud(ctx, state, best);
    },
  };
}
